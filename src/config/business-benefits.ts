/**
 * B2B assurances shown in the homepage "Shop for Business" card, and the
 * shared "Request Bulk Quote" destination. Display copy only.
 *
 * Business confirmation status (keep up to date before publishing):
 * - "Custom Logo Branding": backed by the live Product Customizer (logo
 *   mockups on selected products) -- confirmed by the product itself.
 * - "GST Invoice Provided": AWAITING CONFIRMATION -- business sign-up collects
 *   a GSTIN, but nothing in this codebase issues GST invoices.
 * - "Bulk Tier Pricing": AWAITING CONFIRMATION -- Shopify B2B price lists
 *   give companies their own prices, but no quantity price breaks exist in
 *   the code. Reword (e.g. "Volume Pricing on Request") or remove if tiers
 *   are not offered.
 */
export const B2B_ASSURANCES = ["GST Invoice Provided", "Custom Logo Branding", "Bulk Tier Pricing"] as const;

/**
 * "Request Bulk Quote" reuses the existing Contact Us enquiry form (same
 * validation, same submitEnquiry email pipeline) with a bulk-quote topic --
 * no second enquiry system.
 */
export const BULK_QUOTE_TOPIC = "bulk-quote" as const;
export const BULK_QUOTE_LINK = { to: "/contact-us" as const, search: { topic: BULK_QUOTE_TOPIC } };
export const BULK_QUOTE_LABEL = "Request Bulk Quote";
