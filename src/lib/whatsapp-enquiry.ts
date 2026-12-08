import { productBelongsToCategory, type MainCategory } from "./taxonomy";

/** Officeneed's WhatsApp business number for product enquiries (wa.me format: country code + number, digits only). */
export const WHATSAPP_ENQUIRY_NUMBER = "919529104734";

/** Categories whose product pages offer the WhatsApp enquiry. Office Stationery is deliberately not one. */
export const WHATSAPP_ENQUIRY_CATEGORIES = [
  "Corporate Gifting",
  "Fragrance Gifting",
  "Computer Peripherals",
  "Officeneed Exclusive",
] as const satisfies readonly MainCategory[];

/**
 * True when the product is in one of the enquiry categories, decided only from
 * its real Shopify collection membership (never its title). A product that is
 * ONLY in Office Stationery gets no enquiry link; one that is also in an
 * eligible category (e.g. an Officeneed Exclusive notebook that is also listed
 * under Stationery) does.
 */
export function isWhatsAppEnquiryEligible(collectionHandles: readonly string[] | undefined): boolean {
  const handles = [...(collectionHandles ?? [])];
  return WHATSAPP_ENQUIRY_CATEGORIES.some((category) => productBelongsToCategory(handles, category));
}

export interface ProductEnquiry {
  /** The Shopify product title. */
  title: string;
  /** The selected variant's SKU; the SKU line is left out when blank. */
  sku?: string | null | undefined;
  /** The selected variant's options. Shopify's placeholder "Title: Default Title" is ignored. */
  options?: ReadonlyArray<{ name: string; value: string }> | undefined;
  quantity: number;
  /** The product page URL. */
  url: string;
}

/** "Color: Black, Size: A5" -- empty when the product has no real options. */
export function formatVariantOptions(options: ProductEnquiry["options"]): string {
  return (options ?? [])
    .filter((o) => o.name && o.value && !(o.name.toLowerCase() === "title" && o.value.toLowerCase() === "default title"))
    .map((o) => `${o.name.trim()}: ${o.value.trim()}`)
    .join(", ");
}

/**
 * The pre-filled WhatsApp message, in the approved format. Lines with no real
 * value (no SKU, no variant options) are omitted entirely -- never "N/A".
 */
export function buildProductEnquiryMessage(e: ProductEnquiry): string {
  const variant = formatVariantOptions(e.options);
  const sku = (e.sku ?? "").trim();
  const lines = [
    `• Product: ${e.title.trim()}`,
    sku ? `• SKU: ${sku}` : null,
    variant ? `• Variant: ${variant}` : null,
    `• Qty: ${e.quantity}`,
    `• Link: ${e.url}`,
  ].filter((l): l is string => l !== null);
  return `Hi Officeneed, I have a question about this product:\n\n${lines.join("\n")}\n\nPlease share more details.`;
}

/** wa.me link with the message URL-encoded; WhatsApp opens it pre-filled, unsent. */
export function whatsappEnquiryUrl(message: string, number: string = WHATSAPP_ENQUIRY_NUMBER): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
