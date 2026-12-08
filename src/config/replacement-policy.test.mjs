// Run with: npx tsx --test src/config/replacement-policy.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BRAND_WARRANTY_POLICY,
  BRANDED_PRODUCTS_POLICY,
  FRAGRANCE_POLICY,
  REPLACEMENT_EXCEPTIONS,
  REPLACEMENT_POLICY,
  REPLACEMENT_WINDOW_HOURS,
} from "./replacement-policy.ts";
import { isReplacementEligible, replacementRuleFor } from "../lib/replacement-eligibility.ts";

test("the guarantee states the 24-hour window, delivery start and mandatory unboxing video", () => {
  assert.equal(REPLACEMENT_WINDOW_HOURS, 24);
  assert.equal(REPLACEMENT_POLICY.title, "24-Hour Replacement Guarantee");
  assert.equal(
    REPLACEMENT_POLICY.summary,
    "If you receive a damaged, defective, or incorrect product, you can request a replacement within 24 hours of delivery. An unboxing video is mandatory as proof to help us verify claims and prevent fraudulent requests.",
  );
  assert.match(REPLACEMENT_POLICY.windowStart, /24-hour period starts from the time your order is delivered/);
});

test("the category exceptions carry the approved wording", () => {
  assert.equal(BRANDED_PRODUCTS_POLICY.title, "Branded and Customized Products");
  assert.match(BRANDED_PRODUCTS_POLICY.text, /cannot be returned or replaced once branding has been completed, except where applicable under law/);
  assert.match(FRAGRANCE_POLICY.text, /not eligible for returns or replacements/);
  assert.equal(BRAND_WARRANTY_POLICY.title, "Electronics and Computer Peripherals");
  assert.match(BRAND_WARRANTY_POLICY.text, /subject to the respective manufacturer's or brand's warranty, return and replacement policies/);
  assert.equal(REPLACEMENT_EXCEPTIONS.length, 3);
});

test("eligibility follows Shopify collections: fragrance, brand policy, standard (+ branding note)", () => {
  // Fragrances -- perfumes, deodorants and perfume gift sets -- are never eligible.
  for (const h of [["perfumes"], ["european-perfume"], ["body-deodorant"], ["perfume-gift-set-1"]]) {
    assert.deepEqual(replacementRuleFor(h), { kind: "fragrance" }, h.join());
    assert.equal(isReplacementEligible(h), false);
  }
  // Computer peripherals and electronics follow the brand's policy.
  for (const h of [["computer-accessories"], ["computer-accessories-1"], ["electronics"]]) {
    assert.deepEqual(replacementRuleFor(h), { kind: "brand-warranty" }, h.join());
    assert.equal(isReplacementEligible(h), false);
  }
  // Corporate gifting: the guarantee, flagged as brandable (branding exception shown).
  assert.deepEqual(replacementRuleFor(["gift-sets"]), { kind: "standard", brandable: true });
  // Other categories: the plain 24-hour guarantee.
  assert.deepEqual(replacementRuleFor(["printing-papers"]), { kind: "standard", brandable: false });
  assert.deepEqual(replacementRuleFor(["officeneed-exclusive"]), { kind: "standard", brandable: false });
  assert.equal(isReplacementEligible(["printing-papers"]), true);
});

test("the stricter rule wins when a product is in several collections; titles are never used", () => {
  assert.deepEqual(replacementRuleFor(["gift-sets", "perfume-gift-set-1"]), { kind: "fragrance" });
  assert.deepEqual(replacementRuleFor(["gift-sets", "electronics"]), { kind: "brand-warranty" });
  assert.deepEqual(replacementRuleFor([]), { kind: "standard", brandable: false });
  assert.deepEqual(replacementRuleFor(undefined), { kind: "standard", brandable: false });
});

test("the policy never offers change-of-mind returns", () => {
  assert.match(REPLACEMENT_POLICY.notChangeOfMind, /not returnable or exchangeable/);
  for (const text of Object.values(REPLACEMENT_POLICY)) {
    assert.doesNotMatch(text, /refund|money back|return (it|them|any product)/i);
  }
});

test("no page, component or config still states a 7-day replacement window", () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith(".gen.ts")) files.push(path);
    }
  };
  for (const d of ["routes", "components", "config", "hooks"]) walk(join(root, d));
  const stale = /7[-\s\u00a0]day|7[\s\u00a0]days of|seven[- ]day|REPLACEMENT_WINDOW_DAYS/i;
  assert.deepEqual(files.filter((f) => stale.test(readFileSync(f, "utf8"))), []);
});

test("no page still carries the old no-returns / 48-hour wording", () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith(".gen.ts")) files.push(path);
    }
  };
  walk(join(root, "routes"));
  walk(join(root, "components"));
  const stale = /no returns|non-returnable|no replacement|sales are final|within 48 hours|no-returns/i;
  const offenders = files.filter((f) => stale.test(readFileSync(f, "utf8")));
  assert.deepEqual(offenders, []);
});
