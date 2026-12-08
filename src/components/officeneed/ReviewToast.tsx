import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { X } from "lucide-react";
import { storefrontApiRequest } from "@/lib/shopify";
import { shopifyImageUrl } from "@/lib/shopify-image";
import { displayProductTitle } from "@/lib/product-title";
import { RatingStar } from "@/components/officeneed/RatingStar";
import { cn } from "@/lib/utils";
import { POOL_TTL_MS, REVIEW_POOL_KEY, interleaveByProduct, shortReviewerName } from "@/lib/review-pool";

/**
 * Bottom-left highlight of a REAL customer review (approved
 * reviews from product_reviews_public -- the same reviews the product pages
 * show). Never a "just bought" / city claim. "Verified Review" only appears
 * for reviews actually marked is_verified_buyer; others say "Customer
 * Review". The rating shown is that review's own rating.
 *
 * Throttled per browser session (sessionStorage): first after 6s, visible
 * 5s (paused on hover/touch), 40s between toasts, at most 3 per session, and
 * × turns it off for the rest of the session. Desktop and mobile; never on a
 * product page (/products/<slug>) or in admin.
 */

const FIRST_DELAY_MS = 6_000;
const VISIBLE_MS = 5_000;
const GAP_MS = 40_000;
const MAX_PER_SESSION = 3;
const KEY_COUNT = "officeneed_review_toast_count";
const KEY_DISMISSED = "officeneed_review_toast_dismissed";
const KEY_LAST = "officeneed_review_toast_last";

type ReviewRow = {
  id: string;
  product_handle: string;
  rating: number;
  author_name: string;
  is_verified_buyer: boolean | null;
};

type Toast = {
  reviewId: string;
  handle: string;
  rating: number;
  verified: boolean;
  name: string;
  productTitle: string;
  imageUrl: string | null;
};

const store = {
  get: (k: string) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      sessionStorage.setItem(k, v);
    } catch {
      /* storage unavailable: the in-memory flow still caps itself */
    }
  },
};
const shownCount = () => Number(store.get(KEY_COUNT) ?? "0") || 0;
const sessionDone = () => store.get(KEY_DISMISSED) === "true" || shownCount() >= MAX_PER_SESSION;

async function fetchReviews(): Promise<ReviewRow[]> {
  const url = import.meta.env["VITE_SUPABASE_URL"];
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return [];
  const query = new URLSearchParams({
    select: "id,product_handle,rating,author_name,is_verified_buyer",
    status: "eq.approved",
    order: "created_at.desc",
    limit: "500",
  });
  const res = await fetch(`${url}/rest/v1/product_reviews_public?${query}`, { headers: { apikey: key, "Accept-Profile": "public" } });
  if (!res.ok) return [];
  const rows = (await res.json()) as Partial<ReviewRow>[];
  return rows.filter(
    (r): r is ReviewRow => !!r.id && !!r.product_handle && typeof r.rating === "number" && !!r.author_name?.trim(),
  );
}

/** Title, image and SKUs for many products in ONE Storefront request (aliased fields). */
async function fetchProductsByHandles(handles: string[]): Promise<Map<string, { title: string; imageUrl: string | null }>> {
  const out = new Map<string, { title: string; imageUrl: string | null }>();
  if (!handles.length) return out;
  const fields = "handle title featuredImage { url } images(first: 1) { edges { node { url } } } variants(first: 20) { edges { node { sku } } }";
  const vars = handles.map((_, i) => `$h${i}: String!`).join(", ");
  const body = handles.map((_, i) => `p${i}: product(handle: $h${i}) { ${fields} }`).join(" ");
  const variables = Object.fromEntries(handles.map((h, i) => [`h${i}`, h]));
  const data = await storefrontApiRequest(`query ReviewToastProducts(${vars}) { ${body} }`, variables);
  for (let i = 0; i < handles.length; i++) {
    const node = data?.data?.[`p${i}`];
    if (!node) continue; // product no longer exists: its reviews are left out
    const skus = (node.variants?.edges ?? []).map((e: { node: { sku?: string | null } }) => e.node.sku ?? undefined);
    out.set(node.handle, {
      title: displayProductTitle(node.title, skus),
      imageUrl: node.featuredImage?.url ?? node.images?.edges?.[0]?.node?.url ?? null,
    });
  }
  return out;
}

/**
 * Every approved review joined with its product, in a mixed order (see
 * interleaveByProduct), cached in sessionStorage for POOL_TTL_MS. The cache
 * is also cleared when a review is submitted or approved in this browser.
 */
async function loadPool(): Promise<Toast[]> {
  try {
    const cached = JSON.parse(sessionStorage.getItem(REVIEW_POOL_KEY) ?? "null") as { savedAt: number; items: Toast[] } | null;
    if (cached && Date.now() - cached.savedAt < POOL_TTL_MS && Array.isArray(cached.items) && cached.items.length) return cached.items;
  } catch {
    /* unreadable cache: rebuild */
  }
  const rows = await fetchReviews();
  const products = await fetchProductsByHandles([...new Set(rows.map((r) => r.product_handle))]);
  const items = interleaveByProduct(
    rows.flatMap((r): Toast[] => {
      const product = products.get(r.product_handle);
      if (!product) return [];
      return [{ reviewId: r.id, handle: r.product_handle, rating: r.rating, verified: r.is_verified_buyer === true, name: shortReviewerName(r.author_name), productTitle: product.title, imageUrl: product.imageUrl }];
    }),
  );
  store.set(REVIEW_POOL_KEY, JSON.stringify({ savedAt: Date.now(), items }));
  return items;
}

