/**
 * Server-side Shopify Storefront API proxy.
 *
 * The browser calls proxyStorefrontRequest instead of hitting Shopify
 * directly. This keeps the Shopify access token entirely on the server,
 * eliminating the build-time placeholder problem.
 *
 * SECURITY:
 *  - Token is read from process.env at request time — never build time.
 *  - Token is never logged, returned, or included in the response.
 *  - Only validates and forwards the Storefront GraphQL body (query /
 *    variables / operationName). No arbitrary URL proxying.
 */
import { createServerFn } from "@tanstack/react-start";
import { analyzeCouponRequest, decideCouponGuard, needsCouponGuard } from "@/lib/coupon-b2b-guard";

// Verified live against this store on 2026-10-02: 2026-10 is Shopify's
// current "Latest stable" Storefront API version. The previous value
// (2025-07) was already "Unsupported" per Shopify's own versioning table --
// confirmed live, Shopify was silently serving 2025-10 instead with an
// x-shopify-api-version-warning header. Re-verify this date periodically
// (shopify.dev/docs/api/usage/versioning) -- Shopify cuts a new stable
// version every quarter. BuyerInput/CartBuyerIdentityInput/@inContext are
// confirmed byte-identical between the old and new version, so this is a
// pure version bump -- no query/behavior changes.
const SHOPIFY_API_VERSION = "2026-10";
const SHOPIFY_STORE_PERMANENT_DOMAIN = "har1k4-di.myshopify.com";
const SHOPIFY_STOREFRONT_URL = `https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`;

type ProxyInput = {
  query: string;
  variables?: Record<string, unknown>;
  operationName?: string;
};

// Use a concrete serializable shape so TanStack Start's ValidateSerializableMapped accepts it.
// Shopify GraphQL responses are always JSON objects or null at the top level.
type ProxyResult = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: Record<string, any> | null;
  errors: Array<{ message: string }>;
};

const CART_COMPANY_QUERY = `query cartCompany($id: ID!) {
  cart(id: $id) { id discountCodes { code } buyerIdentity { purchasingCompany { location { id } } } }
}`;
const CART_CLEAR_CODES_MUTATION = `mutation clearCartCodes($cartId: ID!) {
  cartDiscountCodesUpdate(cartId: $cartId, discountCodes: []) { cart { id } userErrors { message } }
}`;
type CartCompanyInfo = {
  discountCodes?: Array<{ code: string }> | null;
  buyerIdentity?: { purchasingCompany?: { location?: { id?: string | null } | null } | null } | null;
};

export const proxyStorefrontRequest = createServerFn({ method: "POST" })
  .inputValidator((input: ProxyInput) => {
    if (!input?.query || typeof input.query !== "string") {
      throw new Error("Missing or invalid GraphQL query.");
    }
    return input;
  })
  .handler(async ({ data }): Promise<ProxyResult> => {
    // Read the runtime secret — never available at build time.
    const storefrontToken =
      process.env["SHOPIFY_HEADLESS_STOREFRONT_TOKEN"] ??
      process.env["SHOPIFY_HEADLESS_STOREFRONT_TOKEN_TEST"] ??
      process.env["SHOPIFY_STOREFRONT_ACCESS_TOKEN"];

    if (!storefrontToken) {
      throw new Error("Shopify Storefront token is not configured on the server.");
    }

    const body: Record<string, unknown> = { query: data["query"] };
    if (data["variables"] !== undefined) body["variables"] = data["variables"];
    if (data["operationName"] !== undefined) body["operationName"] = data["operationName"];

    const callShopify = (payload: Record<string, unknown>) =>
      fetch(SHOPIFY_STOREFRONT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // Token stays server-side — never forwarded to the caller.
          "X-Shopify-Storefront-Access-Token": storefrontToken,
        },
        body: JSON.stringify(payload),
      });

    // Coupon codes are B2C-only (see src/lib/coupon-b2b-guard.ts): enforced
    // here on the cart itself, so a modified client can't bypass the UI.
    const couponAnalysis = analyzeCouponRequest(data["query"], data["variables"]);
    if (needsCouponGuard(couponAnalysis)) {
      const carts = await Promise.all(
        couponAnalysis.cartIds.map(async (id) => {
          try {
            const r = await callShopify({ query: CART_COMPANY_QUERY, variables: { id } });
            const cart = r.ok ? ((await r.json()) as { data?: { cart?: CartCompanyInfo | null } }).data?.cart : undefined;
            // Unknown cart state counts as a company cart: fail closed.
            if (!cart) return { id, hasCompanyLocation: !r.ok, hasDiscountCodes: false };
            return {
              id,
              hasCompanyLocation: !!cart.buyerIdentity?.purchasingCompany?.location?.id,
              hasDiscountCodes: (cart.discountCodes ?? []).length > 0,
            };
          } catch {
            return { id, hasCompanyLocation: true, hasDiscountCodes: false };
          }
        }),
      );
      const decision = decideCouponGuard(couponAnalysis, carts);
      if (decision.action === "reject") return { data: null, errors: [{ message: decision.message }] };
      for (const cartId of decision.clearCodesOn) {
        await callShopify({ query: CART_CLEAR_CODES_MUTATION, variables: { cartId } }).catch(() => {});
      }
    }

    const response = await callShopify(body);

    if (response.status === 402) {
      throw new Error(
        "Shopify: Payment required. Visit https://admin.shopify.com to upgrade your billing plan.",
      );
    }

    if (!response.ok) {
      throw new Error(`Shopify request failed (${response.status}).`);
    }

    const json = (await response.json()) as {
      data?: Record<string, unknown> | null;
      errors?: Array<{ message: string }>;
    };
    // Return only data + errors — never auth headers or env values.
    return {
      data: json.data ?? null,
      errors: json.errors ?? [],
    };
  });
