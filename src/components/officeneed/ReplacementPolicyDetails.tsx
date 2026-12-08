import { Link } from "@tanstack/react-router";
import {
  BRAND_WARRANTY_POLICY,
  BRANDED_PRODUCTS_POLICY,
  FRAGRANCE_POLICY,
  REPLACEMENT_POLICY,
  REPLACEMENT_POLICY_PATH,
} from "@/config/replacement-policy";
import { replacementRuleFor } from "@/lib/replacement-eligibility";

/**
 * Body of the product page's REPLACEMENT POLICY accordion, chosen by the
 * product's category (lib/replacement-eligibility.ts; wording in
 * config/replacement-policy.ts). Each category states only its own rule, so
 * a page never shows contradictory policies:
 *  - standard products: the 24-hour guarantee, plus the branding exception on
 *    products offered with custom branding;
 *  - electronics / computer peripherals: the brand's policy applies;
 *  - fragrances: not eligible -- the 24-hour guarantee is never shown.
 * Typography matches the accordion's other sections (13px, muted, relaxed).
 */
export function ReplacementPolicyDetails({ collectionHandles }: { collectionHandles: readonly string[] | undefined }) {
  const rule = replacementRuleFor(collectionHandles);
  const paragraphs =
    rule.kind === "fragrance"
      ? [FRAGRANCE_POLICY.text]
      : rule.kind === "brand-warranty"
        ? [BRAND_WARRANTY_POLICY.text]
        : rule.brandable
          ? [REPLACEMENT_POLICY.summary, BRANDED_PRODUCTS_POLICY.text]
          : [REPLACEMENT_POLICY.summary];
  return (
    <div className="space-y-3 text-[13px] leading-relaxed text-muted-foreground" data-replacement-policy={rule.kind}>
      {paragraphs.map((text) => (
        <p key={text}>{text}</p>
      ))}
      <Link
        to={REPLACEMENT_POLICY_PATH}
        className="inline-block font-medium text-foreground underline underline-offset-4 hover:text-foreground/70"
      >
        View replacement policy
      </Link>
    </div>
  );
}
