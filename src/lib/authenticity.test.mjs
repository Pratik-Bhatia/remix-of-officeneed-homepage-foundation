// Run with: npx tsx --test src/lib/authenticity.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  PERFUME_COLLECTION_HANDLES,
  SOURCING_VERIFIED_TAG,
  isPerfumeProduct,
  showAuthenticityBadge,
} from "./authenticity.ts";
import { AuthenticityBadge } from "../components/officeneed/AuthenticityBadge.tsx";

const VERIFIED = [SOURCING_VERIFIED_TAG];

test("perfume collections come from the existing Fragrance Gifting taxonomy", () => {
  assert.deepEqual([...PERFUME_COLLECTION_HANDLES].sort(), ["eastern-perfume", "european-perfume", "perfume-gift-set-1"]);
});

test("a verified perfume in each perfume collection is eligible", () => {
  for (const handle of PERFUME_COLLECTION_HANDLES) {
    assert.equal(showAuthenticityBadge({ collectionHandles: ["perfumes", handle], tags: VERIFIED }), true, handle);
  }
});

test("a perfume whose sourcing is NOT verified never gets the claim", () => {
  assert.equal(showAuthenticityBadge({ collectionHandles: ["european-perfume"] }), false);
  assert.equal(showAuthenticityBadge({ collectionHandles: ["european-perfume"], tags: [] }), false);
  assert.equal(showAuthenticityBadge({ collectionHandles: ["european-perfume"], tags: ["bestseller", "verified"] }), false);
});

test("the verified tag is matched case-insensitively and trimmed, but exactly", () => {
  assert.equal(showAuthenticityBadge({ collectionHandles: ["eastern-perfume"], tags: [" Sourcing-Verified "] }), true);
  assert.equal(showAuthenticityBadge({ collectionHandles: ["eastern-perfume"], tags: ["sourcing-verified-pending"] }), false);
});

test("non-perfume products are unaffected, even when tagged", () => {
  for (const handles of [["body-deodorant"], ["perfumes"], ["office-stationary"], ["electronics"], ["corporate-gifts"], [], undefined]) {
    assert.equal(isPerfumeProduct(handles), false, String(handles));
    assert.equal(showAuthenticityBadge({ collectionHandles: handles, tags: VERIFIED }), false, String(handles));
  }
});

test("the badge component renders the approved wording only when eligible", () => {
  const render = (props) => renderToStaticMarkup(createElement(AuthenticityBadge, props));
  const html = render({ collectionHandles: ["perfume-gift-set-1"], tags: VERIFIED });
  assert.match(html, /100% Genuine/);
  assert.match(html, /Sourced from Authorized Distributors/);
  assert.equal(render({ collectionHandles: ["perfume-gift-set-1"], tags: [] }), "");
  assert.equal(render({ collectionHandles: ["office-stationary"], tags: VERIFIED }), "");
});
