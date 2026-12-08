import type { Product } from "./products";
import { getCategoryByHandle, productBelongsToCategory, TAXONOMY, type MainCategory } from "./taxonomy";
import { isPerfumeProduct } from "./authenticity";

/**
 * Officeneed's two buyer journeys, defined ONLY by real Shopify collection
 * membership (via taxonomy.ts) -- never by product names, tags or prices.
 *
 * - Business: Corporate Gifting, Office Stationery, Computer Peripherals and
 *   Officeneed Exclusive (the primary, B2B-first proposition).
 * - Personal & Luxury: the perfume collections (European, Middle Eastern,
 *   Perfume Gift Set). Body Deodorant is a fragrance but not a luxury gift,
 *   so it stays reachable through Fragrances without featuring here.
 *
 * Nothing here changes Shopify data, prices or which products exist.
 */

export const BUSINESS_CATEGORIES = [
  "Corporate Gifting",
  "Office Stationery",
  "Computer Peripherals",
  "Officeneed Exclusive",
] as const satisfies readonly MainCategory[];

export function isBusinessProduct(collectionHandles: readonly string[] | undefined): boolean {
  const handles = [...(collectionHandles ?? [])];
  return BUSINESS_CATEGORIES.some((category) => productBelongsToCategory(handles, category));
}

export function isLuxuryProduct(collectionHandles: readonly string[] | undefined): boolean {
  return isPerfumeProduct(collectionHandles);
}

/** `/products?segment=business` -- one listing of every business category. */
export type ShoppingSegment = "business";
export const SHOPPING_SEGMENTS: Record<ShoppingSegment, { title: string; description: string; categories: readonly MainCategory[] }> = {
  business: {
    title: "Business Products",
    description: "Corporate gifting, office supplies, hardware & IT and Officeneed Exclusives for teams, clients and everyday procurement.",
    categories: BUSINESS_CATEGORIES,
  },
};

export function isShoppingSegment(value: unknown): value is ShoppingSegment {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(SHOPPING_SEGMENTS, value);
}

export function productInSegment(product: Pick<Product, "collectionHandles">, segment: ShoppingSegment): boolean {
  const handles = [...(product.collectionHandles ?? [])];
  return SHOPPING_SEGMENTS[segment].categories.some((category) => productBelongsToCategory(handles, category));
}

/**
 * True when a collection handle (a main category or one of its
 * sub-collections) belongs to the segment -- e.g. "gift-sets" is in
 * "business". Lets /products keep its Business Products context while a
 * business category or subcategory is selected.
 */
export function collectionInSegment(handle: string, segment: ShoppingSegment): boolean {
  const match = getCategoryByHandle(handle);
  if (!match) return false;
  const main = (match.parentTitle ?? match.node.title) as MainCategory;
  return SHOPPING_SEGMENTS[segment].categories.includes(main);
}

/** Tabs of the homepage "Personal & Luxury Gifting" row, each a real perfume collection. */
export const LUXURY_RAIL_FILTERS = ["All", "European Perfume", "Middle Eastern Perfume", "Perfume Gift Set"] as const;
export type LuxuryRailFilter = (typeof LUXURY_RAIL_FILTERS)[number];

export function selectLuxuryProducts(products: Product[], filter: LuxuryRailFilter, limit = 12): Product[] {
  const handle = filter === "All" ? null : TAXONOMY["Fragrance Gifting"].subcategories[filter]?.handle;
  return products
    .filter((p) => isLuxuryProduct(p.collectionHandles))
    .filter((p) => !handle || (p.collectionHandles ?? []).includes(handle))
    .slice(0, limit);
}

/**
 * A homepage link to a Shopify collection. `requiresCollection` marks a
 * curated collection that does not exist in Shopify yet: the link is only
 * shown once a collection with that handle is live, so the homepage never
 * points shoppers at an empty or mislabelled page.
 */
export type CollectionLink = { label: string; handle: string; requiresCollection?: boolean };

export const CORPORATE_GIFTING_HANDLE = TAXONOMY["Corporate Gifting"].handle!;
export const FRAGRANCE_HANDLE = TAXONOMY["Fragrance Gifting"].handle!;

export const BUSINESS_PATHWAY_LINKS: CollectionLink[] = [
  { label: "Corporate Gifting", handle: CORPORATE_GIFTING_HANDLE },
  { label: "Office Stationery", handle: TAXONOMY["Office Stationery"].handle! },
  { label: "Computer Peripherals", handle: TAXONOMY["Computer Peripherals"].handle! },
  { label: "Customized Merchandise", handle: "customized-corporate-gifts", requiresCollection: true },
];

export const PERSONAL_PATHWAY_LINKS: CollectionLink[] = [
  { label: "Perfumes & Fragrances", handle: FRAGRANCE_HANDLE },
  { label: "Perfume Gift Sets", handle: TAXONOMY["Fragrance Gifting"].subcategories["Perfume Gift Set"]!.handle! },
  { label: "Premium Gifts", handle: "premium-gifts", requiresCollection: true },
  { label: "Personal Gifting", handle: "personal-gifting", requiresCollection: true },
];

/**
 * "Corporate Gifting Collections" tiles. The curated programmes come first,
 * each appearing as soon as its Shopify collection is created; until then
 * (or alongside them, up to four tiles) the existing Corporate Gifting
 * sub-collections fill the row.
 */
export const CURATED_GIFTING_COLLECTIONS: CollectionLink[] = [
  { label: "Executive & CXO Gifting", handle: "executive-cxo-gifting", requiresCollection: true },
  { label: "Employee Welcome Kits", handle: "employee-welcome-kits", requiresCollection: true },
  { label: "Festive Corporate Gifting", handle: "festive-corporate-gifting", requiresCollection: true },
  { label: "Customized Corporate Gifts", handle: "customized-corporate-gifts", requiresCollection: true },
];

export const FALLBACK_GIFTING_COLLECTIONS: CollectionLink[] = (["Gift Sets", "Luxury Pens", "Diaries", "Bags"] as const).map((title) => ({
  label: title,
  handle: TAXONOMY["Corporate Gifting"].subcategories[title]!.handle!,
}));

/** Links whose collection is live (non-curated links always pass). */
export function liveLinks(links: CollectionLink[], liveHandles: ReadonlySet<string>): CollectionLink[] {
  return links.filter((link) => !link.requiresCollection || liveHandles.has(link.handle));
}

/** Up to `limit` gifting tiles: live curated collections first, then the existing sub-collections. */
export function selectGiftingCollections(liveHandles: ReadonlySet<string>, limit = 4): CollectionLink[] {
  const curated = liveLinks(CURATED_GIFTING_COLLECTIONS, liveHandles);
  const fallback = FALLBACK_GIFTING_COLLECTIONS.filter((link) => liveHandles.has(link.handle));
  return [...curated, ...fallback].slice(0, limit);
}

