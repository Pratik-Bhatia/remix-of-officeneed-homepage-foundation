import { Plus, Minus } from "lucide-react";
import type { Product } from "@/lib/products";
import { resolveFragranceInformation } from "@/lib/fragrance-information";
import { safeHtml } from "@/lib/safe-html";

export function ProductInformation({
  product: sourceProduct,
  replacementPolicy,
}: {
  product: Product;
  /** Content of the REPLACEMENT POLICY section (built by the product page for
   *  this product's category); placed right after PRODUCT DETAILS. */
  replacementPolicy?: React.ReactNode;
}) {
  const isFragrance = sourceProduct.category === "Fragrance Gifting";
  // Derive on every current-product render, including static-product fallback;
  // no local parsed state can leak across navigation or source updates.
  const product = isFragrance
    ? { ...sourceProduct, ...resolveFragranceInformation(sourceProduct) }
    : sourceProduct;
  const sections: { title: string; content: React.ReactNode }[] = [];

  // 1. DESCRIPTION
  if (isFragrance || product.descriptionHtml || product.description) {
    sections.push({
      title: "DESCRIPTION",
      content: (
        // [&_strong]/[&_b]: @tailwindcss/typography isn't installed in this
        // project (`prose` here is a no-op class, kept as-is rather than
        // touched by this fix), so any <strong>/<b> in the raw Shopify
        // description HTML rendered nothing but the browser's own bold
        // user-agent style -- nothing in this app ever overrode it. Reset
        // just those two tags to the paragraph's own normal weight, without
        // touching the actual HTML content or any other element.
        <div
          className="prose prose-sm max-w-none text-muted-foreground [&_strong]:font-normal [&_b]:font-normal"
          dangerouslySetInnerHTML={{ __html: safeHtml(isFragrance
            ? product.descriptionHtml || "<p>Description is not available for this fragrance.</p>"
            : product.descriptionHtml || `<p>${product.description}</p>`) }}
        />
      ),
    });
  }

  // 2. PRODUCT DETAILS & SPECIFICATIONS
  if (isFragrance || (product.specifications && product.specifications.length > 0)) {
    sections.push({
      title: "PRODUCT DETAILS",
      content: (
        <div className="grid grid-cols-1 gap-y-3 text-[13px]">
          {!product.specifications?.length && <p className="text-muted-foreground">Product details are not available for this fragrance.</p>}
          {product.specifications?.map(spec => (
            <div key={spec.label} className="flex justify-between gap-4 border-b border-border/40 pb-2">
              <span className="text-foreground/80">{spec.label}</span>
              <span className="min-w-0 break-words font-medium text-foreground text-right">{spec.value}</span>
            </div>
          ))}
        </div>
      ),
    });
  }

  // 3. FRAGRANCE NOTES
  if (isFragrance || product.fragranceNotes) {
    sections.push({
      title: "FRAGRANCE NOTES",
      content: (
        <div className="grid grid-cols-1 gap-y-3 text-[13px]">
          {!product.fragranceNotes?.top && !product.fragranceNotes?.heart && !product.fragranceNotes?.base &&
            <p className="text-muted-foreground">Fragrance notes are not available for this fragrance.</p>}
          {product.fragranceNotes?.top && (
            <div className="flex justify-between gap-4 border-b border-border/40 pb-2">
              <span className="text-foreground/80">Top Notes</span>
              <span className="min-w-0 break-words font-medium text-foreground text-right">{product.fragranceNotes.top}</span>
            </div>
          )}
          {product.fragranceNotes?.heart && (
            <div className="flex justify-between gap-4 border-b border-border/40 pb-2">
              <span className="text-foreground/80">Heart Notes</span>
              <span className="min-w-0 break-words font-medium text-foreground text-right">{product.fragranceNotes.heart}</span>
            </div>
          )}
          {product.fragranceNotes?.base && (
            <div className="flex justify-between gap-4 border-b border-border/40 pb-2">
              <span className="text-foreground/80">Base Notes</span>
              <span className="min-w-0 break-words font-medium text-foreground text-right">{product.fragranceNotes.base}</span>
            </div>
          )}
        </div>
      ),
    });
  }

  // 4. KEY FEATURES
  if (product.features && product.features.length > 0) {
    sections.push({
      title: "KEY FEATURES",
      content: (
        <ul className="list-disc pl-5 space-y-2 text-[13px] text-muted-foreground leading-relaxed">
          {product.features.map(feature => (
            <li key={feature} dangerouslySetInnerHTML={{ __html: safeHtml(feature) }} />
          ))}
        </ul>
      ),
    });
  }

  // 5. MATERIALS & DIMENSIONS
  if (product.materials || product.dimensions) {
    sections.push({
      title: "MATERIALS & DIMENSIONS",
      content: (
        <div className="grid grid-cols-1 gap-y-3 text-[13px]">
          {product.materials && (
            <div className="flex justify-between border-b border-border/40 pb-2">
              <span className="text-foreground/80">Materials</span>
              <span className="font-medium text-foreground text-right">{product.materials.join(", ")}</span>
            </div>
          )}
          {product.dimensions && (
            <div className="flex justify-between border-b border-border/40 pb-2">
              <span className="text-foreground/80">Dimensions</span>
              <span className="font-medium text-foreground text-right">{product.dimensions}</span>
            </div>
          )}
        </div>
      ),
    });
  }

  // 6. WHAT'S INCLUDED
  if (product.whatsIncluded && product.whatsIncluded.length > 0) {
    sections.push({
      title: "WHAT'S INCLUDED",
      content: (
        <ul className="list-disc pl-5 space-y-2 text-[13px] text-muted-foreground leading-relaxed">
          {product.whatsIncluded.map(item => (
            <li key={item} dangerouslySetInnerHTML={{ __html: safeHtml(item) }} />
          ))}
        </ul>
      ),
    });
  }

  // 7. CUSTOM SECTIONS (from Metafields)
  if (product.customSections) {
    product.customSections.forEach(section => {
      sections.push({
        title: section.title.toUpperCase(),
        content: (
          <div 
            className="prose prose-sm max-w-none text-muted-foreground text-[13px] leading-relaxed" 
            dangerouslySetInnerHTML={{ __html: safeHtml(section.contentHtml) }} 
          />
        ),
      });
    });
  }

  // 8. REPLACEMENT POLICY -- directly below PRODUCT DETAILS (built-in or a
  // metafield section of that name), or last when there is none.
  if (replacementPolicy) {
    const after = sections.map((s) => s.title).lastIndexOf("PRODUCT DETAILS");
    const policy = { title: "REPLACEMENT POLICY", content: replacementPolicy };
    if (after === -1) sections.push(policy);
    else sections.splice(after + 1, 0, policy);
  }

  if (sections.length === 0) return null;

  return (
    // mt-8 (not mt-12): matches the same section-gap token the Trust
    // Badges block above already uses for its own top margin, so the gap
    // stays visually balanced now that nothing (the removed CTA link)
    // sits between the two sections filling it.
    <div className="mt-8 border-t border-border/60">
      {sections.map((section, idx) => (
        // No `open` prop: every accordion, including Description, starts
        // closed. Previously `open={idx === 0}` forced whichever section
        // happened to be first (always Description) open on every page load.
        <details key={section.title + idx} className="group border-b border-border/60 py-5">
          <summary className="flex cursor-pointer items-center justify-between text-[11px] font-medium tracking-[0.15em] uppercase text-foreground list-none outline-none focus-visible:ring-1">
            {section.title}
            <span className="text-muted-foreground group-open:hidden">
              <Plus className="size-4" />
            </span>
            <span className="text-muted-foreground hidden group-open:inline">
              <Minus className="size-4" />
            </span>
          </summary>
          <div className="mt-5">
            {section.content}
          </div>
        </details>
      ))}
    </div>
  );
}
