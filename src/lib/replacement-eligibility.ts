import { productBelongsToCategory, TAXONOMY } from "./taxonomy";

/**
 * Which replacement rule applies to a product, decided ONLY from its real
 * Shopify collection membership (via taxonomy.ts) -- never from its title.
 *
 *  - "fragrance":       Fragrance category (perfumes, deodorants, gift sets):
 *                       no returns or replacements.
 *  - "brand-warranty":  Computer Peripherals, or the Electronics collection:
 *                       the manufacturer's / brand's policy applies, not an
 *                       Officeneed guarantee.
 *  - "standard":        everything else: the 24-hour replacement guarantee.
 *                       `brandable` marks products offered with custom
 *                       branding (Corporate Gifting), whose guarantee ends
 *                       once branding is completed.
 *
 * Precedence when a product sits in several collections: fragrance, then
 * brand-warranty, then standard -- the stricter rule wins, so a product is
 * never promised a guarantee another of its categories excludes.
 */
export type ReplacementRule =
  | { kind: "fragrance" }
  | { kind: "brand-warranty" }
  | { kind: "standard"; brandable: boolean };

const ELECTRONICS_HANDLE = TAXONOMY["Corporate Gifting"].subcategories["Electronics"]?.handle ?? null;

export function replacementRuleFor(collectionHandles: readonly string[] | undefined): ReplacementRule {
  const handles = [...(collectionHandles ?? [])];
  if (productBelongsToCategory(handles, "Fragrance Gifting")) return { kind: "fragrance" };
  if (productBelongsToCategory(handles, "Computer Peripherals") || (ELECTRONICS_HANDLE !== null && handles.includes(ELECTRONICS_HANDLE))) {
    return { kind: "brand-warranty" };
  }
  return { kind: "standard", brandable: productBelongsToCategory(handles, "Corporate Gifting") };
}

/** True only when Officeneed's own replacement guarantee covers the product. */
export function isReplacementEligible(collectionHandles: readonly string[] | undefined): boolean {
  return replacementRuleFor(collectionHandles).kind === "standard";
}
