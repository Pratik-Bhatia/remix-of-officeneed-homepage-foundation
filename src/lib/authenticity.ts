import { TAXONOMY } from "@/lib/taxonomy";

/**
 * Eligibility for the perfume "100% Genuine -- Sourced from Authorized
 * Distributors" badge. Two independent conditions must BOTH hold:
 *
 * 1. The product is a perfume: it sits in one of the perfume collections of
 *    the existing Fragrance Gifting taxonomy. Body Deodorant is deliberately
 *    excluded (it is in Fragrance Gifting but is not a perfume), and so is
 *    the parent "perfumes" collection on its own, since it can hold both.
 *
 * 2. Its sourcing has been verified by the business, recorded as the Shopify
 *    product tag `sourcing-verified`. Being a perfume is never enough on its
 *    own: the authorized-distributor claim is only made for products someone
 *    has explicitly confirmed. Untagged perfumes show no badge.
 */

/** Shopify product tag that marks a product's sourcing as verified (case-insensitive). */
export const SOURCING_VERIFIED_TAG = "sourcing-verified";

const PERFUME_SUBCATEGORY_TITLES = ["European Perfume", "Middle Eastern Perfume", "Perfume Gift Set"] as const;

export const PERFUME_COLLECTION_HANDLES: readonly string[] = PERFUME_SUBCATEGORY_TITLES
  .map((title) => TAXONOMY["Fragrance Gifting"].subcategories[title]?.handle)
  .filter((handle): handle is string => Boolean(handle));

export function isPerfumeProduct(collectionHandles: readonly string[] | undefined): boolean {
  return (collectionHandles ?? []).some((handle) => PERFUME_COLLECTION_HANDLES.includes(handle.toLowerCase()));
}

export function isSourcingVerified(tags: readonly string[] | undefined): boolean {
  return (tags ?? []).some((tag) => tag.trim().toLowerCase() === SOURCING_VERIFIED_TAG);
}

export function showAuthenticityBadge(product: {
  collectionHandles?: readonly string[] | undefined;
  tags?: readonly string[] | undefined;
}): boolean {
  return isPerfumeProduct(product.collectionHandles) && isSourcingVerified(product.tags);
}
