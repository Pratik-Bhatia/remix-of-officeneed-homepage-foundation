// Run with: node --experimental-test-module-mocks --import tsx --test src/lib/shopify.branding-hidden.test.mjs
import { test, mock } from "node:test";
import assert from "node:assert/strict";

const product = (handle, tags = []) => ({ handle, title: handle, tags, variants: { edges: [{ node: { id: `gid://${handle}` } }] } });
const catalogue = [product("steel-pen"), product("laser-engraving", ["branding-service"]), product("uv-printing", ["branding-service"]), product("diary")];

mock.module("@/lib/shopify.functions", {
  namedExports: {
    proxyStorefrontRequest: async ({ data: { query, variables } }) => {
      if (query.includes("collection(handle")) return { data: { collection: { products: { edges: catalogue.map((node) => ({ node })) } } } };
      if (/product\(handle/.test(query)) return { data: { product: catalogue.find((p) => p.handle === variables.handle) ?? null } };
      return { data: { products: { edges: catalogue.map((node) => ({ cursor: node.handle, node })), pageInfo: { hasNextPage: false } } } };
    },
  },
});
mock.module("sonner", { namedExports: { toast: { error() {}, info() {}, success() {} } } });

const { fetchProducts, fetchAllProducts, fetchProductByHandle, fetchRelatedProducts } = await import("./shopify.ts");

test("branding service products never reach listings, search or recommendations", async () => {
  assert.deepEqual((await fetchProducts(250)).map((e) => e.node.handle), ["steel-pen", "diary"]);
  assert.deepEqual((await fetchAllProducts()).map((e) => e.node.handle), ["steel-pen", "diary"]);
  assert.deepEqual((await fetchRelatedProducts("x", "", ["pens"], 4)).map((p) => p.handle), ["steel-pen", "diary"]);
});

test("a branding service product has no product page; ordinary products still load", async () => {
  assert.equal(await fetchProductByHandle("uv-printing"), null);
  assert.equal((await fetchProductByHandle("steel-pen"))?.handle, "steel-pen");
});
