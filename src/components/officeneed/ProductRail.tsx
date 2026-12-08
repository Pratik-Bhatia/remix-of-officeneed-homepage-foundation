import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { bestsellerProducts } from "@/lib/bestsellers";
import { useShopifyBestsellers } from "@/lib/shopify-overlay";
import { CAROUSEL_CARD_IMAGE_SIZES, ProductCard } from "@/components/officeneed/ProductCard";
import { LoadError, LoadingRegion, ProductCardSkeleton } from "@/components/officeneed/skeletons";
import type { Product } from "@/lib/products";
import { afterNextPaint } from "@/lib/idle";

const RAIL_CARD_WIDTH = "w-[74vw] shrink-0 snap-start sm:w-[46vw] md:w-[34vw] lg:w-[calc((100%-4.5rem)/4)]";

type ProductsSearch = { collection?: string; segment?: "business"; sort?: "Featured" };

/**
 * A homepage product row (the former "Best Products" carousel, generalised):
 * filter chips + a horizontally scrolling ProductCard track. Every rail reads
 * the SAME cached catalogue query (useShopifyBestsellers, B2B price overlay
 * included), so adding rails adds no Shopify requests; each rail only decides
 * which products it shows via `select`.
 */
export function ProductRail<F extends string>({
  id,
  heading,
  description,
  eyebrow,
  filters,
  filterLabel,
  select,
  cta,
  errorMessage,
  className,
}: {
  id: string;
  heading: string;
  description?: string;
  eyebrow?: string;
  filters: readonly F[];
  filterLabel?: (filter: F) => ReactNode;
  select: (catalogue: Product[], filter: F) => Product[];
  cta: { label: string; search: ProductsSearch };
  errorMessage: string;
  className?: string;
}) {
  const [active, setActive] = useState<F>(filters[0]!);
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const { products: catalogue, pricesReady, status, retry } = useShopifyBestsellers(bestsellerProducts);
  const products = useMemo(() => select(catalogue, active).map(({ badge: _badge, ...p }) => p), [active, catalogue, select]);

  const sync = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0, behavior: "smooth" });
    const t = window.setTimeout(sync, 400);
    return () => window.clearTimeout(t);
  }, [active, sync]);

  useEffect(() => {
    // Measured after the next paint, not mid-render, so reading the track's
    // size doesn't force an extra layout of the whole page.
    const cancel = afterNextPaint(sync);
    window.addEventListener("resize", sync);
    return () => {
      cancel();
      window.removeEventListener("resize", sync);
    };
  }, [sync]);

  const scrollBy = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector("a");
    const step = card ? card.clientWidth + 24 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step * (el.clientWidth > 1024 ? 2 : 1), behavior: "smooth" });
  };

  const headingId = `${id}-heading`;
  const loading = status !== "success" && status !== "error";

  return (
    // Soft-grey section with white product cards (homepage rhythm: both rails
    // sit between white sections).
    <section id={id} aria-labelledby={headingId} className={cn("w-full bg-section-grey py-14 sm:py-16 lg:py-20", className)}>
      <div className="mx-auto w-full max-w-[1600px]">
        <div className="pl-[30px] pr-5 sm:pl-[42px] sm:pr-8 lg:pl-[58px] lg:pr-12">
          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
              {eyebrow ? <p className="text-eyebrow text-muted-foreground">{eyebrow}</p> : null}
              <h2 id={headingId} className={cn("text-section", eyebrow && "mt-2")}>
                {heading}
              </h2>
              {description ? <p className="mt-2 text-sm text-muted-foreground sm:text-base">{description}</p> : null}
            </div>
            <Link
              to="/products"
              search={cta.search}
              className="hidden shrink-0 pr-2 text-sm font-medium text-foreground hover:underline sm:inline"
            >
              {cta.label} &rarr;
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:mt-8">
            <div className="-mx-1 flex min-w-0 gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={active === f}
                  onClick={() => setActive(f)}
                  className={cn(
                    "shrink-0 rounded-full px-4 py-2 text-sm transition-colors duration-300",
                    // Inactive pills are white so they stay visible on the grey section.
                    active === f ? "bg-primary text-primary-foreground" : "bg-section-white text-secondary-foreground hover:bg-muted",
                  )}
                >
                  {filterLabel ? filterLabel(f) : f}
                </button>
              ))}
            </div>

            <div className="hidden shrink-0 gap-2 sm:flex" data-avoid-launcher>
              <button
                type="button"
                aria-label={`Previous ${heading} products`}
                onClick={() => scrollBy(-1)}
                disabled={!canPrev}
                className="grid h-10 w-10 place-items-center rounded-full border border-border bg-background transition-all duration-300 hover:scale-105 hover:bg-secondary disabled:opacity-35 disabled:hover:scale-100"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={`Next ${heading} products`}
                onClick={() => scrollBy(1)}
                disabled={!canNext}
                className="grid h-10 w-10 place-items-center rounded-full border border-foreground/40 bg-background transition-all duration-300 hover:scale-105 hover:bg-secondary disabled:opacity-35 disabled:hover:scale-100"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="pl-[30px] pr-5 sm:pl-[42px] sm:pr-8 lg:pl-[58px] lg:pr-12">
          {status === "error" ? (
            <LoadError message={errorMessage} onRetry={retry} className="mt-8 sm:mt-10" />
          ) : (
            <div
              ref={trackRef}
              onScroll={sync}
              className="mt-8 flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] sm:mt-10 [&::-webkit-scrollbar]:hidden"
            >
              {loading ? (
                // Same card widths as the real track, so nothing shifts on arrival.
                <LoadingRegion label={`Loading ${heading}`} className="contents">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <ProductCardSkeleton key={i} className={RAIL_CARD_WIDTH} />
                  ))}
                </LoadingRegion>
              ) : (
                products.map((p) => (
                  <ProductCard
                    key={p.slug}
                    product={p}
                    pricePending={!pricesReady}
                    imageWellClassName="bg-white"
                    className={RAIL_CARD_WIDTH}
                    imageSizes={CAROUSEL_CARD_IMAGE_SIZES}
                  />
                ))
              )}
              <div aria-hidden className="w-1 shrink-0 sm:w-2" />
            </div>
          )}

          {/* Below the cards on phones, where the header has no room for it. */}
          <Link
            to="/products"
            search={cta.search}
            className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-foreground underline underline-offset-4 sm:hidden"
          >
            {cta.label} &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}
