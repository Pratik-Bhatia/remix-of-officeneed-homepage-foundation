// Run with: npx tsx --test src/config/branding-pricing.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { brandingChargeFor, brandingChargesFor, brandingCartLines, isBrandingServiceProduct, BRANDING_CHARGES_ENABLED, BRANDING_VARIANTS, BRANDING_LINE_PROPERTY } from "./branding-pricing.ts";

test("brief's scenarios: charge per customer type, method and quantity", () => {
  const cases = [
    ["b2c", "Laser Engraving", 1, 20],
    ["b2c", "Laser Engraving", 10, 200],
    ["b2c", "UV Printing", 1, 500],
    ["b2c", "UV Printing", 10, 500],
    ["b2c", "UV Printing", 50, 500],
    ["b2b", "Laser Engraving", 10, 150],
    ["b2b", "UV Printing", 10, 200],
    ["b2b", "UV Printing", 50, 1000],
    ["b2b", "Laser Engraving", 50, 750],
    ["b2c", "Laser Engraving", 5, 100],
  ];
  for (const [type, method, qty, expected] of cases) {
    assert.equal(brandingChargeFor(method, qty, type).total, expected, `${type} ${method} x${qty}`);
  }
});

test("B2C UV is a fixed setup charge shown with its effective per-unit cost", () => {
  for (const [qty, perUnit] of [[1, 500], [5, 100], [10, 50], [20, 25], [50, 10]]) {
    const c = brandingChargeFor("UV Printing", qty, "b2c");
    assert.equal(c.model, "per-order");
    assert.equal(c.total, 500);
    assert.equal(c.effectivePerUnit, perUnit);
  }
  assert.equal(brandingChargeFor("UV Printing", 3, "b2c").effectivePerUnit, 166.67);
});

test("gift sets are charged PER SET: 10 sets of diary + pen, both branded", () => {
  const both = (m) => [m, m]; // diary and pen, same method
  assert.equal(brandingChargesFor(both("Laser Engraving"), 10, "b2c").total, 200); // 10 x ₹20
  assert.equal(brandingChargesFor(both("Laser Engraving"), 10, "b2b").total, 150); // 10 x ₹15
  assert.equal(brandingChargesFor(both("UV Printing"), 10, "b2c").total, 500); // once per order
  assert.equal(brandingChargesFor(both("UV Printing"), 10, "b2b").total, 200); // 10 x ₹20
  // Three branded items in one set still charge once per set.
  assert.equal(brandingChargesFor(["Laser Engraving", "Laser Engraving", "Laser Engraving"], 10, "b2c").charges.length, 1);
  // A set using both methods pays each method once per set.
  assert.equal(brandingChargesFor(["UV Printing", "Laser Engraving", "UV Printing"], 10, "b2c").total, 500 + 200);
  assert.equal(brandingChargesFor(["UV Printing", "Laser Engraving"], 10, "b2b").total, 200 + 150);
});

const CONFIGURED = { ...BRANDING_VARIANTS };

test("the two verified Shopify service variants are connected", () => {
  assert.deepEqual(CONFIGURED, {
    laser: "gid://shopify/ProductVariant/68754779832413",
    uv: "gid://shopify/ProductVariant/68754780684381",
  });
});

test("one method per gift set, 15 sets: only the selected method is charged, once per set", () => {
  const cases = [
    ["b2c", "Laser Engraving", 300, [["L", 15, 20]]],
    ["b2c", "UV Printing", 500, [["UV", 1, 500]]],
    ["b2b", "Laser Engraving", 225, [["L", 15, 15]]],
    ["b2b", "UV Printing", 300, [["UV", 15, 20]]],
  ];
  for (const [type, method, total, lines] of cases) {
    const r = brandingChargesFor([method], 15, type);
    assert.equal(r.charges.length, 1, `${type} ${method}: one branding line`);
    assert.equal(r.total, total, `${type} ${method}`);
    const cart = brandingCartLines([method], 15, type, "Gift Set");
    assert.deepEqual(cart.map((l) => [l.merchandiseId === BRANDING_VARIANTS.laser ? "L" : "UV", l.quantity, l.expectedUnitPrice]), lines);
    assert.equal(cart.reduce((s, l) => s + l.quantity * l.expectedUnitPrice, 0), total, "checkout total = customizer total");
  }
});

test("Shopify lines: unconfigured variants refuse (never a silent free charge)", () => {
  Object.assign(BRANDING_VARIANTS, { laser: null, uv: null });
  try {
    assert.equal(brandingCartLines(["Laser Engraving"], 10, "b2c", "Pen"), null);
  } finally {
    Object.assign(BRANDING_VARIANTS, CONFIGURED);
  }
});

