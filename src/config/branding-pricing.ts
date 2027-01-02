import type { PrintingMethodName } from "@/lib/printing-methods";

/**
 * Branding (customization) charges -- the single place their rates and their
 * Shopify products are configured.
 *
 * HOW THE CHARGE REACHES CHECKOUT
 * Shopify's Storefront API can't change a line's price, so each charge is a
 * real Shopify product added as its own line next to the branded item in the
 * customizer's Buy Now checkout (cartStore.createStandaloneCheckout). Shopify
 * prices those lines itself -- B2C from the variant's price, approved B2B
 * (carts with a company location) from the B2B catalog -- so the amount paid
 * is always Shopify's calculation; the rates below are for display and must
 * be kept equal to what is set in Shopify Admin.
 *
 * REQUIRED SHOPIFY SETUP before turning ENABLED on. Existing product prices
 * and variants are NOT changed -- they already exclude branding.
 *  - "Laser Engraving" service product, one (default) variant:
 *      price ₹20; fixed price ₹15 in every B2B catalog.
 *      Added with quantity = branded units (B2C and B2B).
 *  - "UV Printing" service product, one (default) variant:
 *      price ₹500; fixed price ₹20 in every B2B catalog.
 *      B2C: added with quantity 1 -> ₹500 per order, whatever the quantity.
 *      B2B: added with quantity = branded units/sets -> ₹20 per unit/set.
 *  - Both: not a physical product, inventory not tracked, no quantity rules
 *    or volume pricing, published to the storefront's sales channel, and
 *    tagged "branding-service" (hides them from listings and search).
 *  Then paste the two variant GIDs below and set ENABLED to true.
 *
 * GIFT SETS are charged PER SET, not per item inside the set: 10 sets with a
 * laser-branded diary AND pen are 10 laser units (₹200 B2C), never 20. Each
 * distinct method used in the set is charged once per set (a set with one
 * laser item and one UV item pays both, once each).
 *
 * Which price applies is decided by Shopify from the cart's verified company
 * location, never by the browser. createStandaloneCheckout checks each
 * branding line's unit price against BRANDING_RATES and refuses checkout
 * on a mismatch (e.g. a B2B catalog missing the fixed price).
 */
export const BRANDING_CHARGES_ENABLED = false;

export type BrandingCustomerType = "b2c" | "b2b";

/** Rates in rupees. Change here (and in Shopify) to reprice branding. */
export const BRANDING_RATES = {
  b2c: {
    "Laser Engraving": { model: "per-unit", amount: 20 },
    "UV Printing": { model: "per-order", amount: 500 },
  },
  b2b: {
    "Laser Engraving": { model: "per-unit", amount: 15 },
    "UV Printing": { model: "per-unit", amount: 20 },
  },
} as const satisfies Record<BrandingCustomerType, Record<PrintingMethodName, { model: "per-unit" | "per-order"; amount: number }>>;

/** Shopify variant GIDs of the two branding service products (fill in after creating them). */
export const BRANDING_VARIANTS: Record<"laser" | "uv", string | null> = {
  // "Laser Engraving" (handle laser-engraving): ₹20, B2B catalog ₹15 -- verified 2027-01-02.
  laser: "gid://shopify/ProductVariant/68754779832413",
  // "UV Printing" (handle laser-engraving-copy): ₹500, B2B catalog ₹20 -- verified 2027-01-02.
  uv: "gid://shopify/ProductVariant/68754780684381",
};

/** Shopify tag on the service products; products carrying it are never listed to shoppers. */
export const BRANDING_SERVICE_TAG = "branding-service";

