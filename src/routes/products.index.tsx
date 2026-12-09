import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search, SlidersHorizontal, PackageSearch, LayoutGrid } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { COUNTED_FILTER_KINDS, buildFilterGroups, computePriceBuckets, facetCounts, productMatchesFilters, normalizeFilterValue, type FilterGroup } from "@/lib/filters";
import { searchProducts, getSearchSuggestion } from "@/lib/search";
import { Navbar } from "@/components/officeneed/Navbar";
// Bundled copy of the Lovable-hosted brand mark (same 7,337-byte file): the
// "/__l5e/..." asset URL only resolves on Lovable hosting, so it 404'd
// everywhere else (localhost, previews) and the tile showed no image.
import exclusiveLogoUrl from "@/assets/officeneed-exclusive-logo.svg";
import { Footer } from "@/components/officeneed/Footer";
import { ProductCard } from "@/components/officeneed/ProductCard";
import { LoadError, ProductGridSkeleton, hideBrokenImage } from "@/components/officeneed/skeletons";
import { ComingSoonBanner } from "@/components/officeneed/ComingSoonBanner";
import { trackGoogleViewItemList } from "@/lib/google-analytics";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { shopifyImageUrl } from "@/lib/shopify-image";
import {
  productSortOptions,
  products,
  sortProducts,
} from "@/lib/products";
import type { ProductSort } from "@/lib/products";
import { useShopifyCatalogue, useShopifyCollections } from "@/lib/shopify-overlay";
import { getCategoryByHandle, TAXONOMY, MAIN_CATEGORIES, resolveLiveTitle, isLiveCollection, type MainCategory } from "@/lib/taxonomy";
import { SHOPPING_SEGMENTS, collectionInSegment, isShoppingSegment, productInSegment, type ShoppingSegment } from "@/lib/shopping-segments";

const TITLE = "Products — Officeneed";
const DESCRIPTION =
  "Explore business essentials, gifting solutions, technology, office supplies and more — sourced through one trusted partner.";

type ProductsSearch = {
  collection?: string;
  /** `business`: every business category in one listing (see shopping-segments.ts). Ignored when a collection is set. */
  segment?: ShoppingSegment;
  missingMapping?: string;
  sort?: ProductSort;
  q?: string;
  f?: Record<string, string[]>;
  /** `all`: the shopper explicitly picked a main category's "All" tab, so the
   * whole category is shown instead of auto-selecting its first subcategory. */
  view?: "all";
};

const categoryImages: Record<string, string> = {
  "Corporate Gifting": "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=300&q=75",
  "Office Stationery": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=300&q=75",
  "Hardware Supplies": "https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=300&q=75",
  "Officeneed Exclusive": "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=300&q=75",
  "Fragrance Gifting": "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=300&q=75",
  "All Products": "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=300&q=75",
};

// Subcategory strip, one standard design for every main category: a leading
// "All" tab, then the subcategories in a display order with short single-line
// labels. Labels/order are display-only -- the taxonomy.ts keys ("Metal Pen",
// "Drinkware & Utensils", "Pen", ...) and their handles/URLs stay untouched,
// because branding limits, printable areas and the chat flow are keyed on
// them. Opening a main category still auto-selects its first subcategory;
// the "All" tab adds view=all to the URL to show the whole category instead.
type StripConfig = {
  /** Taxonomy keys in display order; any key not listed follows in taxonomy order. */
  order?: string[];
  /** Taxonomy key -> strip label. Unlisted keys use the live Shopify title. */
  labels?: Record<string, string>;
  /** "dense" spreads 8+ tabs edge to edge from 1024px; "sparse" left-aligns them. */
  density: "dense" | "sparse";
  /** Use each subcategory's first product photo instead of its collection image. */
  productThumbnails?: boolean;
};
const stripConfigs: Record<MainCategory, StripConfig> = {
  "Corporate Gifting": {
    order: ["Gift Sets", "Drinkware & Utensils", "Diaries", "Bags", "Electronics", "Metal Pen", "Mobile Stand", "Keychains", "Luxury Pens"],
    labels: { "Drinkware & Utensils": "Drinkware", "Metal Pen": "Metal Pens", "Mobile Stand": "Mobile Stands" },
    density: "dense",
  },
  "Fragrance Gifting": {
    labels: {
      "European Perfume": "European Perfumes",
      "Middle Eastern Perfume": "Middle Eastern Perfumes",
      "Body Deodorant": "Body Deodorants",
      "Perfume Gift Set": "Perfume Gift Sets",
    },
    density: "sparse",
  },
  "Office Stationery": {
    labels: {
      "Files and Folders": "Files & Folders",
      "Printing Papers": "Printing Paper",
      "Staplers and Punching": "Staplers & Punches",
      Pen: "Pens & Pencils",
      Calculator: "Calculators",
      Tape: "Tapes",
      "Sticky Notes": "Sticky Notes",
      "Pins & Clips": "Pins & Clips",
      Adhesive: "Adhesives",
    },
    density: "dense",
  },
  "Computer Peripherals": {
    labels: { "Computer Accessories": "Accessories", "Cables & Adapters": "Cables & Adapters", Printer: "Printers" },
    density: "sparse",
  },
  "Officeneed Exclusive": { density: "sparse", productThumbnails: true },
};
const stripRowClass: Record<StripConfig["density"], string> = {
  dense: "gap-4 lg:justify-between lg:gap-3",
  sparse: "gap-4 lg:justify-start lg:gap-7",
};

