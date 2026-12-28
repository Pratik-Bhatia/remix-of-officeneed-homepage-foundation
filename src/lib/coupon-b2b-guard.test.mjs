// Run with: npx tsx --test src/lib/coupon-b2b-guard.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeCouponRequest, decideCouponGuard, needsCouponGuard, B2B_COUPON_ERROR } from "./coupon-b2b-guard.ts";

// The app's own query shapes (src/stores/cartStore.ts).
const CODES_UPDATE = `mutation cartDiscountCodesUpdate($cartId: ID!, $discountCodes: [String!]!) {
  cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) { cart { id discountCodes { code applicable } } userErrors { field message } }
}`;
const CART_CREATE = `mutation cartCreate($input: CartInput!) { cartCreate(input: $input) { cart { id discountCodes { code applicable } } } }`;
const IDENTITY_UPDATE = `mutation cartBuyerIdentityUpdate($cartId: ID!, $buyerIdentity: CartBuyerIdentityInput!) {
  cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) { cart { id } }
}`;
const B2C_CART = { id: "gid://shopify/Cart/b2c", hasCompanyLocation: false, hasDiscountCodes: false };
const B2B_CART = { id: "gid://shopify/Cart/b2b", hasCompanyLocation: true, hasDiscountCodes: false };

test("B2C: applying a code to a non-company cart is forwarded", () => {
  const a = analyzeCouponRequest(CODES_UPDATE, { cartId: B2C_CART.id, discountCodes: ["OFFICENEED10"] });
  assert.equal(a.addsDiscountCodes, true);
  assert.deepEqual(a.cartIds, [B2C_CART.id]);
  assert.deepEqual(decideCouponGuard(a, [B2C_CART]), { action: "forward", clearCodesOn: [] });
});

test("B2B: applying a code to a cart with a company location is rejected", () => {
  const a = analyzeCouponRequest(CODES_UPDATE, { cartId: B2B_CART.id, discountCodes: ["OFFICENEED10"] });
  assert.deepEqual(decideCouponGuard(a, [B2B_CART]), { action: "reject", message: B2B_COUPON_ERROR });
});

test("removing codes (empty list) is always allowed and needs no lookup", () => {
  const a = analyzeCouponRequest(CODES_UPDATE, { cartId: B2B_CART.id, discountCodes: [] });
  assert.equal(a.addsDiscountCodes, false);
  assert.equal(needsCouponGuard(a), false);
});

test("cartCreate with codes AND a company location (Buy Now / preview in Business mode) is rejected", () => {
  const a = analyzeCouponRequest(CART_CREATE, {
    input: { lines: [{ merchandiseId: "v", quantity: 1 }], discountCodes: ["OFFICENEED05"], buyerIdentity: { customerAccessToken: "t", companyLocationId: "gid://shopify/CompanyLocation/1" } },
  });
  assert.equal(a.setsCompanyLocation, true);
  assert.equal(decideCouponGuard(a, []).action, "reject");
});

test("cartCreate with codes for a B2C / Personal-mode buyer is forwarded", () => {
  const a = analyzeCouponRequest(CART_CREATE, {
    input: { lines: [], discountCodes: ["OFFICENEED05"], buyerIdentity: { customerAccessToken: "t", countryCode: "IN" } },
  });
  assert.deepEqual(decideCouponGuard(a, []), { action: "forward", clearCodesOn: [] });
});

test("attaching a company location clears codes already on that cart first", () => {
  const a = analyzeCouponRequest(IDENTITY_UPDATE, { cartId: "gid://shopify/Cart/x", buyerIdentity: { customerAccessToken: "t", companyLocationId: "gid://shopify/CompanyLocation/1" } });
  assert.equal(needsCouponGuard(a), true);
  assert.deepEqual(decideCouponGuard(a, [{ id: "gid://shopify/Cart/x", hasCompanyLocation: false, hasDiscountCodes: true }]), { action: "forward", clearCodesOn: ["gid://shopify/Cart/x"] });
});

test("a Personal-mode identity update (no company location) touches nothing", () => {
  const a = analyzeCouponRequest(IDENTITY_UPDATE, { cartId: "c", buyerIdentity: { customerAccessToken: "t", countryCode: "IN" } });
  assert.equal(needsCouponGuard(a), false);
});

test("bypass attempts: inline literals are detected", () => {
  const inline = `mutation { cartDiscountCodesUpdate(cartId: "gid://shopify/Cart/b2b", discountCodes: ["OFFICENEED10"]) { cart { id } } }`;
  const a = analyzeCouponRequest(inline, {});
  assert.equal(a.addsDiscountCodes, true);
  assert.deepEqual(a.cartIds, ["gid://shopify/Cart/b2b"]);
  assert.equal(decideCouponGuard(a, [B2B_CART]).action, "reject");
  // A single string is coerced to a list by GraphQL -- still a code.
  assert.equal(analyzeCouponRequest(`mutation { cartDiscountCodesUpdate(cartId: "c", discountCodes: "X") { cart { id } } }`, {}).addsDiscountCodes, true);
  // Inline company location in cartCreate.
  const create = `mutation { cartCreate(input: { discountCodes: ["X"], buyerIdentity: { companyLocationId: "gid://shopify/CompanyLocation/1" } }) { cart { id } } }`;
  assert.equal(decideCouponGuard(analyzeCouponRequest(create, {}), []).action, "reject");
});

test("bypass attempts: renamed variables are resolved", () => {
  const q = `mutation m($c: ID!, $codes: [String!]!) { cartDiscountCodesUpdate(cartId: $c, discountCodes: $codes) { cart { id } } }`;
  const a = analyzeCouponRequest(q, { c: B2B_CART.id, codes: ["OFFICENEED10"] });
  assert.equal(a.addsDiscountCodes, true);
  assert.deepEqual(a.cartIds, [B2B_CART.id]);
  assert.equal(decideCouponGuard(a, [B2B_CART]).action, "reject");
});

test("fails closed when a discount update's cart can't be identified", () => {
  const q = `mutation { cartDiscountCodesUpdate(cartId: SOMETHING_ODD, discountCodes: ["X"]) { cart { id } } }`;
  const a = analyzeCouponRequest(q, {});
  assert.equal(a.addsDiscountCodes, true);
  // An unquoted value still counts as a cart id; with no readable id at all, refuse.
  const noId = analyzeCouponRequest(`mutation { cartDiscountCodesUpdate(discountCodes: ["X"]) { cart { id } } }`, {});
  assert.equal(decideCouponGuard(noId, []).action, "reject");
});

test("ordinary reads (catalogue, cart query selecting discountCodes) are untouched", () => {
  const q = `query cart($id: ID!) { cart(id: $id) { id discountCodes { code applicable } } }`;
  const a = analyzeCouponRequest(q, { id: "c" });
  assert.equal(needsCouponGuard(a), false);
  assert.equal(needsCouponGuard(analyzeCouponRequest(`query { products(first: 250) { edges { node { id } } } }`, {})), false);
});
