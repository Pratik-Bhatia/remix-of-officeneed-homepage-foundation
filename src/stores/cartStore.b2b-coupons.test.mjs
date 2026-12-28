// Coupons are B2C-only: an approved business account shopping in Business
// mode can't preview, apply or carry codes (client half; the Storefront
// proxy enforces the same rule on the cart -- src/lib/coupon-b2b-guard.ts).
//
// Run with: npx tsx --test --experimental-test-module-mocks src/stores/cartStore.b2b-coupons.test.mjs
import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";

if (typeof globalThis.localStorage === "undefined") {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}
if (typeof globalThis.window === "undefined") {
  globalThis.window = { localStorage: globalThis.localStorage, addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
}

mock.module("@/lib/customer", { namedExports: { getCustomerToken: () => "token" } });
mock.module("sonner", { namedExports: { toast: { error() {}, success() {}, warning() {}, info() {} } } });
mock.module("@/lib/meta-pixel", { namedExports: { trackAddToCart: () => {}, trackInitiateCheckout: () => {} } });
mock.module("@/lib/attribution", { namedExports: { appendAttribution: (url) => url, getAttribution: () => ({}) } });
mock.module("@/lib/customer-cart.functions", { namedExports: { getCustomerCart: async () => ({ cartId: null }), saveCustomerCart: async () => ({ ok: true }) } });
mock.module("@/lib/b2b.functions", { namedExports: { resolveB2BSession: async () => ({ status: "b2c", customerId: null }) } });

const requests = [];
const cartWith = (codes) => ({
  id: "gid://shopify/Cart/1", checkoutUrl: "https://checkout/1",
  discountCodes: codes.map((code) => ({ code, applicable: true })),
  cost: { subtotalAmount: { amount: "1000.00", currencyCode: "INR" }, totalAmount: { amount: "900.00", currencyCode: "INR" } },
  lines: { edges: [] }, buyerIdentity: null,
});
mock.module("@/lib/shopify", {
  namedExports: {
    storefrontApiRequest: async (query, variables) => {
      requests.push({ query, variables });
      if (query.includes("cartDiscountCodesUpdate")) {
        return { data: { cartDiscountCodesUpdate: { cart: cartWith(variables.discountCodes), userErrors: [], warnings: [] } } };
      }
      if (query.includes("cartCreate")) {
        return { data: { cartCreate: { cart: cartWith(variables.input.discountCodes ?? []), userErrors: [], warnings: [] } } };
      }
      return { data: {} };
    },
  },
});

const { useCartStore, previewCouponForLine } = await import("./cartStore.ts");
const { useB2BStore, areCouponsBlocked } = await import("./b2bStore.ts");

const item = { lineId: "l1", variantId: "gid://shopify/ProductVariant/1", variantTitle: "Default", quantity: 1, selectedOptions: [],
  price: { amount: "1000", currencyCode: "INR" },
  product: { node: { id: "p1", title: "Gift set", handle: "gift", collections: { edges: [{ node: { handle: "gift-sets" } }] }, images: { edges: [] }, variants: { edges: [] } } } };

const asBuyer = (status, shoppingMode) =>
  useB2BStore.setState({ status, shoppingMode, companyLocationId: status === "b2b" ? "gid://shopify/CompanyLocation/1" : null, resolved: true, customerId: "c" });

beforeEach(() => {
  requests.length = 0;
  useCartStore.setState({ cartId: "gid://shopify/Cart/1", items: [item], discountCodes: [], checkoutUrl: "https://checkout/1" });
});

test("classification: only approved accounts in Business mode are blocked", () => {
  assert.equal(areCouponsBlocked({ status: "idle", shoppingMode: "b2c" }), false); // signed out
  assert.equal(areCouponsBlocked({ status: "b2c", shoppingMode: "b2c" }), false); // signed-in B2C
  assert.equal(areCouponsBlocked({ status: "pending", shoppingMode: "b2c" }), false); // pending application
  assert.equal(areCouponsBlocked({ status: "b2b", shoppingMode: "b2c" }), false); // approved, Personal mode
  assert.equal(areCouponsBlocked({ status: "b2b", shoppingMode: "b2b" }), true); // approved, Business mode
  assert.equal(areCouponsBlocked({ status: "needs-location", shoppingMode: "b2b" }), true);
});

test("Business mode: apply / replace / preview are refused without calling Shopify", async () => {
  asBuyer("b2b", "b2b");
  const a = await useCartStore.getState().applyDiscountCodeChecked("OFFICENEED10");
  assert.equal(a.status, "error");
  assert.match(a.message, /business/);
  const r = await useCartStore.getState().replaceDiscountCode("OFFICENEED10");
  assert.equal(r.status, "error");
  const p = await previewCouponForLine({ code: "OFFICENEED10", variantId: item.variantId, quantity: 1 });
  assert.equal(p.status, "not-applicable");
  assert.equal(requests.length, 0);
  assert.deepEqual(useCartStore.getState().discountCodes, []);
});

test("Business mode: codes already on the cart can be cleared", async () => {
  asBuyer("b2b", "b2b");
  useCartStore.setState({ discountCodes: [{ code: "OFFICENEED10", applicable: true }] });
  await useCartStore.getState().removeAllDiscountCodes();
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].variables.discountCodes, []);
  assert.deepEqual(useCartStore.getState().discountCodes, []);
});

test("B2C, pending and Personal-mode shoppers can still apply codes", async () => {
  for (const [status, mode] of [["idle", "b2c"], ["b2c", "b2c"], ["pending", "b2c"], ["b2b", "b2c"]]) {
    asBuyer(status, mode);
    useCartStore.setState({ cartId: "gid://shopify/Cart/1", items: [item], discountCodes: [] });
    requests.length = 0;
    const res = await useCartStore.getState().applyDiscountCodeChecked("OFFICENEED10");
    assert.notEqual(res.status, "error", `${status}/${mode}: ${res.message}`);
    assert.ok(requests.some((q) => q.query.includes("cartDiscountCodesUpdate") || q.query.includes("cartCreate")), `${status}/${mode} reached Shopify`);
  }
});
