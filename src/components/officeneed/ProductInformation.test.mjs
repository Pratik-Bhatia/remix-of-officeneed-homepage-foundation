// Run with: npx tsx --test src/components/officeneed/ProductInformation.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProductInformation } from "./ProductInformation.tsx";

const render = (product) => renderToStaticMarkup(createElement(ProductInformation, { product }));
const titles = (html) => [...html.matchAll(/<summary[^>]*>([^<]+)/g)].map((m) => m[1].replace("&amp;", "&"));

test("a standard product shows its sections and no Delivery & Returns", () => {
  const html = render({
    category: "Corporate Gifting",
    description: "A gift set.",
    specifications: [{ label: "Colour", value: "Blue" }],
    features: ["Leather cover"],
  });
  assert.deepEqual(titles(html), ["DESCRIPTION", "PRODUCT DETAILS", "KEY FEATURES"]);
  assert.doesNotMatch(html, /delivery|returns|refund/i);
});

test("a fragrance keeps its core sections and has no Delivery & Returns", () => {
  const html = render({ category: "Fragrance Gifting", name: "Test EDP", description: "" });
  assert.deepEqual(titles(html), ["DESCRIPTION", "PRODUCT DETAILS", "FRAGRANCE NOTES"]);
  assert.doesNotMatch(html, /delivery|returns|refund/i);
});

test("a product with no information renders nothing, not an empty divider", () => {
  assert.equal(render({ category: "Office Stationery" }), "");
});

test("REPLACEMENT POLICY sits directly below PRODUCT DETAILS, or last when there is none", () => {
  const policy = createElement("p", null, "Policy body");
  const withDetails = render2({
    category: "Corporate Gifting",
    description: "A gift set.",
    specifications: [{ label: "Colour", value: "Blue" }],
    features: ["Leather cover"],
  }, policy);
  assert.deepEqual(titles(withDetails), ["DESCRIPTION", "PRODUCT DETAILS", "REPLACEMENT POLICY", "KEY FEATURES"]);
  assert.match(withDetails, /Policy body/);

  // PRODUCT DETAILS supplied as a metafield section is found the same way
  const metafieldDetails = render2({
    category: "Office Stationery",
    description: "Paper.",
    customSections: [{ title: "Key features", contentHtml: "<p>x</p>" }, { title: "Product details", contentHtml: "<p>y</p>" }, { title: "Material", contentHtml: "<p>z</p>" }],
  }, policy);
  assert.deepEqual(titles(metafieldDetails), ["DESCRIPTION", "KEY FEATURES", "PRODUCT DETAILS", "REPLACEMENT POLICY", "MATERIAL"]);

  // no PRODUCT DETAILS: last; and a product with no other information still gets it
  assert.deepEqual(titles(render2({ category: "Office Stationery", description: "Paper." }, policy)), ["DESCRIPTION", "REPLACEMENT POLICY"]);
  assert.deepEqual(titles(render2({ category: "Office Stationery" }, policy)), ["REPLACEMENT POLICY"]);
});

function render2(product, replacementPolicy) {
  return renderToStaticMarkup(createElement(ProductInformation, { product, replacementPolicy }));
}
