import { useCallback } from "react";
import { ProductRail } from "@/components/officeneed/ProductRail";
import { selectCorporateGifts } from "@/components/officeneed/CorporateGiftingCarousel";
import { businessRailFilters, selectBusinessProducts, type BusinessRailFilter } from "@/lib/bestsellers";
import { LUXURY_RAIL_FILTERS, FRAGRANCE_HANDLE, selectLuxuryProducts, type LuxuryRailFilter } from "@/lib/shopping-segments";
import { getLiveNavLabel } from "@/lib/navigation";
import { useShopifyCollections } from "@/lib/shopify-overlay";
import type { Product } from "@/lib/products";

/** Business categories only (Corporate Gifting, Office Stationery, Computer Peripherals) -- never perfumes. */
export function BusinessProductsRail() {
  const { collections } = useShopifyCollections();
  // "All Business" skips the gift sets already featured in Signature Gift Sets
  // further down the page, so the homepage never shows the same product twice.
  const select = useCallback((catalogue: Product[], filter: BusinessRailFilter) => {
    if (filter !== "All") return selectBusinessProducts(catalogue, filter, 12);
    const featured = new Set(selectCorporateGifts(catalogue).map((p) => p.slug));
    return selectBusinessProducts(catalogue.filter((p) => !featured.has(p.slug)), filter, 12);
  }, []);
  return (
    <ProductRail
      id="popular-for-business"
      heading="Popular for Business"
      description="Discover premium corporate gifts and essential IT peripherals for businesses of every size."
      filters={businessRailFilters}
      filterLabel={(f) => (f === "All" ? "All Business" : getLiveNavLabel(collections, f))}
      select={select}
      cta={{ label: "View All Business Products", search: { segment: "business" } }}
      errorMessage="We couldn't load business products right now."
    />
  );
}

/** Perfume collections only -- never office stationery or hardware. */
export function LuxuryProductsRail() {
  const { collections } = useShopifyCollections();
  const select = useCallback((catalogue: Product[], filter: LuxuryRailFilter) => selectLuxuryProducts(catalogue, filter, 12), []);
  return (
    <ProductRail
      id="personal-luxury-gifting"
      eyebrow="For personal gifting"
      heading="Personal & Luxury Gifting"
      description="Designer perfumes and fragrance gift sets for every occasion."
      filters={LUXURY_RAIL_FILTERS}
      filterLabel={(f) => (f === "All" ? "All Fragrances" : getLiveNavLabel(collections, f))}
      select={select}
      cta={{ label: "Explore Luxury Collections", search: { collection: FRAGRANCE_HANDLE } }}
      errorMessage="We couldn't load our luxury collections right now."
    />
  );
}