/** Rendered width requested from Shopify for strip/category tile images (56-64px tiles, up to 3x density). */
const STRIP_IMAGE_WIDTH = 160;

const subcategoryImages: Record<string, string> = {
  "Gift Sets": "https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=200&q=75",
};

export const Route = createFileRoute("/products/")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): ProductsSearch => {
    const rawCollection = typeof search["collection"] === "string" ? search["collection"] : "";
    const rawMissing = typeof search["missingMapping"] === "string" ? search["missingMapping"] : "";
    const rawSort = String(search["sort"] ?? "");
    // TanStack Router's default search-param codec parses a purely numeric
    // query string (e.g. "?q=926") into the JS number 926, not the string
    // "926" -- confirmed live (this is exactly why searching the bare
    // numeric portion of a product code crashed the page instead of just
    // finding nothing). A strict `typeof === "string"` check here silently
    // discarded that case instead of fixing it, and still let a non-string
    // `q` leak through downstream, crashing `query.trim()`. String(...)
    // normalizes any primitive the codec can produce for a scalar param
    // (string or number) into the real text the shopper typed, the same
    // pattern `rawSort` above already uses -- an object/array (a malformed
    // `q[]=...`) is rejected, since a query is never anything but text.
    const rawQueryValue = search["q"];
    const rawQuery =
      typeof rawQueryValue === "string" ? rawQueryValue : typeof rawQueryValue === "number" ? String(rawQueryValue) : "";
    const rawF = search["f"] as Record<string, string[]> | undefined;
    
    const result: ProductsSearch = {};
    if (rawCollection) result.collection = rawCollection;
    // Business Products context survives selecting one of its categories or
    // subcategories (e.g. ?segment=business&collection=gift-sets); any other
    // collection drops it.
    const rawSegment = search["segment"];
    if (isShoppingSegment(rawSegment) && (!rawCollection || collectionInSegment(rawCollection, rawSegment))) {
      result.segment = rawSegment;
    }
    if (rawMissing) result.missingMapping = rawMissing;
    if ((productSortOptions as readonly string[]).includes(rawSort)) {
      result.sort = rawSort as ProductSort;
    }
    if (rawQuery) result.q = rawQuery;
    if (rawF) result.f = rawF;
    if (rawCollection && search["view"] === "all") result.view = "all";
    return result;
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ProductsPage,
});

