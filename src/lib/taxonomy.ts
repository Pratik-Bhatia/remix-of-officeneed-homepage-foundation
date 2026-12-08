export type MainCategory =
  | "Officeneed Exclusive"
  | "Corporate Gifting"
  | "Fragrance Gifting"
  | "Office Stationery"
  | "Computer Peripherals";

export type CollectionMapping = {
  title: string;
  id: string | null;
  handle: string | null;
};

export type CategoryNode = CollectionMapping & {
  subcategories: Record<string, CollectionMapping>;
};

export const TAXONOMY: Record<MainCategory, CategoryNode> = {
  "Officeneed Exclusive": {
    title: "Officeneed Exclusive",
    id: "gid://shopify/Collection/498084970724",
    handle: "officeneed-exclusive",
    subcategories: {
      "Featured Exclusives": { title: "Featured Exclusives", id: null, handle: "featured-exclusives" },
      "New Exclusives": { title: "New Exclusives", id: null, handle: "new-exclusives" },
      
    }
  },
  "Corporate Gifting": {
    title: "Corporate Gifting",
    id: "gid://shopify/Collection/315650965597",
    handle: "corporate-gifting",
    subcategories: {
      "Gift Sets": { title: "Gift Sets", id: null, handle: "gift-sets" },
      "Drinkware & Utensils": { title: "Drinkware & Utensils", id: null, handle: "drinkware-utensils" },
      "Bags": { title: "Bags", id: null, handle: "bags" },
      "Diaries": { title: "Diaries", id: null, handle: "diaries" },
      "Luxury Pens": { title: "Luxury Pens", id: null, handle: "luxury-pens" },
      "Metal Pen": { title: "Metal Pen", id: null, handle: "metal-pen" },
      "Keychains": { title: "Keychains", id: null, handle: "keychains" },
      "Mobile Stand": { title: "Mobile Stand", id: null, handle: "mobile-stand" },
      "Electronics": { title: "Electronics", id: "gid://shopify/Collection/316637937757", handle: "electronics" },
    }
  },
  "Fragrance Gifting": {
    title: "Fragrance Gifting",
    id: "gid://shopify/Collection/315481129053",
    handle: "perfumes",
    subcategories: {
      "European Perfume": { title: "European Perfume", id: "gid://shopify/Collection/315489419357", handle: "european-perfume" },
      "Middle Eastern Perfume": { title: "Middle Eastern Perfume", id: "gid://shopify/Collection/315489550429", handle: "eastern-perfume" },
      "Body Deodorant": { title: "Body Deodorant", id: "gid://shopify/Collection/315905540189", handle: "body-deodorant" },
      "Perfume Gift Set": { title: "Perfume Gift Set", id: "gid://shopify/Collection/316757409885", handle: "perfume-gift-set-1" }
    }
  },
  "Office Stationery": {
    title: "Office Stationery",
    id: "gid://shopify/Collection/498084806884",
    handle: "office-stationary",
    subcategories: {
      "Files and Folders": { title: "Files and Folders", id: null, handle: "files-and-folders" },
      "Printing Papers": { title: "Printing Papers", id: null, handle: "printing-papers" },
      "Staplers and Punching": { title: "Staplers and Punching", id: null, handle: "staplers-and-punching" },
      "Pen": { title: "Pen", id: null, handle: "pen" },
      "Calculator": { title: "Calculator", id: null, handle: "calculator" },
      "Tape": { title: "Tape", id: null, handle: "tape" },
      "Sticky Notes": { title: "Sticky Notes", id: null, handle: "sticky-notes" },
      "Pins & Clips": { title: "Pins & Clips", id: null, handle: "pins-clips" },
      "Adhesive": { title: "Adhesive", id: null, handle: "adhesive" }
    }
  },
  "Computer Peripherals": {
    title: "Computer Peripherals",
    id: "gid://shopify/Collection/498085003492",
    handle: "computer-accessories",
    subcategories: {
      "Computer Accessories": { title: "Computer Accessories", id: "gid://shopify/Collection/315533361245", handle: "computer-accessories-1" },
      "Cables & Adapters": { title: "Cables & Adapters", id: null, handle: "cables-and-adapters" },
      "Storage Devices": { title: "Storage Devices", id: null, handle: "storage-devices" },
      "Printer": { title: "Printer", id: null, handle: "printer" },
      "Consumables": { title: "Consumables", id: null, handle: "ink-and-cartridge" },
    }
  }
};

