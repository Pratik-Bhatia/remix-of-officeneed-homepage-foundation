/**
 * Single source of truth for Officeneed's damaged / defective / wrong-item
 * replacement guarantee and its category exceptions. Every page that states
 * the policy (product page, Returns & Replacements, FAQs, Shipping,
 * Cancellation, Terms, footer) reads from here, so the window, conditions
 * and exceptions cannot drift apart between pages. Which rule applies to a
 * given product is decided by lib/replacement-eligibility.ts.
 *
 * This is a REPLACEMENT guarantee only -- it is not a change-of-mind return
 * policy, and nothing here should be worded as if it were.
 */

/** Hours the shopper has to request a replacement, counted from delivery. */
export const REPLACEMENT_WINDOW_HOURS = 24;

/** "24 hours" -- the window as written in running text. */
export const REPLACEMENT_WINDOW_TEXT = `${REPLACEMENT_WINDOW_HOURS} hours`;

/** Route of the full policy page (the URL is kept for existing links/SEO). */
export const REPLACEMENT_POLICY_PATH = "/returns-refunds" as const;

/** Where replacement requests are sent (already the policy page's contact address). */
export const REPLACEMENT_SUPPORT_EMAIL = "care@officeneed.in";

export const REPLACEMENT_POLICY = {
  title: `${REPLACEMENT_WINDOW_HOURS}-Hour Replacement Guarantee`,
  /** Customer-facing summary, as approved. */
  summary:
    `If you receive a damaged, defective, or incorrect product, you can request a replacement within ` +
    `${REPLACEMENT_WINDOW_TEXT} of delivery. An unboxing video is mandatory as proof to help us ` +
    `verify claims and prevent fraudulent requests.`,
  /** States when the window starts, for pages that explain the details. */
  windowStart: `The ${REPLACEMENT_WINDOW_HOURS}-hour period starts from the time your order is delivered.`,
  /** States that the guarantee is not a general returns policy. */
  notChangeOfMind:
    "Products are not returnable or exchangeable for any other reason, including a change of mind.",
} as const;

/** Category exceptions to the guarantee, as approved. */
export const BRANDED_PRODUCTS_POLICY = {
  title: "Branded and Customized Products",
  text:
    "Products that have been customized, personalized, or branded with a customer's logo, name, or other " +
    "specific branding cannot be returned or replaced once branding has been completed, except where " +
    "applicable under law.",
} as const;

export const FRAGRANCE_POLICY = {
  title: "Fragrances",
  text: "Fragrance products are not eligible for returns or replacements.",
} as const;

export const BRAND_WARRANTY_POLICY = {
  title: "Electronics and Computer Peripherals",
  text:
    "Returns and replacements for branded electronic products and computer peripherals are subject to the " +
    "respective manufacturer's or brand's warranty, return and replacement policies. Customers must follow " +
    "the applicable brand policy for such products.",
} as const;

/** The category exceptions in the order the policy page lists them. */
export const REPLACEMENT_EXCEPTIONS = [BRANDED_PRODUCTS_POLICY, FRAGRANCE_POLICY, BRAND_WARRANTY_POLICY] as const;