test("Shopify lines: two service products; B2C UV is quantity 1 (₹500/order), B2B UV is per unit (₹20)", () => {
  Object.assign(BRANDING_VARIANTS, { laser: "gid://L", uv: "gid://UV" });
  try {
    const lines = (methods, qty, type) => brandingCartLines(methods, qty, type, "Pen").map((l) => [l.merchandiseId, l.quantity, l.expectedUnitPrice]);
    assert.deepEqual(lines(["Laser Engraving"], 10, "b2c"), [["gid://L", 10, 20]]);
    assert.deepEqual(lines(["Laser Engraving"], 10, "b2b"), [["gid://L", 10, 15]]);
    assert.deepEqual(lines(["UV Printing"], 1, "b2c"), [["gid://UV", 1, 500]]);
    assert.deepEqual(lines(["UV Printing"], 50, "b2c"), [["gid://UV", 1, 500]]);
    assert.deepEqual(lines(["UV Printing"], 50, "b2b"), [["gid://UV", 50, 20]]);
    // Gift sets (10 sets, diary + pen both branded): quantity = sets, one line per service product.
    assert.deepEqual(lines(["Laser Engraving", "Laser Engraving"], 10, "b2c"), [["gid://L", 10, 20]]);
    assert.deepEqual(lines(["Laser Engraving", "Laser Engraving"], 10, "b2b"), [["gid://L", 10, 15]]);
    assert.deepEqual(lines(["UV Printing", "UV Printing"], 10, "b2c"), [["gid://UV", 1, 500]]);
    assert.deepEqual(lines(["UV Printing", "UV Printing"], 10, "b2b"), [["gid://UV", 10, 20]]);
    assert.deepEqual(lines(["UV Printing", "Laser Engraving", "UV Printing"], 10, "b2b"), [["gid://UV", 10, 20], ["gid://L", 10, 15]]);
    assert.deepEqual(lines(["UV Printing", "Laser Engraving"], 10, "b2c"), [["gid://UV", 1, 500], ["gid://L", 10, 20]]);
    const [line] = brandingCartLines(["Laser Engraving"], 3, "b2c", "Pen");
    assert.deepEqual(line.attributes, [{ key: BRANDING_LINE_PROPERTY, value: "Laser Engraving" }, { key: "Branding for", value: "Pen" }]);
    // Line total = Shopify unit price x quantity matches the displayed charge.
    // ...including gift sets, where the checkout total must equal the per-set display.
    const sets = [
      [["UV Printing"], 50, "b2c"], [["UV Printing"], 50, "b2b"], [["Laser Engraving"], 7, "b2b"],
      [["Laser Engraving", "Laser Engraving"], 10, "b2c"], [["Laser Engraving", "Laser Engraving"], 10, "b2b"],
      [["UV Printing", "UV Printing"], 10, "b2c"], [["UV Printing", "UV Printing"], 10, "b2b"],
      [["UV Printing", "Laser Engraving"], 25, "b2c"], [["UV Printing", "Laser Engraving"], 25, "b2b"],
    ];
    const expected = [500, 1000, 105, 200, 150, 500, 200, 1000, 875];
    sets.forEach(([m, q, t], i) => {
      const checkout = brandingCartLines(m, q, t, "Set").reduce((s, l) => s + l.quantity * l.expectedUnitPrice, 0);
      assert.equal(checkout, brandingChargesFor(m, q, t).total, `${t} ${m} x${q}`);
      assert.equal(checkout, expected[i], `${t} ${m} x${q}`);
    });
  } finally {
    Object.assign(BRANDING_VARIANTS, CONFIGURED);
  }
});

test("service products are recognised by tag or configured variant, never ordinary products", () => {
  assert.equal(isBrandingServiceProduct({ tags: ["Branding-Service"] }), true);
  assert.equal(isBrandingServiceProduct({ tags: ["pens", "corporate"] }), false);
  assert.equal(isBrandingServiceProduct(null), false);
  assert.equal(isBrandingServiceProduct({ tags: [], variants: { edges: [{ node: { id: "gid://UV" } }] } }), false);
  Object.assign(BRANDING_VARIANTS, { uv: "gid://UV" });
  try {
    assert.equal(isBrandingServiceProduct({ tags: [], variants: { edges: [{ node: { id: "gid://UV" } }] } }), true);
    assert.equal(isBrandingServiceProduct({ tags: [], variants: { edges: [{ node: { id: "gid://other" } }] } }), false);
  } finally {
    Object.assign(BRANDING_VARIANTS, CONFIGURED);
  }
});

test("when switched on, both service variants are configured (Buy Now never blocked by missing setup)", () => {
  if (!BRANDING_CHARGES_ENABLED) return;
  assert.ok(BRANDING_VARIANTS.laser && BRANDING_VARIANTS.uv);
  for (const t of ["b2c", "b2b"]) for (const m of ["Laser Engraving", "UV Printing"]) assert.ok(brandingCartLines([m], 1, t, "x"));
});
