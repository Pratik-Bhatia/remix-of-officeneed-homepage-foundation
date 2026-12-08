import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { B2B_ASSURANCES, BULK_QUOTE_LABEL, BULK_QUOTE_LINK } from "@/config/business-benefits";
import { cn } from "@/lib/utils";
import { useShopifyCollections } from "@/lib/shopify-overlay";
import {
  BUSINESS_PATHWAY_LINKS,
  CORPORATE_GIFTING_HANDLE,
  FRAGRANCE_HANDLE,
  PERSONAL_PATHWAY_LINKS,
  liveLinks,
  type CollectionLink,
} from "@/lib/shopping-segments";
import businessImage from "@/assets/hero/corporate-gifting.webp";
import businessImageSmall from "@/assets/hero/corporate-gifting-800.webp";
import personalImage from "@/assets/hero/hero-perfumes.webp";
import personalImageSmall from "@/assets/hero/hero-perfumes-800.webp";

type PathwaySearch = { collection: string } | { segment: "business"; collection?: string };

type Pathway = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  links: CollectionLink[];
  cta: { label: string; search: PathwaySearch };
  image: { src: string; srcSet: string; alt: string; width: number; height: number };
  primary: boolean;
};

const PATHWAYS: Pathway[] = [
  {
    id: "business",
    eyebrow: "For companies & teams",
    title: "Shop for Business",
    description: "Corporate gifting, bulk orders and everyday business essentials.",
    links: BUSINESS_PATHWAY_LINKS,
    // Business Products with Corporate Gifting pre-selected (the products page
    // then opens its first available subcategory, e.g. Gift Sets).
    cta: { label: "Explore Business Solutions", search: { segment: "business", collection: CORPORATE_GIFTING_HANDLE } },
    image: {
      src: businessImage,
      srcSet: `${businessImageSmall} 800w, ${businessImage} 1536w`,
      alt: "Officeneed branded corporate gift set with diary, bottle, pen, mug and laptop bag",
      width: 1536,
      height: 1024,
    },
    primary: true,
  },
  {
    id: "personal",
    eyebrow: "For individuals",
    title: "Personal & Luxury Gifting",
    description: "Discover premium gifts, fragrances and products for personal purchases.",
    links: PERSONAL_PATHWAY_LINKS,
    cta: { label: "Explore Collections", search: { collection: FRAGRANCE_HANDLE } },
    image: {
      src: personalImage,
      srcSet: `${personalImageSmall} 800w, ${personalImage} 1350w`,
      alt: "Designer perfumes and fragrance gift boxes",
      width: 1350,
      height: 760,
    },
    primary: false,
  },
];

/**
 * "How Would You Like to Shop?" -- the two buyer journeys, directly under the
 * hero. Business is the primary proposition, so its block is wider, sits
 * first (and first on phones) and carries the filled CTA. Category links go
 * to the existing /products collection pages; a curated link (e.g.
 * "Customized Merchandise") only appears once its Shopify collection exists.
 */
export function ShoppingPathways() {
  const { collections } = useShopifyCollections();
  const liveHandles = useMemo(() => new Set(collections.map((c) => c.handle)), [collections]);

  return (
    <section aria-labelledby="shop-pathways-heading" className="w-full bg-section-grey py-12 sm:py-16 lg:py-20">
      <div className="mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-12">
        <h2 id="shop-pathways-heading" className="text-section">
          How Would You Like to Shop?
        </h2>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">
          One trusted partner for your business procurement and your personal gifting.
        </p>

        <div className="mt-8 grid gap-5 sm:mt-10 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:gap-6">
          {PATHWAYS.map((p) => (
            <PathwayCard key={p.id} pathway={p} links={liveLinks(p.links, liveHandles)} />
          ))}
        </div>
      </div>
    </section>
  );
}