function ProductsPage() {
  const search = Route.useSearch();
  const collection = search.collection ?? "";
  const missingMapping = search.missingMapping ?? "";
  const segment = !search.missingMapping ? search.segment : undefined;
  const segmentInfo = segment ? SHOPPING_SEGMENTS[segment] : undefined;
  const sort = search.sort ?? "Featured";
  const navigate = useNavigate({ from: "/products/" });
  const query = search.q ?? "";

  const setCollection = (next: string | null) =>
    navigate({
      search: (prev: ProductsSearch) => {
        // Changing category/subcategory always clears active filters: filter
        // kinds and bucket values are category-specific (e.g. Corporate's
        // price buckets don't mean anything in Fragrance), so a stale
        // selection carried across categories would silently filter out
        // every product instead of being ignored.
        const { collection: _omit, missingMapping: _m, f: _f, segment: seg, view: _v, ...rest } = prev;
        if (!next) return seg ? { ...rest, segment: seg } : rest;
        return seg && collectionInSegment(next, seg) ? { ...rest, segment: seg, collection: next } : { ...rest, collection: next };
      },
    });

  // A main category's "All" tab: the same reset as setCollection, plus
  // view=all so the first-subcategory auto-select below leaves it alone.
  const showWholeCategory = (categoryHandle: string) =>
    navigate({
      search: (prev: ProductsSearch) => {
        const { collection: _omit, missingMapping: _m, f: _f, segment: seg, view: _v, ...rest } = prev;
        const base = seg && collectionInSegment(categoryHandle, seg) ? { ...rest, segment: seg } : rest;
        return { ...base, collection: categoryHandle, view: "all" as const };
      },
    });

  const setSort = (next: ProductSort) =>
    navigate({ search: (prev: ProductsSearch) => ({ ...prev, sort: next }), replace: true });

  const setQuery = (next: string) =>
    navigate({
      search: (prev: ProductsSearch) => {
        const { q: _omit, ...rest } = prev;
        return next ? { ...rest, q: next } : rest;
      },
      replace: true,
    });

  const activeFilters = search.f ?? {};
  const hasActiveFilters = Object.keys(activeFilters).length > 0;

  const clearAllFilters = () =>
    navigate({
      search: (prev: ProductsSearch) => {
        const { f: _omit, ...rest } = prev;
        return rest;
      },
      replace: true,
    });

  const toggleFilter = (groupId: string, value: string) => {
    navigate({
      search: (prev: ProductsSearch) => {
        const nextFilters = { ...(prev.f || {}) };
        if (!nextFilters[groupId]) {
          nextFilters[groupId] = [value];
        } else if (nextFilters[groupId].includes(value)) {
          nextFilters[groupId] = nextFilters[groupId].filter((v) => v !== value);
          if (nextFilters[groupId].length === 0) delete nextFilters[groupId];
        } else {
          nextFilters[groupId] = [...nextFilters[groupId], value];
        }
        
        if (Object.keys(nextFilters).length === 0) {
          const { f: _omit, ...rest } = prev;
          return rest;
        }
        return { ...prev, f: nextFilters };
      },
      replace: true,
    });
  };

  const taxonomyMatch = collection ? getCategoryByHandle(collection) : null;
  const isAllProducts = !collection && !missingMapping && !segment;

  // The MainCategory a subcategory page belongs to (e.g. "Luxury Pens" ->
  // "Corporate Gifting"), or the category itself on a top-level page. This
  // is the single reusable resolution used for BOTH the page heading and
  // the subcategory navigation below, so a subcategory page (e.g. Printer)
  // and its parent's own page (Computer Peripherals) render the identical
  // nav from the identical source -- no per-category branching anywhere.
  // Filter kinds are also always resolved against this, never the
  // subcategory title, so e.g. the "Printer" subcategory correctly gets
  // Computer Peripherals' filters instead of silently showing none.
  const mainCategoryTitle = taxonomyMatch
    ? ((taxonomyMatch.parentTitle ?? taxonomyMatch.node.title) as MainCategory)
    : undefined;

  // Subcategory nav now stays visible on subcategory pages too (previously
  // it only rendered on "All Products" or a top-level category page, so
  // entering a subcategory like Printer hid it entirely). Whenever a
  // MainCategory is resolved -- whether the current page IS that category
  // or is one of its subcategories -- its full subcategory list is shown.
  const showSubcategoriesNav = isAllProducts || !!segment || !!mainCategoryTitle;
  // Only meaningful once the user has actually drilled into a specific
  // subcategory; on the parent category's own page this is undefined, so
  // no subcategory icon is incorrectly highlighted there.
  const activeSubcategoryHandle = taxonomyMatch?.parentTitle ? collection : undefined;

  const { products: catalogue, pricesReady, status: catalogueStatus, retry: retryCatalogue } = useShopifyCatalogue(products);
  const { collections, isLoading: collectionsLoading } = useShopifyCollections();

  // Opening a MAIN category lands on its first available subcategory: the
  // first one, in taxonomy.ts order, that exists in Shopify and actually has
  // products (e.g. Corporate Gifting -> Gift Sets; Electronics, empty, is
  // skipped). Decided only after both the collections list and the catalogue
  // have loaded, so it never picks a subcategory blind. A category with no
  // such subcategory stays on its own category-level products. The URL is
  // replaced (not pushed), so refresh keeps the selection and Back doesn't
  // bounce through the bare category.
  const isTopLevelCategory = !!taxonomyMatch && !taxonomyMatch.parentTitle && !!mainCategoryTitle;
  const showingWholeCategory = isTopLevelCategory && search.view === "all";
  const firstSubcategory = useMemo((): { status: "none" | "pending" } | { status: "redirect"; handle: string } => {
    // An explicit "All" tab click (view=all) keeps the whole category.
    if (!isTopLevelCategory || !mainCategoryTitle || showingWholeCategory) return { status: "none" };
    if (collectionsLoading || catalogueStatus === "loading" || catalogueStatus === "idle") return { status: "pending" };
    if (catalogueStatus !== "success") return { status: "none" };
    const first = Object.values(TAXONOMY[mainCategoryTitle].subcategories).find(
      (sub) =>
        !!sub.handle &&
        isLiveCollection(collections, sub.handle, false) &&
        catalogue.some((p) => p.collectionHandles?.includes(sub.handle!)),
    );
    return first?.handle ? { status: "redirect", handle: first.handle } : { status: "none" };
  }, [isTopLevelCategory, showingWholeCategory, mainCategoryTitle, collectionsLoading, catalogueStatus, collections, catalogue]);

  useEffect(() => {
    if (firstSubcategory.status !== "redirect") return;
    const handle = firstSubcategory.handle;
    navigate({
      search: (prev: ProductsSearch) => {
        // Same reset as setCollection: category-specific filters don't carry over.
        const { f: _f, ...rest } = prev;
        return { ...rest, collection: handle };
      },
      replace: true,
    });
  }, [firstSubcategory, navigate]);

  // While that decision/redirect is in flight, show the loading state rather
  // than briefly painting the whole category's products.
  const awaitingSubcategory = firstSubcategory.status !== "none";

  /** Returns the Shopify-hosted image URL for a collection, or null if not yet loaded / unavailable. */
  const getCollectionImage = (handle: string): string | null => {
    // Officeneed Exclusive always renders the owner-supplied brand mark
    // (180x180.svg, CDN-hosted) instead of the Shopify-hosted collection SVG.
    if (handle === TAXONOMY["Officeneed Exclusive"].handle) return exclusiveLogoUrl;
    const shopifyCol = collections.find(c => c.handle === handle);
    // Shopify's original upload (up to ~340 KB) is far larger than the 56-64px
    // tile it fills; a 160px render covers 3x-density screens at a fraction
    // of the bytes (shopifyImageUrl leaves non-Shopify URLs untouched).
    return shopifyCol?.image?.url ? shopifyImageUrl(shopifyCol.image.url, STRIP_IMAGE_WIDTH) : null;
  };


  // Products in scope for the current category/subcategory only (no search
  // query, no active filters applied yet). This is what filter options are
  // derived from, so a subcategory only ever offers values its own products
  // actually support (e.g. "Under ₹100" won't appear if nothing here is).
  // Every collection handle a main category's page spans (its own + each
  // subcategory's); null on subcategory and non-taxonomy pages.
  const wholeCategoryHandles = useMemo(() => {
    if (!isTopLevelCategory || !mainCategoryTitle) return null;
    const handles = new Set<string>();
    const main = TAXONOMY[mainCategoryTitle];
    if (main.handle) handles.add(main.handle);
    for (const sub of Object.values(main.subcategories)) if (sub.handle) handles.add(sub.handle);
    return handles;
  }, [isTopLevelCategory, mainCategoryTitle]);

  const categoryScoped = useMemo(() => {
    if (missingMapping) return [];
    return catalogue.filter((p) => {
      if (isAllProducts) return true;
      if (segment && !collection) return productInSegment(p, segment);
      const isShopifyProduct = Array.isArray(p.collectionHandles) && p.collectionHandles.length >= 0;
      if (isShopifyProduct) {
        // Shopify products: use ONLY the collection handles Shopify assigned.
        // Never guess from title/tags/category fields — those come from classify()
        // which is keyword-based and causes cross-category contamination.
        if (!collection) return false;
        // A main category covers its own collection AND every subcategory
        // collection: a product tagged only "cables-and-adapters" in Shopify
        // still belongs to Computer Peripherals' "All" view.
        if (wholeCategoryHandles) return p.collectionHandles!.some((h) => wholeCategoryHandles.has(h));
        return p.collectionHandles!.includes(collection);
      }
      // Static/legacy products (no Shopify data): fall back to local taxonomy.
      if (!taxonomyMatch) return false;
      if (taxonomyMatch.parentTitle) return !!p.subcategories?.includes(taxonomyMatch.node.title);
      return p.category === taxonomyMatch.node.title;
    });
  }, [catalogue, collection, isAllProducts, missingMapping, segment, taxonomyMatch, wholeCategoryHandles]);

  const lastTrackedListKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const listKey = `${collection ?? "all"}::${categoryScoped.length}`;
    if (categoryScoped.length > 0 && lastTrackedListKeyRef.current !== listKey) {
      lastTrackedListKeyRef.current = listKey;
      trackGoogleViewItemList({
        listName: mainCategoryTitle || collection || segmentInfo?.title || "Products Catalogue",
        items: categoryScoped.slice(0, 24).map((p, idx) => ({
          id: p.sku || p.slug,
          name: p.name,
          price: parseFloat(p.price?.replace(/[^0-9.]/g, "") || "0") || 0,
          currency: "INR",
          category: p.category,
          index: idx + 1,
        })),
      });
    }
  }, [categoryScoped, mainCategoryTitle, collection, segmentInfo]);

  // True only once the catalogue has actually finished loading (see
  // useShopifyCatalogue -- it returns the STATIC fallback, which is an
  // empty array in this app, for as long as the Shopify query hasn't
  // resolved yet, so catalogue.length === 0 is a reliable "still loading"
  // signal here) AND this specific category/subcategory genuinely has no
  // products of its own -- never hardcoded, always the real, live
  // categoryScoped count for whichever collection handle is selected.
  const categoryHasNoProducts = !missingMapping && catalogue.length > 0 && categoryScoped.length === 0;
  // A search query gets its own existing "No products found for ..."
  // feedback instead -- more relevant to what the shopper just typed than
  // the generic promotional banner.
  const showComingSoonBanner = categoryHasNoProducts && !query.trim();

  const filterGroups = useMemo(
    () => buildFilterGroups(mainCategoryTitle, categoryScoped),
    [mainCategoryTitle, categoryScoped],
  );

  // Price buckets are derived from the real price spread of categoryScoped
  // (see computePriceBuckets), so filtering by "price" must test against
  // these same bucket definitions rather than a precomputed attribute.
  const priceBuckets = useMemo(() => computePriceBuckets(categoryScoped), [categoryScoped]);

  // Defense-in-depth against stale filters surviving a category change via
  // back/forward navigation, a refresh, or a shared link: only a value that
  // actually appears as a real option for the current category/subcategory
  // is honored. Anything else is silently dropped rather than being applied
  // and incorrectly filtering out every product (e.g. a leftover Fragrance
  // "Scent Family" pick that would otherwise never match a Corporate item).
  const validActiveFilters = useMemo(() => {
    // Old/shared links may carry differently-cased values ("Mouse"); map them
    // onto the canonical option value.
    const validValuesByKind = new Map(
      filterGroups.map((g) => [g.id, new Map(g.options.map((o) => [normalizeFilterValue(o.value), o.value]))]),
    );
    const result: Record<string, string[]> = {};
    for (const [kind, values] of Object.entries(activeFilters)) {
      const validSet = validValuesByKind.get(kind);
      if (!validSet) continue;
      const kept = [...new Set(values.map((v) => validSet.get(normalizeFilterValue(v))).filter((v): v is string => !!v))];
      if (kept.length) result[kind] = kept;
    }
    return result;
  }, [activeFilters, filterGroups]);

  // Relevance-ranked when there's a query (see src/lib/search.ts); untouched
  // order otherwise. sortProducts' "Featured" branch is a stable sort with no
  // real featuredRank on most products, so it preserves this relevance order
  // by default -- picking an explicit sort (e.g. Price) still overrides it,
  // same as any other e-commerce search-within-sort UX.
  const searched = useMemo(
    () => (query.trim() ? searchProducts(categoryScoped, query) : categoryScoped),
    [categoryScoped, query],
  );

  // Scoped to categoryScoped (the current category/subcategory), not the
  // whole catalogue -- a suggestion should never point outside where the
  // user is currently browsing.
  const searchSuggestion = useMemo(
    () => (query.trim() ? getSearchSuggestion(categoryScoped, query) : null),
    [categoryScoped, query],
  );

  const visible = useMemo(() => {
    const filtered = searched.filter((p) => {
      return productMatchesFilters(p, validActiveFilters, priceBuckets);
    });
    return sortProducts(filtered, sort);
  }, [searched, sort, validActiveFilters, priceBuckets]);

  // On mobile the subcategory nav scrolls horizontally; when a subcategory
  // page loads (including via browser Back/Forward), bring its active icon
  // into view instead of leaving the user to discover it's off-screen.
  const activeSubcategoryRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (activeSubcategoryHandle) {
      activeSubcategoryRef.current?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [activeSubcategoryHandle]);
  const stripConfig = mainCategoryTitle ? stripConfigs[mainCategoryTitle] : undefined;

  // Which filter sections are expanded. Kept here (not inside FilterList) so
  // ticking a checkbox -- which re-renders the page -- never collapses them.
  // All sections start collapsed.
  const [openFilterSections, setOpenFilterSections] = useState<string[]>([]);
  const totalSelectedFilters = Object.values(validActiveFilters).reduce((n, v) => n + v.length, 0);

  // Live option counts (Brand): products in the current view (category +
  // search) that match every other active filter, per option.
  const optionCounts = useMemo(() => {
    const out: Record<string, Map<string, number>> = {};
    for (const kind of COUNTED_FILTER_KINDS) {
      if (filterGroups.some((g) => g.id === kind)) out[kind] = facetCounts(searched, validActiveFilters, priceBuckets, kind);
    }
    return out;
  }, [filterGroups, searched, validActiveFilters, priceBuckets]);

  const FilterList = () => {
    if (filterGroups.length === 0) return null;
    return (
      <Accordion type="multiple" value={openFilterSections} onValueChange={setOpenFilterSections} className="border-t border-border">
        {filterGroups.map((group) => {
          const selectedCount = (validActiveFilters[group.id] ?? []).length;
          return (
            <AccordionItem key={group.id} value={group.id} className="border-border">
              <AccordionTrigger className="min-h-12 py-3 text-sm font-medium text-foreground tracking-tight hover:no-underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span>
                  {group.label}
                  {selectedCount > 0 && <span className="ml-1 text-muted-foreground">({selectedCount})</span>}
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-4">
                <div className="space-y-3">
                  {group.options.map((option) => {
                    const checked = validActiveFilters[group.id]?.includes(option.value) ?? false;
                    // Counted kinds: a brand absent from the tally has 0 matches.
                    const tally = optionCounts[group.id];
                    const count = tally ? (tally.get(normalizeFilterValue(option.value)) ?? 0) : undefined;
                    // A counted option with no matches under the other filters
                    // can't be newly picked (it would empty the grid), but a
                    // selected one stays clickable so it can be unticked.
                    const unavailable = count === 0 && !checked;
                    return (
                      <label
                        key={option.value}
                        className={cn("flex items-center gap-3 group/label", unavailable ? "cursor-not-allowed opacity-50" : "cursor-pointer")}
                      >
                        <Checkbox
                          checked={checked}
                          disabled={unavailable}
                          onCheckedChange={() => toggleFilter(group.id, option.value)}
                          className="border-muted-foreground/30 data-[state=checked]:border-primary transition-colors"
                        />
                        <span className="text-sm text-muted-foreground group-hover/label:text-foreground transition-colors select-none">
                          {option.label}
                          {count !== undefined ? <span className="ml-1 tabular-nums text-muted-foreground/70">({count})</span> : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    );
  };

  // Subcategory tiles of the resolved main category (shared by the category
  // page's own row and the second row on Business Products).
  // Every tile is the same 56px #F6F6F6 box, so busy multi-item photos and
  // bold single-item photos carry equal weight; labels stay on one line.
  const renderSubcategoryTile = ({
    key,
    label,
    isActive,
    icon,
    onSelect,
  }: {
    key: string;
    label: string;
    isActive: boolean;
    icon: ReactNode;
    onSelect: () => void;
  }) => (
    <li
      key={key}
      ref={isActive ? activeSubcategoryRef : undefined}
      className="snap-center flex-[0_0_auto] min-w-[72px]"
    >
      <button
        type="button"
        onClick={onSelect}
        aria-current={isActive ? "page" : undefined}
        className="group flex w-full flex-col items-center gap-2 focus:outline-none"
      >
        <div
          className={cn(
            "size-14 shrink-0 flex items-center justify-center rounded-[12px] bg-[#F6F6F6] p-2 border-[1.5px] transition-transform duration-300 group-hover:-translate-y-1",
            isActive ? "border-[#111111]" : "border-transparent",
          )}
        >
          {icon}
        </div>
        <span
          className={cn(
            "whitespace-nowrap text-center text-[13px] leading-tight",
            isActive ? "font-semibold text-[#111111]" : "font-medium text-foreground/80 group-hover:text-foreground",
          )}
        >
          {collectionsLoading ? (
            <span className="inline-block h-[1em] w-12 animate-pulse rounded bg-muted align-middle" aria-hidden />
          ) : (
            label
          )}
        </span>
        <span
          aria-hidden
          className={cn("h-0.5 w-6 rounded-full transition-colors", isActive ? "bg-primary" : "bg-transparent")}
        />
      </button>
    </li>
  );

  // First photo of the first product in a collection (Officeneed Exclusive's
  // tiles show real products rather than its store-logo collection images).
  const firstProductImage = (handle: string): string | null =>
    shopifyImageUrl(catalogue.find((p) => p.collectionHandles?.includes(handle) && p.images?.[0])?.images[0], STRIP_IMAGE_WIDTH) || null;

  const subcategoryItems = mainCategoryTitle && stripConfig
    ? (() => {
      const subs = TAXONOMY[mainCategoryTitle].subcategories as Record<string, { title: string; id: string | null; handle: string | null }>;
      const order = stripConfig.order ?? [];
      const keys = [...order.filter((k) => k in subs), ...Object.keys(subs).filter((k) => !order.includes(k))];
      const tiles = keys.map((key) => {
        const sub = subs[key];
        if (!sub?.handle) return null;
        if (!isLiveCollection(collections, sub.handle, collectionsLoading)) return null;
        const label = stripConfig.labels?.[key] || resolveLiveTitle(collections, sub);
        const image = stripConfig.productThumbnails
          ? firstProductImage(sub.handle) ?? getCollectionImage(sub.handle)
          : getCollectionImage(sub.handle);
        return renderSubcategoryTile({
          key: sub.handle,
          onSelect: () => setCollection(sub.handle),
          label,
          isActive: sub.handle === activeSubcategoryHandle,
          icon: collectionsLoading ? (
            <div className="w-full h-full rounded-lg bg-muted animate-pulse" aria-hidden />
          ) : image ? (
            <img src={image} alt={label} onError={hideBrokenImage} className="w-full h-full object-contain mix-blend-multiply dark:mix-blend-normal" />
          ) : null,
        });
      });
      const parentHandle = TAXONOMY[mainCategoryTitle].handle;
      if (!parentHandle) return tiles;
      // Active whenever the whole category is what's shown: an explicit All
      // click, or a category with no subcategory to auto-select.
      const allActive = collection === parentHandle && !awaitingSubcategory;
      return [
        renderSubcategoryTile({
          key: "all",
          onSelect: () => showWholeCategory(parentHandle),
          label: "All",
          isActive: allActive,
          icon: (
            <LayoutGrid
              className={cn("size-[22px]", allActive ? "text-[#111111]" : "text-[#333333]")}
              strokeWidth={1.75}
              aria-hidden
            />
          ),
        }),
        ...tiles,
      ];
    })()
    : null;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="w-full overflow-clip">
        {/* White navigation area: main category heading + subcategory icon
            row. Stays on the page's default white background -- the visual
            handoff to the catalogue's #F5F5F7 body happens right at the
            subcategory nav's own divider below, not before it. */}
        <div className="mx-auto w-full max-w-[1600px] px-5 pt-10 sm:px-8 sm:pt-12 lg:px-12 lg:pt-16">
          <header className="max-w-2xl mb-10">
            {/* Responsive mobile scale (≤375px: 28px, 376-430px: 32px,
                431-767px: 34px), existing desktop size (48px) unchanged
                from 768px up -- font family/weight/letter-spacing/
                line-height/color all untouched, only the size steps. */}
            <h1 className="text-[28px] min-[376px]:text-[32px] min-[431px]:text-[34px] md:text-5xl font-display font-medium leading-tight tracking-tight text-foreground">
              {isAllProducts ? (
                "All Products"
              ) : segmentInfo ? (
                segmentInfo.title
              ) : missingMapping ? (
                missingMapping
              ) : collectionsLoading ? (
                // Neither mainCategoryTitle nor taxonomyMatch's title is
                // ever painted here first: both ultimately resolve through
                // resolveLiveTitle, which falls back to taxonomy.ts's
                // stable string until `collections` has loaded -- i.e. on
                // every hard refresh, the canonical (live Shopify) title
                // isn't knowable yet. Rendering that stable fallback here
                // is exactly the flash this guards against: a skeleton
                // until the real title is known, never a stale title.
                <span className="inline-block h-[1em] w-64 max-w-full animate-pulse rounded bg-muted align-middle" aria-hidden />
              ) : mainCategoryTitle ? (
                resolveLiveTitle(collections, TAXONOMY[mainCategoryTitle])
              ) : taxonomyMatch ? (
                resolveLiveTitle(collections, taxonomyMatch.node)
              ) : (
                // A Shopify collection outside taxonomy.ts (e.g. a curated
                // "executive-cxo-gifting" collection): its own live title.
                collections.find((c) => c.handle === collection)?.title ?? null
              )}
            </h1>
            {(isAllProducts || segmentInfo) && (
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-muted-foreground">
                {segmentInfo ? segmentInfo.description : DESCRIPTION}
              </p>
            )}
          </header>

          {showSubcategoriesNav && (
            <nav aria-label="Lineup" className="mt-4 sm:mt-6 border-b border-border pb-4 sm:pb-8">
              {/*
                overflow-x-auto below is required for the horizontal scroll
                on mobile, but per the CSS overflow spec a non-"visible"
                overflow-x forces overflow-y to become "auto" too -- there is
                no way to scroll one axis while leaving the other truly
                unclipped. That turned this <ul> into a vertical clipping
                box: it already had pb-4 for bottom breathing room but no
                top padding, so the active item's ring (ring-2
                ring-offset-2, ~4px outward) had nowhere to render above the
                icon and got clipped at the top edge. pt-4 mirrors the
                existing pb-4 so the ring clears on every side; the nav's
                top margin above is reduced by the same amount (mt-8 ->
                mt-4, sm:mt-10 -> sm:mt-6) so the icon row's on-screen
                position is unchanged -- only the invisible padding buffer
                around it grew.

                The px / negative-mx pair below breaks the <ul> out to full
                viewport width and re-applies the SAME padding the parent
                container already
                has (px-5/sm:px-8/lg:px-12) directly on the scrolling element
                itself. Without this, that padding only ever affected the
                <ul>'s resting position -- the horizontally-scrolled CONTENT
                had no trailing gutter of its own, so the last item landed
                flush against the viewport margin with zero breathing room
                once scrolled into view (looking cut off). Since -mx+px
                cancel out, the resting position is pixel-identical to
                before at every breakpoint; this only matters once the row
                actually needs to scroll, which desktop's max-w-[1600px]
                layout never does for a normal-length subcategory list.
              */}
              <ul
                className={cn(
                  "flex items-start justify-start overflow-x-auto pt-4 pb-4 px-5 -mx-5 sm:px-8 sm:-mx-8 lg:px-12 lg:-mx-12 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [-webkit-overflow-scrolling:touch] snap-x",
                  // Subcategory strip: 16px-gap scroll row below 1024px; from
                  // 1024px dense strips spread edge to edge, sparse ones left-align.
                  stripConfig && !isAllProducts && !segmentInfo ? stripRowClass[stripConfig.density] : "gap-6 sm:gap-10",
                )}
              >
                {isAllProducts || segmentInfo ? (
                  (segmentInfo ? segmentInfo.categories : MAIN_CATEGORIES).map((c) => {
                    const node = TAXONOMY[c as MainCategory];
                    if (!node.handle) return null;
                    if (!isLiveCollection(collections, node.handle, collectionsLoading)) return null;
                    const liveTitle = resolveLiveTitle(collections, node);
                    // Business Products marks the selected category the same way subcategories are marked.
                    const isActiveMain = !!segmentInfo && mainCategoryTitle === c;
                    return (
                      <li key={c} className="snap-center shrink-0">
                        <button
                          type="button"
                          onClick={() => setCollection(node.handle)}
                          aria-current={isActiveMain ? "true" : undefined}
                          className="group flex flex-col items-center gap-3 w-20 sm:w-24 focus:outline-none"
                        >
                          <div
                            className={cn(
                              "size-14 sm:size-16 flex items-center justify-center rounded-xl transition-transform duration-300 group-hover:-translate-y-1",
                              isActiveMain && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                            )}
                          >
                            {collectionsLoading ? (
                              <div className="w-full h-full rounded-xl bg-muted animate-pulse" aria-hidden />
                            ) : getCollectionImage(node.handle || "") ? (
                              <img
                                src={getCollectionImage(node.handle || "")!}
                                onError={hideBrokenImage}
                                alt={liveTitle}
                                className={cn(
                                  "w-full h-full object-contain mix-blend-multiply dark:mix-blend-normal",
                                  // Officeneed Exclusive's brand mark ships with
                                  // its own internal margin (the mark spans 84%
                                  // of its SVG canvas). The icon box previously
                                  // used 12% padding against an edge-to-edge
                                  // file, so 12% -> 4.8% keeps the mark at the
                                  // same visual size here. Small percentage
                                  // padding, this icon only -- all other
                                  // category icons unchanged.
                                  node.handle === TAXONOMY["Officeneed Exclusive"].handle && "p-[4.8%]",
                                )}
                              />
                            ) : (
                              <div className="w-full h-full rounded-xl bg-muted/50" aria-hidden />
                            )}
                          </div>
                          <span
                            className={cn(
                              "text-[11px] sm:text-xs text-center leading-tight",
                              isActiveMain ? "font-semibold text-foreground" : "font-medium text-foreground/80 group-hover:text-foreground",
                            )}
                          >
                            {collectionsLoading ? (
                              <span className="inline-block h-[1em] w-12 animate-pulse rounded bg-muted align-middle" aria-hidden />
                            ) : (
                              liveTitle
                            )}
                          </span>
                          {segmentInfo ? (
                            <span aria-hidden className={cn("h-0.5 w-6 rounded-full transition-colors", isActiveMain ? "bg-primary" : "bg-transparent")} />
                          ) : null}
                        </button>
                      </li>
                    )
                  })
                ) : (
                  subcategoryItems
                )}
                {/* Trailing spacer, not more container padding: Chromium and
                    WebKit both drop an overflow container's OWN padding at
                    the scrolled-to-end edge (Firefox honors it, which is why
                    the px-5/-mx-5 pair above alone wasn't reliably enough on
                    the mobile browsers that matter here) -- padding on the
                    scroll box itself isn't part of its scrollable content.
                    A real empty flex child IS part of that content, so the
                    browser scrolls to reveal it every time, guaranteeing the
                    last real item (e.g. "Printer") always has genuine
                    breathing room past its right edge. Zero height (no
                    inner content), so the row's own height is unaffected. */}
                <li aria-hidden className={cn("w-px shrink-0 sm:w-2", stripConfig?.density === "dense" && !isAllProducts && !segmentInfo && "lg:hidden")} />
              </ul>
              {/* Business Products with a category picked: that category's
                  subcategories as a second row, same tiles and active style. */}
              {segmentInfo && subcategoryItems ? (
                <ul
                  aria-label="Subcategories"
                  className={cn(
                    "mt-2 flex items-start justify-start overflow-x-auto border-t border-border pt-5 pb-2 px-5 -mx-5 sm:px-8 sm:-mx-8 lg:px-12 lg:-mx-12 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [-webkit-overflow-scrolling:touch] snap-x",
                    stripConfig ? stripRowClass[stripConfig.density] : "gap-6 sm:gap-10",
                  )}
                >
                  {subcategoryItems}
                  <li aria-hidden className={cn("w-px shrink-0 sm:w-2", stripConfig?.density === "dense" && "lg:hidden")} />
                </ul>
              ) : null}
            </nav>
          )}
        </div>

        {/* Catalogue body: search/sort, filters and the product grid all
            live on #F5F5F7, full-bleed edge to edge, with the product cards
            themselves floating on top in white -- see ProductCard.tsx. */}
        <div className="bg-[#F5F5F7]">
        <div className="mx-auto w-full max-w-[1600px] px-5 py-10 sm:px-8 sm:py-12 lg:px-12 lg:py-16">

          {showComingSoonBanner ? (
            // Zero products, no active search: the banner is the sole
            // content here -- search, product count, sort/filter controls,
            // and the default empty-state text are all skipped entirely
            // (not just visually hidden) so nothing misleading renders
            // underneath a category that genuinely has no products yet.
            <ComingSoonBanner />
          ) : (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products" className="pl-9 bg-white" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <p className="text-xs text-muted-foreground" aria-live="polite">
                    {/* The count is only meaningful once the catalogue has loaded -- never a false "0 products". */}
                    {catalogueStatus === "success" && !awaitingSubcategory ? (
                      <>{visible.length} {visible.length === 1 ? "product" : "products"}</>
                    ) : (
                      <span className="inline-block h-[1em] w-16 animate-pulse rounded bg-muted align-middle" aria-hidden />
                    )}
                  </p>
                  <div className="flex items-center gap-2">
                    {filterGroups.length > 0 && (
                      <Sheet>
                        <SheetTrigger asChild>
                          <Button
                            type="button"
                            variant="outline"
                            // Named for screen readers: on phones the "Filter" text is hidden (icon only).
                            aria-label={totalSelectedFilters > 0 ? `Filter (${totalSelectedFilters} selected)` : "Filter"}
                            className="h-9 gap-2 bg-white text-sm font-medium"
                          >
                            <SlidersHorizontal className="size-4" aria-hidden />
                            <span className="hidden sm:inline">Filter</span>
                            {totalSelectedFilters > 0 && (
                              <span className="text-xs text-muted-foreground">({totalSelectedFilters})</span>
                            )}
                          </Button>
                        </SheetTrigger>
                        <SheetContent side="right" className="w-full sm:max-w-sm overflow-y-auto pb-28">
                          <SheetHeader className="flex-row items-center justify-between space-y-0">
                            <SheetTitle>Filter</SheetTitle>
                          </SheetHeader>
                          <div className="mt-6">
                            {hasActiveFilters && (
                              <button
                                type="button"
                                onClick={clearAllFilters}
                                className="mb-6 text-sm font-medium text-primary hover:underline"
                              >
                                Clear all
                              </button>
                            )}
                            <FilterList />
                          </div>
                        </SheetContent>
                      </Sheet>
                    )}
                    <Select value={sort} onValueChange={(value) => setSort(value as ProductSort)}>
                      <SelectTrigger className="h-9 w-[140px] sm:w-[200px] text-sm bg-white">
                        <SelectValue placeholder="Sort by" />
                      </SelectTrigger>
                      <SelectContent>
                        {productSortOptions.map((o) => (
                          <SelectItem key={o} value={o}>{o}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* No permanent sidebar -- filters live in the Filter sheet above.
                  The grid now uses the full catalogue width (see the desktop
                  4-column class below), the same breakpoints (md/lg) already
                  used elsewhere on this page rather than a new one-off value. */}
              <div className="mt-8 sm:mt-10">
                <div>
                  {missingMapping ? (
                    <div className="py-16 sm:py-20 text-center border rounded-2xl bg-secondary/20">
                      <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                        <PackageSearch className="size-6" aria-hidden />
                      </div>
                      <h3 className="text-xl sm:text-2xl font-display font-medium text-foreground mb-2">This collection is coming soon</h3>
                      <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto leading-relaxed">
                        We're curating something special for this category. In the meantime, explore our other collections or get in touch and we'll help you find what you need.
                      </p>
                      <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
                        <Button asChild>
                          <Link to="/products">Browse all products</Link>
                        </Button>
                        <Button asChild variant="outline">
                          <Link to="/contact-us">Talk to us</Link>
                        </Button>
                      </div>
                    </div>
                  ) : catalogueStatus === "loading" || catalogueStatus === "idle" || awaitingSubcategory ? (
                    // Same grid as the real results, so nothing shifts when products arrive.
                    <ProductGridSkeleton />
                  ) : catalogueStatus === "error" ? (
                    // A failed load is never shown as "no products".
                    <LoadError message="We couldn't load products right now." onRetry={retryCatalogue} className="py-10" />
                  ) : visible.length === 0 && query ? (
                    <div>
                      <p className="text-sm text-muted-foreground">
                        No products found for "{query}".
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                        {searchSuggestion && (
                          <button
                            type="button"
                            onClick={() => setQuery(searchSuggestion)}
                            className="text-sm font-medium text-primary hover:underline"
                          >
                            Did you mean "{searchSuggestion}"?
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setQuery("")}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          Clear search
                        </button>
                      </div>
                    </div>
                  ) : visible.length === 0 && Object.keys(validActiveFilters).length > 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No products match your search or filters. Try adjusting them.
                    </p>
                  ) : visible.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      There are currently no products available in this category.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
                      {visible.map((p) => (
                        <ProductCard key={p.slug} product={p} pricePending={!pricesReady} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

        </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}


