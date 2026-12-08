/**
 * Customer-facing product title: removes a trailing SKU code such as
 * " - H941", " -H3139" or "- H977" from the DISPLAY string only. Shopify
 * titles, handles, SKUs and SEO metadata are never changed.
 *
 * A trailing code is removed only when it is clearly the product's own SKU:
 * a hyphen-separated final token that either
 *   1. exactly matches one of the product's variant SKUs, or
 *   2. is an "H-number" code (H941, or a bare 935) on a product whose SKUs
 *      are all in that H-number format -- catches titles whose code has a
 *      typo or names a sibling SKU (e.g. "- H1007" on SKU H1008).
 * Products without SKUs keep their titles untouched, so model numbers
 * ("PIXMA G570", "Ink Bottle T6733 - 673") and pack sizes ("Pack of 10") are
 * never stripped.
 */
const TRAILING_CODE = /\s*[-–]\s*([A-Z]{0,3}\d{2,6}[A-Z]?)\s*$/i;
const H_SKU = /^H\d{3,5}$/i;
const H_CODE = /^H?\d{3,5}$/i;

export function displayProductTitle(title: string, skus: readonly (string | undefined)[] = []): string {
  const clean = title.replace(/\s+/g, " ").trim();
  const match = clean.match(TRAILING_CODE);
  if (!match) return clean;
  const code = match[1]!.toUpperCase();
  const known = skus.filter((s): s is string => !!s).map((s) => s.trim().toUpperCase());
  if (known.length === 0) return clean;

  const isOwnSku = known.includes(code);
  const isHSeries = known.every((s) => H_SKU.test(s)) && H_CODE.test(code);
  if (!isOwnSku && !isHSeries) return clean;

  const stripped = clean.slice(0, match.index).replace(/[\s,–-]+$/, "").trim();
  return stripped || clean;
}

/** Convenience for the site's Product shape. */
export function productDisplayTitle(product: { name: string; sku?: string | undefined; variantSkus?: string[] | undefined }): string {
  return displayProductTitle(product.name, [...(product.variantSkus ?? []), product.sku]);
}
