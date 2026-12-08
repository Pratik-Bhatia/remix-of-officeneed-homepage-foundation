// Run with: npx tsx --test src/lib/review-pool.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { interleaveByProduct, shortReviewerName } from "./review-pool.ts";

const seeded = (seed) => () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

test("interleaveByProduct keeps every review exactly once", () => {
  const items = [
    { id: 1, handle: "a" }, { id: 2, handle: "a" }, { id: 3, handle: "a" },
    { id: 4, handle: "b" }, { id: 5, handle: "c" }, { id: 6, handle: "c" },
  ];
  const out = interleaveByProduct(items, seeded(7));
  assert.deepEqual(out.map((x) => x.id).sort(), [1, 2, 3, 4, 5, 6]);
});

test("the same product never comes twice in a row while other products remain", () => {
  const items = [];
  for (let i = 0; i < 12; i++) items.push({ id: i, handle: ["a", "b", "c", "d"][i % 4] });
  for (const seed of [1, 2, 3, 42, 99]) {
    const out = interleaveByProduct(items, seeded(seed));
    for (let i = 1; i < out.length; i++) assert.notEqual(out[i].handle, out[i - 1].handle, `seed ${seed} at ${i}`);
  }
});

test("order varies with the random source (old and new reviews mix)", () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ id: i, handle: `p${i}` }));
  const a = interleaveByProduct(items, seeded(1)).map((x) => x.id).join();
  const b = interleaveByProduct(items, seeded(2)).map((x) => x.id).join();
  assert.notEqual(a, b);
});

test("shortReviewerName", () => {
  assert.equal(shortReviewerName("Omar Sheikh"), "Omar S.");
  assert.equal(shortReviewerName("Rugved  Joshi"), "Rugved J.");
  assert.equal(shortReviewerName("Anna Maria Lopez"), "Anna L.");
  assert.equal(shortReviewerName("Roshan"), "Roshan");
  assert.equal(shortReviewerName("  "), "");
});