export function ReviewToast() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const [toast, setToast] = useState<Toast | null>(null);
  const [visible, setVisible] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const pool = useRef<Toast[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hideAt = useRef(0);
  const remaining = useRef(VISIBLE_MS);
  const active = useRef(false);
  // Product pages (/products/<slug>) and admin never show it; the listing
  // (/products, /products/?collection=...) and every other page do.
  const excludedRoute = pathname.startsWith("/admin") || /^\/products\/[^/]+\/?$/.test(pathname);

  const clear = () => clearTimeout(timer.current);

  /** The next review in the pool after the one shown last (never the same one twice running). */
  const pickNext = useCallback(async (): Promise<Toast | null> => {
    pool.current ??= await loadPool().catch(() => []);
    const list = pool.current;
    if (!list.length) return null;
    const last = store.get(KEY_LAST);
    const next = list[(list.findIndex((t) => t.reviewId === last) + 1) % list.length]!;
    return next.reviewId === last && list.length > 1 ? list[(list.indexOf(next) + 1) % list.length]! : next;
  }, []);

  const hide = useCallback(() => {
    clear();
    setVisible(false);
    // Unmount after the exit animation, then wait the gap before the next one.
    timer.current = setTimeout(() => {
      setToast(null);
      if (!active.current || sessionDone()) return;
      timer.current = setTimeout(() => void show(), GAP_MS);
    }, 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startHideTimer = useCallback(
    (ms: number) => {
      clear();
      hideAt.current = Date.now() + ms;
      timer.current = setTimeout(hide, ms);
    },
    [hide],
  );

  const show = useCallback(async () => {
    if (!active.current || sessionDone()) return;
    const next = await pickNext();
    if (!next || !active.current || sessionDone()) return;
    store.set(KEY_COUNT, String(shownCount() + 1));
    store.set(KEY_LAST, next.reviewId);
    setImageFailed(false);
    setToast(next);
    requestAnimationFrame(() => setVisible(true));
    remaining.current = VISIBLE_MS;
    startHideTimer(VISIBLE_MS);
  }, [pickNext, startHideTimer]);

  // Starts 15s after arriving on an eligible page; navigating onto a product
  // page stops (and hides) it, and returning starts a fresh 15s wait. The
  // session count and dismissal carry across all of it.
  useEffect(() => {
    if (excludedRoute || sessionDone()) return;
    active.current = true;
    timer.current = setTimeout(() => void show(), FIRST_DELAY_MS);
    return () => {
      active.current = false;
      clear();
      setVisible(false);
      setToast(null);
    };
  }, [excludedRoute, show]);

  if (!toast || excludedRoute) return null;

  const open = () => {
    hide();
    if (pathname === `/products/${toast.handle}`) {
      document.getElementById("product-reviews")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      void navigate({ to: "/products/$slug", params: { slug: toast.handle } });
    }
  };
  const dismiss = () => {
    store.set(KEY_DISMISSED, "true");
    active.current = false;
    hide();
  };

  const pause = () => {
    remaining.current = Math.max(0, hideAt.current - Date.now());
    clear();
  };
  const resume = () => visible && startHideTimer(Math.max(800, remaining.current));

  return (
    <div
      role="status"
      aria-live="polite"
      data-review-toast
      onMouseEnter={pause}
      onMouseLeave={resume}
      onTouchStart={pause}
      onTouchEnd={resume}
      onTouchCancel={resume}
      // Phones: left 12px / right 80px keeps it clear of the floating Needle
      // launcher (bottom-right); compact padding and 12-13px text.
      className={cn(
        "fixed bottom-4 left-3 right-20 z-40 flex items-center gap-2.5 rounded-xl border border-[#E5E5E5] bg-white px-3 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.08)] transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none md:bottom-5 md:left-5 md:right-auto md:w-[340px] md:max-w-[calc(100vw-40px)] md:gap-3 md:p-3",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
      )}
    >
      <button
        type="button"
        onClick={open}
        className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none"
        aria-label={`${toast.verified ? "Verified review" : "Customer review"}: ${toast.rating} stars from ${toast.name} on ${toast.productTitle}. View product.`}
      >
        {toast.imageUrl && !imageFailed ? (
          <img
            src={shopifyImageUrl(toast.imageUrl, 96)}
            onError={() => setImageFailed(true)}
            alt=""
            width={44}
            height={44}
            className="size-11 shrink-0 rounded-lg bg-[#F5F5F5] object-cover"
          />
        ) : (
          <span className="size-11 shrink-0 rounded-lg bg-[#F5F5F5]" aria-hidden="true" />
        )}
        <span className="min-w-0" aria-hidden="true">
          <span className="flex items-center gap-1 text-xs">
            <RatingStar className="size-3.5 text-[#D4B46A]" />
            <span className="font-semibold text-[#111111] tabular-nums">{toast.rating.toFixed(1)}</span>
            <span className="text-[#666666]">· {toast.verified ? "Verified Review" : "Customer Review"}</span>
          </span>
          <span className="mt-0.5 line-clamp-2 text-xs leading-snug text-[#333333] md:text-[13px]">
            <span className="font-semibold text-[#111111]">{toast.name}</span> on {toast.productTitle}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss review highlights"
        className="grid size-6 shrink-0 place-items-center self-start rounded-full text-[#666666] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
      >
        <X className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
