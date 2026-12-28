/**
 * Server-side half of "coupon codes are B2C-only" (client half:
 * areCouponsBlocked in src/stores/b2bStore.ts). Every Storefront API call
 * goes through proxyStorefrontRequest (the Storefront token never reaches the
 * browser), so this is where a modified or hand-crafted request is caught.
 *
 * The rule is about the CART, as Shopify sees it: a cart whose buyer identity
 * has a company location (an approved business account shopping in Business
 * mode -- the only case this app attaches one) must never carry discount
 * codes. Concretely, the proxy:
 *   1. rejects a request that adds codes while also attaching a company
 *      location, or adds codes to an existing cart that has one;
 *   2. clears any codes already on a cart right before a company location is
 *      attached to it (codes applied as a guest or before the account was
 *      identified as business).
 *
 * This module only analyses the GraphQL request -- the proxy does the cart
 * lookups. Detection is deliberately broad and fails closed: codes can be
 * passed as variables, inline literals or `$variable` references.
 */

export const B2B_COUPON_ERROR = "Coupon codes aren't available for business accounts.";

type Json = unknown;

export interface CouponRequestAnalysis {
  /** The request adds at least one discount code (an empty list = removal, allowed). */
  addsDiscountCodes: boolean;
  /** The request sets a (non-empty) company location on a buyer identity. */
  setsCompanyLocation: boolean;
  /** Existing carts the request targets (cartId arguments). */
  cartIds: string[];
  /** Mentions cartDiscountCodesUpdate (used to fail closed when no cartId can be read). */
  updatesCartDiscountCodes: boolean;
}

function walk(value: Json, visit: (key: string, v: Json) => void): void {
  if (Array.isArray(value)) {
    for (const item of value) walk(item, visit);
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, Json>)) {
      visit(k, v);
      walk(v, visit);
    }
  }
}

const nonEmptyCodes = (v: Json): boolean =>
  (Array.isArray(v) && v.some((c) => typeof c === "string" && c.trim() !== "")) || (typeof v === "string" && v.trim() !== "");
const nonEmptyString = (v: Json): v is string => typeof v === "string" && v.trim() !== "";

/** Argument/input-field uses of `name:` in the query text, skipping `$name:` variable declarations. */
function argumentValues(query: string, name: string): string[] {
  const re = new RegExp(`(?<![$\\w])${name}\\s*:\\s*(\\[[^\\]]*\\]|"(?:[^"\\\\]|\\\\.)*"|\\$\\w+|[^\\s,)}]+)`, "g");
  return [...query.matchAll(re)].map((m) => m[1]!);
}

function resolveInline(raw: string, variables: Record<string, Json>): Json {
  if (raw.startsWith("$")) return variables[raw.slice(1)];
  if (raw.startsWith('"')) {
    try {
      return JSON.parse(raw);
    } catch {
      return raw.slice(1, -1);
    }
  }
  if (raw.startsWith("[")) {
    const strings = [...raw.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]!);
    const vars = [...raw.matchAll(/\$(\w+)/g)].map((m) => variables[m[1]!]);
    return [...strings, ...vars.flatMap((v) => (Array.isArray(v) ? v : [v]))];
  }
  return raw; // enum/other literal -- treated as a value
}

export function analyzeCouponRequest(query: string, variablesIn: Record<string, Json> | undefined): CouponRequestAnalysis {
  const variables = variablesIn ?? {};
  let addsDiscountCodes = false;
  let setsCompanyLocation = false;
  const cartIds = new Set<string>();

  walk(variables, (key, v) => {
    if (key === "discountCodes" && nonEmptyCodes(v)) addsDiscountCodes = true;
    if (key === "companyLocationId" && nonEmptyString(v)) setsCompanyLocation = true;
    if (key === "cartId" && nonEmptyString(v)) cartIds.add(v);
  });

  for (const raw of argumentValues(query, "discountCodes")) {
    if (nonEmptyCodes(resolveInline(raw, variables))) addsDiscountCodes = true;
  }
  for (const raw of argumentValues(query, "companyLocationId")) {
    if (nonEmptyString(resolveInline(raw, variables))) setsCompanyLocation = true;
  }
  for (const raw of argumentValues(query, "cartId")) {
    const v = resolveInline(raw, variables);
    if (nonEmptyString(v)) cartIds.add(v);
  }

  return {
    addsDiscountCodes,
    setsCompanyLocation,
    cartIds: [...cartIds],
    updatesCartDiscountCodes: /\bcartDiscountCodesUpdate\b/.test(query),
  };
}

/** What the proxy must do before forwarding, given each targeted cart's company status. */
export type CouponGuardDecision =
  | { action: "forward"; clearCodesOn: string[] }
  | { action: "reject"; message: string };

export function decideCouponGuard(
  analysis: CouponRequestAnalysis,
  carts: ReadonlyArray<{ id: string; hasCompanyLocation: boolean; hasDiscountCodes: boolean }>,
): CouponGuardDecision {
  if (analysis.addsDiscountCodes) {
    if (analysis.setsCompanyLocation) return { action: "reject", message: B2B_COUPON_ERROR };
    if (carts.some((c) => c.hasCompanyLocation)) return { action: "reject", message: B2B_COUPON_ERROR };
    // Can't tell which cart a discount update targets: refuse rather than guess.
    if (analysis.updatesCartDiscountCodes && analysis.cartIds.length === 0) return { action: "reject", message: B2B_COUPON_ERROR };
  }
  const clearCodesOn = analysis.setsCompanyLocation ? carts.filter((c) => c.hasDiscountCodes).map((c) => c.id) : [];
  return { action: "forward", clearCodesOn };
}

/** Only these need a cart lookup at all; everything else is forwarded untouched. */
export function needsCouponGuard(a: CouponRequestAnalysis): boolean {
  return a.addsDiscountCodes || (a.setsCompanyLocation && a.cartIds.length > 0);
}