/** True for a branding service product (by tag, or by one of the configured variants). */
export function isBrandingServiceProduct(node: {
  tags?: readonly string[] | null;
  variants?: { edges?: ReadonlyArray<{ node?: { id?: string | null } | null }> | null } | null;
} | null | undefined): boolean {
  if (!node) return false;
  if (node.tags?.some((t) => t.trim().toLowerCase() === BRANDING_SERVICE_TAG)) return true;
  const ids = [BRANDING_VARIANTS.laser, BRANDING_VARIANTS.uv].filter(Boolean);
  return !!ids.length && !!node.variants?.edges?.some((e) => !!e?.node?.id && ids.includes(e.node.id));
}

/** Hidden line property marking a branding-charge line (the order webhook skips these as products). */
export const BRANDING_LINE_PROPERTY = "_Branding Charge";

export interface BrandingCharge {
  method: PrintingMethodName;
  model: "per-unit" | "per-order";
  /** Rate: per unit for per-unit, the one-off amount for per-order. */
  rate: number;
  /** Units of the branded product this charge covers. */
  quantity: number;
  total: number;
  /** total / quantity, for "effective per-unit" display. */
  effectivePerUnit: number;
}

/** The charge for one branded component (or a single-logo product) at this quantity. */
export function brandingChargeFor(method: PrintingMethodName, quantity: number, customerType: BrandingCustomerType): BrandingCharge {
  const q = Math.max(1, Math.floor(quantity));
  const { model, amount } = BRANDING_RATES[customerType][method];
  const total = model === "per-unit" ? amount * q : amount;
  return { method, model, rate: amount, quantity: q, total, effectivePerUnit: Math.round((total / q) * 100) / 100 };
}

/** Distinct methods, first-seen order: a gift set pays each method once per set, however many items use it. */
export function distinctBrandingMethods(methods: readonly PrintingMethodName[]): PrintingMethodName[] {
  return [...new Set(methods)];
}

/**
 * One charge per distinct method, at `quantity` = units (or gift sets), plus
 * the sum. `methods` may list a gift set's branded items; repeats of a
 * method are not charged again.
 */
export function brandingChargesFor(methods: readonly PrintingMethodName[], quantity: number, customerType: BrandingCustomerType): { charges: BrandingCharge[]; total: number } {
  const charges = distinctBrandingMethods(methods).map((m) => brandingChargeFor(m, quantity, customerType));
  return { charges, total: charges.reduce((s, c) => s + c.total, 0) };
}

export interface BrandingCartLine {
  merchandiseId: string;
  quantity: number;
  attributes: Array<{ key: string; value: string }>;
  /** The unit price Shopify must charge for this line (checked before checkout; not sent to Shopify). */
  expectedUnitPrice: number;
}

/**
 * The Shopify cart lines that carry these charges: at most one line per
 * service product, with quantity = units/sets (per-unit) or 1 (B2C UV,
 * per order). Repeated methods in a gift set add nothing. Returns
 * null when a needed variant isn't configured, so the caller refuses to
 * check out rather than silently skipping a charge.
 */
export function brandingCartLines(
  methods: readonly PrintingMethodName[],
  quantity: number,
  customerType: BrandingCustomerType,
  productName: string,
): BrandingCartLine[] | null {
  const q = Math.max(1, Math.floor(quantity));
  const lines: Array<[string, { quantity: number; method: PrintingMethodName }]> = [];
  for (const method of distinctBrandingMethods(methods)) {
    const { model } = BRANDING_RATES[customerType][method];
    const variant = method === "Laser Engraving" ? BRANDING_VARIANTS.laser : BRANDING_VARIANTS.uv;
    if (!variant) return null;
    // Per-order (B2C UV): a single ₹500 unit for the whole order.
    lines.push([variant, { quantity: model === "per-unit" ? q : 1, method }]);
  }
  return lines.map(([merchandiseId, { quantity: lineQty, method }]) => ({
    merchandiseId,
    quantity: lineQty,
    expectedUnitPrice: BRANDING_RATES[customerType][method].amount,
    attributes: [
      { key: BRANDING_LINE_PROPERTY, value: method },
      { key: "Branding for", value: productName },
    ],
  }));
}