export const MAIN_CATEGORIES = Object.keys(TAXONOMY) as MainCategory[];

/**
 * Live display title for a taxonomy node (main category OR subcategory),
 * resolved by its stable `handle` against the site's already-fetched live
 * Shopify collections list (see `useShopifyCollections` in
 * shopify-overlay.ts -- the SAME cached query every page that needs
 * collection data already uses, not a second fetch).
 *
 * This is the ONLY place a Shopify-sourced category/subcategory name should
 * be read for DISPLAY. `node.title` above is the stable fallback (shown
 * only before the live fetch resolves, or if the collection is ever
 * deleted in Shopify) -- it is deliberately NEVER used directly for display
 * anywhere else in the app, and this function must NEVER be used for
 * matching/classification (that stays handle-based, via
 * `productBelongsToCategory`/`getCategoryHandles`, or the static `.title`
 * string used as a stable enum-like key against `product.category` /
 * `product.subcategories` -- renaming a collection in Shopify must not
 * change how existing products are classified).
 */
export function resolveLiveTitle(
  collections: Array<{ handle: string; title: string }>,
  node: Pick<CollectionMapping, "handle" | "title">,
): string {
  if (!node.handle) return node.title;
  const override = DISPLAY_TITLE_OVERRIDES[node.handle];
  if (override) return override;
  const live = collections.find((c) => c.handle === node.handle);
  // Display-only spelling fix: the Shopify collection is titled "stationary".
  return (live?.title ?? node.title).replace(/\bstationary\b/gi, (w) => (w[0] === "S" ? "Stationery" : "stationery"));
}

/**
 * Display-only labels for collections whose Shopify title doesn't match the
 * site's naming ("Office stationary", "Perfume gift set"). The Shopify
 * collection, its handle and its URL are untouched; only what shoppers read
 * changes.
 */
export const DISPLAY_TITLE_OVERRIDES: Readonly<Record<string, string>> = {
  "office-stationary": "Office Stationery",
  "perfume-gift-set-1": "Perfume Gift Sets",
  "computer-accessories": "Computer Peripherals",
};

/**
 * True when `handle` still exists in the live Shopify collections list --
 * false only once the fetch has actually completed and the handle is
 * genuinely gone (a category/subcategory deleted in Shopify), so a
 * still-loading fetch never causes a flash of hidden content.
 */
export function isLiveCollection(
  collections: Array<{ handle: string }>,
  handle: string | null,
  isLoading: boolean,
): boolean {
  if (!handle) return false;
  if (isLoading && collections.length === 0) return true;
  return collections.some((c) => c.handle === handle);
}

export function getCategoryByHandle(handle: string): { parentTitle?: string; node: CollectionMapping } | null {
  for (const main of Object.values(TAXONOMY)) {
    if (main.handle === handle) return { node: main };
    for (const sub of Object.values(main.subcategories)) {
      if (sub.handle === handle) return { parentTitle: main.title, node: sub };
    }
  }
  return null;
}

export function getCategoryByTitle(title: string): { parentTitle?: string; node: CollectionMapping } | null {
  for (const main of Object.values(TAXONOMY)) {
    if (main.title === title) return { node: main };
    for (const sub of Object.values(main.subcategories)) {
      if (sub.title === title) return { parentTitle: main.title, node: sub };
    }
  }
  return null;
}

/**
 * Resolves a Shopify collection handle (main category OR any of its
 * subcategories, e.g. "corporate-gifting" or "luxury-pens") to the OfficeGPT
 * entry context it belongs to -- reusing `getCategoryByHandle` (the same
 * taxonomy lookup the product listing page already uses) rather than a
 * second, separately-maintained handle mapping. Returns `undefined` for any
 * handle outside Corporate Gifting / Fragrance Gifting (including unrecognized
 * handles), so callers naturally fall back to the generic OfficeGPT flow.
 */
