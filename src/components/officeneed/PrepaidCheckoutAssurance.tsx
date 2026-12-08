import { Lock, Truck } from "lucide-react";
import { PREPAID_CHECKOUT, PRIORITY_DISPATCH, SHOW_PRIORITY_DISPATCH } from "@/config/prepaid-checkout";
import { cn } from "@/lib/utils";

/**
 * Compact prepaid-checkout reassurance shown under the cart's Checkout button
 * (cart drawer and /cart). Display only -- never touches checkout behaviour.
 */
export function PrepaidCheckoutAssurance({ className }: { className?: string }) {
  return (
    <div data-prepaid-assurance className={cn("space-y-2.5 text-xs leading-snug", className)}>
      <div className="flex items-start gap-2.5">
        <Lock className="mt-px size-4 shrink-0 text-foreground/70" aria-hidden="true" />
        <p className="min-w-0">
          <span className="block font-medium text-foreground">{PREPAID_CHECKOUT.title}</span>
          <span className="block text-muted-foreground">{PREPAID_CHECKOUT.paymentMethods}</span>
        </p>
      </div>
      {SHOW_PRIORITY_DISPATCH ? (
        <div className="flex items-center gap-2.5">
          <Truck className="size-4 shrink-0 text-foreground/70" aria-hidden="true" />
          <p className="min-w-0 font-medium text-foreground">{PRIORITY_DISPATCH.title}</p>
        </div>
      ) : null}
    </div>
  );
}