function PathwayCard({ pathway: p, links }: { pathway: Pathway; links: CollectionLink[] }) {
  const primaryCta = (
    <Link
      to="/products"
      search={p.cta.search}
      className={cn(
        "group inline-flex grow items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 py-3.5 text-[15px] font-medium transition-colors sm:grow-0",
        p.primary
          ? // same-colour border so it matches the outlined pill's height exactly
            "border border-foreground bg-foreground text-background hover:bg-foreground/90"
          : "border border-foreground text-foreground hover:bg-foreground hover:text-background",
      )}
    >
      {p.cta.label}
      <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
    </Link>
  );
  return (
    <article
      data-pathway={p.id}
      aria-labelledby={`pathway-${p.id}-title`}
      className={cn(
        // White cards on the soft-grey section: hairline border + a barely-there shadow.
        "grid overflow-hidden rounded-2xl border border-black/[0.06] bg-section-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]",
        p.primary
          ? "md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:grid-rows-[1fr_auto] min-[1360px]:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
          : "md:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] xl:grid-cols-1",
      )}
    >
      {/* Image first in the DOM so it sits on top on phones; beside the text from md up. */}
      <div
        className={cn(
          "flex items-center justify-center px-6 pt-6 md:order-2 md:py-8 md:pl-0 md:pr-6",
          p.primary ? "h-52 sm:h-64 md:h-auto" : "h-48 sm:h-56 md:h-auto xl:order-none xl:h-56 xl:px-8 xl:pb-0 xl:pt-8",
        )}
      >
        <img
          src={p.image.src}
          srcSet={p.image.srcSet}
          sizes={p.primary ? "(min-width: 1024px) 30vw, (min-width: 768px) 45vw, 90vw" : "(min-width: 1024px) 28vw, (min-width: 768px) 38vw, 90vw"}
          width={p.image.width}
          height={p.image.height}
          alt={p.image.alt}
          loading="lazy"
          decoding="async"
          className={cn("h-full w-full object-contain", p.primary ? "max-h-[26rem]" : "max-h-80")}
        />
      </div>

      {/* Business: content centred beside its image (the row is as tall as the
          personal card, so pinning the CTA to the bottom left a gap). */}
      <div className={cn("flex flex-col p-6 sm:p-8 lg:p-10", p.primary && "pb-6 sm:pb-7 md:justify-center lg:pb-7")}>
        <p className="text-eyebrow text-muted-foreground">{p.eyebrow}</p>
        <h3 id={`pathway-${p.id}-title`} className="mt-2 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {p.title}
        </h3>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">{p.description}</p>

        <ul className="mt-5 flex flex-wrap gap-2" aria-label={`${p.title} categories`}>
          {links.map((link) => (
            <li key={link.handle}>
              <Link
                to="/products"
                search={{ collection: link.handle }}
                className={cn(
                  "inline-flex rounded-full border px-3.5 py-1.5 text-sm text-foreground transition-colors hover:border-foreground",
                  "border-black/[0.06] bg-section-grey",
                )}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        {p.primary ? (
          // B2B assurance strip (wording and confirmation status: config/business-benefits.ts).
          <ul className="mt-5 flex flex-wrap gap-x-4 gap-y-2" aria-label="Business buying benefits" data-b2b-assurances>
            {B2B_ASSURANCES.map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-foreground/85">
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-foreground text-background" aria-hidden="true">
                  <Check className="size-2.5" strokeWidth={3} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        ) : null}

        {/* Personal card: CTA stays in its text column, pinned to the bottom. */}
        {p.primary ? null : <div className="mt-auto flex pt-7">{primaryCta}</div>}
      </div>

      {/* Business card: both CTAs share one row spanning the whole card (the
          text column alone is too narrow for two pills, so they used to stack).
          They wrap -- each then full width -- only when the card can't fit both. */}
      {p.primary ? (
        <div className="flex flex-wrap items-center gap-3 px-6 pb-6 sm:px-8 sm:pb-8 md:order-3 md:col-span-2 lg:px-10 lg:pb-10" data-business-ctas>
          {primaryCta}
          <Link
            to={BULK_QUOTE_LINK.to}
            search={BULK_QUOTE_LINK.search}
            className="inline-flex grow items-center justify-center whitespace-nowrap rounded-full border border-foreground bg-background px-6 py-3.5 text-[15px] font-medium text-foreground transition-colors hover:bg-foreground hover:text-background sm:grow-0"
          >
            {BULK_QUOTE_LABEL}
          </Link>
        </div>
      ) : null}
    </article>
  );
}
