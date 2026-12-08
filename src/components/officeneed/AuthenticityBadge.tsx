import { ShieldCheck } from "lucide-react";
import { showAuthenticityBadge } from "@/lib/authenticity";
import { cn } from "@/lib/utils";

/**
 * Perfume authenticity assurance on the product page. Renders nothing unless
 * the product is a perfume AND its sourcing is verified (see authenticity.ts),
 * so it is safe to mount on every product page.
 */
export function AuthenticityBadge({
  collectionHandles,
  tags,
  className,
}: {
  collectionHandles?: readonly string[] | undefined;
  tags?: readonly string[] | undefined;
  className?: string;
}) {
  if (!showAuthenticityBadge({ collectionHandles, tags })) return null;
  return (
    <p
      data-authenticity-badge
      className={cn(
        "flex w-fit max-w-full items-start gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2 text-xs leading-snug text-foreground",
        className,
      )}
    >
      <ShieldCheck className="mt-px size-4 shrink-0 text-foreground/80" aria-hidden="true" />
      <span className="min-w-0">
        <span className="font-semibold">100% Genuine</span>
        <span className="text-muted-foreground"> – Sourced from Authorized Distributors</span>
      </span>
    </p>
  );
}
