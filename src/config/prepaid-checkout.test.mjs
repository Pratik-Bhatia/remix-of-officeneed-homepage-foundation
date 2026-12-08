// Run with: npx tsx --test src/config/prepaid-checkout.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PREPAID_CHECKOUT, PRIORITY_DISPATCH } from "./prepaid-checkout.ts";
import { PrepaidCheckoutAssurance } from "../components/officeneed/PrepaidCheckoutAssurance.tsx";

test("approved prepaid wording names the three payment methods", () => {
  assert.equal(PREPAID_CHECKOUT.title, "100% Secure Prepaid Checkout");
  assert.equal(PREPAID_CHECKOUT.paymentMethods, "Pay securely using UPI, Credit/Debit Cards, or Net Banking.");
});

test("priority dispatch is a dispatch commitment, never a delivery promise", () => {
  assert.equal(PRIORITY_DISPATCH.title, "Priority 24-Hour Dispatch");
  assert.match(PRIORITY_DISPATCH.description, /dispatched within 24 hours, subject to operational conditions/);
  assert.doesNotMatch(`${PRIORITY_DISPATCH.title} ${PRIORITY_DISPATCH.description}`, /deliver(ed|y) (with)?in 24|24[- ]hour delivery|next[- ]day delivery/i);
});

test("the cart assurance renders the prepaid message", () => {
  const html = renderToStaticMarkup(createElement(PrepaidCheckoutAssurance));
  assert.match(html, /100% Secure Prepaid Checkout/);
  assert.match(html, /UPI, Credit\/Debit Cards, or Net Banking/);
  assert.match(html, /Priority 24-Hour Dispatch/);
  assert.doesNotMatch(html, /cash on delivery|\bCOD\b/i);
});

test("no component or route shows a 'No Cash on Delivery' banner", () => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(e.name) && !e.name.endsWith(".gen.ts")) files.push(p);
    }
  };
  walk(join(root, "routes"));
  walk(join(root, "components"));
  const negative = /No Cash on Delivery|COD is not available|Cash on Delivery \(COD\) is not available|online payments only/i;
  assert.deepEqual(files.filter((f) => negative.test(readFileSync(f, "utf8"))), []);
});
