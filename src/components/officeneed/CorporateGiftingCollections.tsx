import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useShopifyCollections } from "@/lib/shopify-overlay";
import { CORPORATE_GIFTING_HANDLE, selectGiftingCollections } from "@/lib/shopping-segments";
import { resolveLiveTitle, getCategoryByHandle } from "@/lib/taxonomy";
import { shopifyImageSrcSet, shopifyImageUrl } from "@/lib/shopify-image";
import { hideBrokenImage } from "@/components/officeneed/skeletons";
import { CorporateGiftingCarousel } from "@/components/officeneed/CorporateGiftingCarousel";
import { BULK_QUOTE_LABEL, BULK_QUOTE_LINK } from "@/config/business-benefits";

const TILE_ASSETS = import.meta.glob("/src/assets/gifting-collections/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

/**
 * Transparent cut-outs of the current Shopify collection images. Those
 * uploads are JPEGs (despite the .webp name) with the white studio
 * background baked in, which showed as a white square on the grey tile. These
 * are the same renders with only that background removed (products untouched,
 * soft shadows kept as real translucency). Keyed by the Shopify file id, so a
 * new image uploaded to a collection in Shopify is shown as-is instead.
 */
const TRANSPARENT_TILE_IMAGES: Record<string, { src: string; srcSet: string }> = Object.fromEntries(
  (
    [
      ["df8e5541-0c79-4c3a-bcc7-90eb544f6017", "gift-sets"],
      ["c84f7d35-8650-4d27-9970-24b6c0bfd47b", "luxury-pens"],
      ["6291ee37-288a-481e-b8f4-59dc746f19d6", "diaries"],
      ["7830c41e-96d6-4389-a895-e721938bf85f", "bags"],
    ] as const
  ).map(([fileId, name]) => {
    const small = TILE_ASSETS[`/src/assets/gifting-collections/${name}-400.webp`]!;
    const large = TILE_ASSETS[`/src/assets/gifting-collections/${name}-800.webp`]!;
    return [fileId, { src: large, srcSet: `${small} 400w, ${large} 800w` }];
  }),
);

function tileImage(url: string): { src: string; srcSet: string | undefined } {
  const fileId = url.split("?")[0]!.split("/").pop()!.replace(/\.[a-z0-9]+$/i, "");
  return TRANSPARENT_TILE_IMAGES[fileId] ?? { src: shopifyImageUrl(url, 600), srcSet: shopifyImageSrcSet(url, [300, 400, 600, 800]) };
}

// Tile image width: 2 columns on phones/tablets, 4 from lg, inside the
// max-1600px container, minus the tile's own p-6 / sm:p-8 padding.
const TILE_IMAGE_SIZES = [
  "(min-width: 1600px) 320px",
  "(min-width: 1024px) calc((100vw - 168px) / 4 - 64px)",
  "calc((100vw - 64px) / 2 - 48px)",
].join(", ");

/**
 * "Corporate Gifting Collections" -- the homepage's primary proposition, so it
 * gets its own full-width band, an eyebrow, a filled CTA and the curated
 * Signature Gift Sets row underneath.
 *
 * Tiles are real Shopify collections only. The curated programmes (Executive
 * & CXO, Employee Welcome Kits, Festive, Customized -- see
 * shopping-segments.ts) appear automatically once those collections are
 * created in Shopify; until then the existing Corporate Gifting
 * sub-collections (Gift Sets, Luxury Pens, Diaries, Bags) fill the row.
 */
export function CorporateGiftingCollections() {
  const { collections, isLoading } = useShopifyCollections();
  const liveHandles = useMemo(() => new Set(collections.map((c) => c.handle)), [collections]);
  const tiles = useMemo(() => selectGiftingCollections(liveHandles), [liveHandles]);

  const tileTitle = (handle: string, fallback: string) => {
    const node = getCategoryByHandle(handle)?.node;
    return node ? resolveLiveTitle(collections, node) : collections.find((c) => c.handle === handle)?.title ?? fallback;
  };

  return (
    <section aria-labelledby="corporate-collections-heading" className="w-full bg-section-white py-14 sm:py-16 lg:py-20">
      <div className="mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-eyebrow text-muted-foreground">Our core expertise</p>
            <h2 id="corporate-collections-heading" className="mt-2 text-section">
              Corporate Gifting Collections
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Curated, brandable gifting for clients, leadership and teams, delivered across India.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
            <Link
              to="/products"
              search={{ collection: CORPORATE_GIFTING_HANDLE }}
              className="group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-foreground px-6 py-3 text-[15px] font-medium text-background transition-colors hover:bg-foreground/90"
            >
              Explore Corporate Gifting
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              to={BULK_QUOTE_LINK.to}
              search={BULK_QUOTE_LINK.search}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-foreground bg-background px-6 py-3 text-[15px] font-medium text-foreground transition-colors hover:bg-foreground hover:text-background"
            >
              {BULK_QUOTE_LABEL}
            </Link>
          </div>
        </div>

        <ul className="mt-8 grid grid-cols-2 gap-4 sm:mt-10 sm:gap-5 lg:grid-cols-4 lg:gap-6" aria-label="Corporate gifting collections">
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => (
                <li key={i} aria-hidden>
                  <div className="aspect-[4/3] w-full animate-pulse rounded-2xl bg-muted" />
                  <div className="mt-4 h-5 w-2/3 animate-pulse rounded bg-muted" />
                </li>
              ))
            : tiles.map((tile) => {
                const image = collections.find((c) => c.handle === tile.handle)?.image?.url ?? null;
                const title = tileTitle(tile.handle, tile.label);
                return (
                  <li key={tile.handle}>
                    <Link
                      to="/products"
                      search={{ collection: tile.handle }}
                      className="group block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-section-grey">
                        {image ? (
                          <img
                            {...tileImage(image)}
                            sizes={TILE_IMAGE_SIZES}
                            alt={title}
                            loading="lazy"
                            decoding="async"
                            onError={hideBrokenImage}
                            className="h-full w-full object-contain p-6 transition-transform duration-500 ease-out group-hover:scale-[1.04] sm:p-8"
                          />
                        ) : null}
                      </div>
                      <div className="mt-4 flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-semibold tracking-tight text-foreground sm:text-lg">{title}</h3>
                        <ArrowRight
                          className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-foreground"
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  </li>
                );
              })}
        </ul>

        <div className="mt-14 sm:mt-16">
          <CorporateGiftingCarousel embedded />
        </div>
      </div>
    </section>
  );
}
