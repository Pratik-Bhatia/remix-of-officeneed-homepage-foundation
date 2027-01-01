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
 * REQUIRED SHOPIFY SETUP before turning ENABLED on (see the report / README):
 *  - "Laser Engraving" service product: price ₹20, B2B catalog price ₹15.
 *  - "UV Printing" service product with two variants:
 *      setup  -- ₹500, added once per branded component (B2C);
 *      perUnit -- B2B catalog price ₹20, added per unit (B2B). Give it a high
 *                 base price (e.g. ₹500) so it can't undercut the B2C setup.
 *  - Not physical (no shipping), inventory not tracked, published to the
 *    storefront's sales channel; product prices lowered to exclude branding.
 *  Then paste the three variant GIDs below and set ENABLED to true.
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

/** Shopify variant GIDs of the branding service products (fill in after creating them). */
export const BRANDING_VARIANTS: { laserPerUnit: string | null; uvSetup: string | null; uvPerUnit: string | null } = {
  laserPerUnit: null,
  uvSetup: null,
  uvPerUnit: null,
};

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

/** Every branded component's charge plus the sum (gift sets brand each component separately). */
export function brandingChargesFor(methods: readonly PrintingMethodName[], quantity: number, customerType: BrandingCustomerType): { charges: BrandingCharge[]; total: number } {
  const charges = methods.map((m) => brandingChargeFor(m, quantity, customerType));
  return { charges, total: charges.reduce((s, c) => s + c.total, 0) };
}

export interface BrandingCartLine {
  merchandiseId: string;
  quantity: number;
  attributes: Array<{ key: string; value: string }>;
}

/**
 * The Shopify cart lines that carry these charges, merged per variant (two
 * laser-engraved components -> one laser line with twice the units). Returns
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
  const byVariant = new Map<string, { quantity: number; method: PrintingMethodName }>();
  for (const method of methods) {
    const { model } = BRANDING_RATES[customerType][method];
    const variant =
      method === "Laser Engraving" ? BRANDING_VARIANTS.laserPerUnit : model === "per-order" ? BRANDING_VARIANTS.uvSetup : BRANDING_VARIANTS.uvPerUnit;
    if (!variant) return null;
    const units = model === "per-unit" ? q : 1;
    const prev = byVariant.get(variant);
    byVariant.set(variant, { quantity: (prev?.quantity ?? 0) + units, method });
  }
  return [...byVariant.entries()].map(([merchandiseId, { quantity: lineQty, method }]) => ({
    merchandiseId,
    quantity: lineQty,
    attributes: [
      { key: BRANDING_LINE_PROPERTY, value: method },
      { key: "Branding for", value: productName },
    ],
  }));
}
