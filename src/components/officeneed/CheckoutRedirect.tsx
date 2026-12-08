import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import logoUrl from "@/assets/officeneed-logo.svg";

/** If the browser hasn't left the page this long after redirecting, give control back. */
const REDIRECT_TIMEOUT_MS = 30_000;

/**
 * Buy Now's hand-off to Shopify checkout, in the SAME tab, with a loading
 * screen from the moment it's clicked until the browser leaves the page.
 *
 *   if (!checkout.start()) return;   // false while one is already running
 *   const url = await createStandaloneCheckout(...);
 *   url ? checkout.redirect(url) : checkout.reset();
 *
 * Never leaves a shopper stuck: reset() on any failure, a timeout if the
 * navigation never happens, and a reset when the page is restored from the
 * back/forward cache (pressing Back on Shopify's checkout).
 */
export function useCheckoutRedirect() {
  const [active, setActive] = useState(false);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const reset = useCallback(() => {
    clearTimeout(timer.current);
    busy.current = false;
    setActive(false);
  }, []);

  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) reset();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      clearTimeout(timer.current);
    };
  }, [reset]);

  /** Shows the loading screen; false (and does nothing) if a checkout is already starting. */
  const start = useCallback(() => {
    if (busy.current) return false;
    busy.current = true;
    setActive(true);
    return true;
  }, []);

  /** Leaves for checkout in this tab; the loading screen stays up until the page unloads. */
  const redirect = useCallback(
    (url: string) => {
      window.location.assign(url);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        reset();
        toast.error("Checkout is taking longer than expected. Please try again.");
      }, REDIRECT_TIMEOUT_MS);
    },
    [reset],
  );

  return { active, start, redirect, reset };
}

/** Full-screen "Preparing your secure checkout..." screen shown during Buy Now. */
export function CheckoutRedirectOverlay({ open }: { open: boolean }) {
  if (!open || typeof document === "undefined") return null;
  // Portalled to <body> so it covers everything, including the Product
  // Customizer dialog (a fixed element inside that dialog's transformed
  // panel would be positioned relative to the panel, not the viewport).
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-checkout-redirect
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-6 bg-white px-6 text-center"
    >
      <img src={logoUrl} alt="Officeneed" width={195} height={48.75} className="block h-auto w-[156px] object-contain sm:w-[195px]" />
      <span
        aria-hidden="true"
        className="size-7 rounded-full border-2 border-foreground/15 border-t-foreground animate-spin motion-reduce:animate-[spin_2s_linear_infinite]"
      />
      <div>
        <p className="text-base font-medium text-foreground">Preparing your secure checkout...</p>
        <p className="mt-1.5 text-sm text-muted-foreground">Please wait while we securely redirect you.</p>
      </div>
    </div>,
    document.body,
  );
}