export function getOfficeGptContextCategory(handle: string | undefined): "fragrance" | "corporate" | undefined {
  if (!handle) return undefined;
  const match = getCategoryByHandle(handle);
  if (!match) return undefined;
  const mainTitle = match.parentTitle ?? match.node.title;
  if (mainTitle === "Corporate Gifting") return "corporate";
  if (mainTitle === "Fragrance Gifting") return "fragrance";
  return undefined;
}

/**
 * All real Shopify collection handles that belong to a main category's
 * collection tree: the category's own handle plus every subcategory handle.
 *
 * IMPORTANT: a product can be manually curated into a subcategory collection
 * (e.g. "luxury-pens") without also being added to the parent collection
 * (e.g. "corporate-gifting") in Shopify -- confirmed against the live
 * catalogue, where several real Corporate Gifting and Computer Peripherals
 * products carry only a subcategory handle. Matching against this full set
 * (not just the parent handle) is required to avoid under-including
 * legitimate products.
 */
export function getCategoryHandles(category: MainCategory): string[] {
  const node = TAXONOMY[category];
  const handles = [node.handle, ...Object.values(node.subcategories).map((s) => s.handle)];
  return handles.filter((h): h is string => Boolean(h));
}

/**
 * Shopify collection membership as the SOURCE OF TRUTH for "does this
 * product belong to `category`" -- true when any of the product's real
 * Shopify collection handles falls within that category's collection tree
 * (main collection or any of its subcategory collections).
 *
 * Deliberately does NOT consult keyword/title/description classification --
 * see `classify()` in shopify-overlay.ts, which is known to cross-contaminate
 * categories (e.g. "Ink Bottle" matching a "bottle" keyword rule) and must
 * not be used to decide recommendation eligibility.
 */
export function productBelongsToCategory(
  collectionHandles: string[] | undefined,
  category: MainCategory,
): boolean {
  if (!collectionHandles || collectionHandles.length === 0) return false;
  const categoryHandles = getCategoryHandles(category);
  return collectionHandles.some((h) => categoryHandles.includes(h));
}

/**
 * The most specific known subcategory label for a product within `category`,
 * derived from its real Shopify collection handles (prefers a subcategory
 * match over the bare main-category handle). Falls back to the category
 * title itself when only the main collection handle matched.
 *
 * Used for display only (e.g. the recommendation card's category badge) --
 * never for eligibility decisions.
 */
export function getDisplayCategoryLabel(
  collectionHandles: string[] | undefined,
  category: MainCategory,
  collections: Array<{ handle: string; title: string }> = [],
): string {
  const node = TAXONOMY[category];
  for (const handle of collectionHandles ?? []) {
    for (const sub of Object.values(node.subcategories)) {
      if (sub.handle === handle) return resolveLiveTitle(collections, sub);
    }
  }
  return resolveLiveTitle(collections, node);
}

/**
 * The most specific known subcategory's STABLE title for a product within
 * `category`, derived from its real Shopify collection handles (prefers a
 * subcategory match over the bare main-category handle). Falls back to the
 * category's own stable title when none of the product's handles match a
 * known subcategory (e.g. it was added only to the main collection, or only
 * to a brand-new subcategory collection not yet registered in TAXONOMY --
 * same as any other new subcategory, that one new entry is what teaches the
 * site to recognize it specifically).
 *
 * Unlike `getDisplayCategoryLabel` (which live-resolves a Shopify-side
 * rename for on-screen display), this returns the STABLE `.title` -- this is
 * used as a classification key (`product.category`/`product.subcategories`,
 * matched against `makeBrandingKey`/`getPrintableArea`/filter rules), which
 * must stay stable across a Shopify-side rename, exactly like
 * `productBelongsToCategory` above.
 */
export function resolveSubcategoryFromHandles(
  collectionHandles: string[] | undefined,
  category: MainCategory,
): string {
  const node = TAXONOMY[category];
  for (const handle of collectionHandles ?? []) {
    for (const sub of Object.values(node.subcategories)) {
      if (sub.handle === handle) return sub.title;
    }
  }
  return node.title;
}
