import { useEffect, useLayoutEffect, useState, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { Loader2, ShoppingBag, X } from "lucide-react";
import { toast } from "sonner";
import { useCartStore, checkoutFailureMessage, summarizeCartPricing } from "@/stores/cartStore";
import { trackInitiateCheckout } from "@/lib/meta-pixel";
import { trackGoogleViewCart, trackGoogleBeginCheckout } from "@/lib/google-analytics";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/shopify";
import { lockScroll, unlockScroll } from "@/lib/scroll-lock";
import { CartLineItem } from "@/components/officeneed/CartLineItem";
import { CartProfileLinks } from "@/components/officeneed/CartProfileLinks";
import { DiscountCodeInput } from "@/components/officeneed/DiscountCodeInput";
import { PrepaidCheckoutAssurance } from "@/components/officeneed/PrepaidCheckoutAssurance";
import { CheckoutRedirectOverlay, useCheckoutRedirect } from "@/components/officeneed/CheckoutRedirect";
import { CartCouponOffer } from "@/components/officeneed/CartCouponOffer";

export function CartDrawer({
  triggerClassName,
  anchorRef,
}: {
  triggerClassName?: string;
  /** The sticky site header. The panel opens flush with its real bottom
   * edge -- which moves with the promo bar above it (shown at the top of
   * the page, scrolled away later), so it can't be a fixed offset. Same
   * anchoring as SearchModal. */
  anchorRef?: RefObject<HTMLElement | null>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [anchorTop, setAnchorTop] = useState(0);
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const syncCart = useCartStore((s) => s.syncCart);
  const prepareCheckout = useCartStore((s) => s.prepareCheckout);
  const cost = useCartStore((s) => s.cost);
  const isLoading = useCartStore((s) => s.isLoading);
  const isSyncing = useCartStore((s) => s.isSyncing);
  const [preparing, setPreparing] = useState(false);
  // Same-tab hand-off with the "Preparing your secure checkout" screen, as Buy Now.
  const checkoutRedirect = useCheckoutRedirect();

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const itemSubtotal = items.reduce(
    (sum, item) => sum + parseFloat(item.price.amount) * item.quantity,
    0,
  );
  // Analytics value: Shopify's discounted cart subtotal (unchanged).
  const discountedSubtotal = cost.subtotal ? parseFloat(cost.subtotal.amount) : itemSubtotal;
  // Displayed summary: Shopify's per-line costs and discount allocations.
  const pricing = summarizeCartPricing(items, cost);
  const { currency, discount } = pricing;
  const finalTotal = pricing.total;

  const handleCheckout = async () => {
    // No delivery-address requirement here, for B2B or B2C: Shopify's own
    // hosted checkout collects shipping/billing exactly as it always has.
    // A buyer's optional delivery address (set via the full cart page's
    // DeliveryAddressSelector, if they choose to) is picked up
    // automatically through prepareCheckout()/applyCart() below when
    // present -- it was never required for prepareCheckout() to return a
    // valid checkout URL, since that only needs cartId + buyerIdentity
    // (customerAccessToken + companyLocationId, resolved from the
    // customer's own Company Contact relationship, not from this address).
    // The drawer deliberately doesn't render DeliveryAddressSelector itself
    // (see commit 83d06eb's revert) -- it must never ask the shopper to
    // choose an address as a prerequisite to checkout; B2B shipping-address
    // editing instead happens directly on Shopify's hosted checkout page
    // (see the editableShippingAddress config in b2b-company-setup.functions.ts).
    // start() is false while a checkout is already starting (repeat clicks).
    if (preparing || !checkoutRedirect.start()) return;
    setPreparing(true);
    let leaving = false;
    try {
      const result = await prepareCheckout();
      if (result.url === null) {
        toast.error(checkoutFailureMessage(result.reason));
        return;
      }
      const currentCartItems = useCartStore.getState().items;
      trackInitiateCheckout(currentCartItems, discountedSubtotal);
      trackGoogleBeginCheckout({
        items: currentCartItems.map((i) => ({
          variantId: i.variantId,
          name: i.product.node.title,
          quantity: i.quantity,
          price: i.price,
        })),
        value: discountedSubtotal,
      });
      // Same tab, same Shopify checkout URL (cart, variants, quantities,
      // discounts and buyer identity all live on that cart).
      leaving = true;
      checkoutRedirect.redirect(result.url);
    } catch (error) {
      console.error("Checkout preparation failed:", error);
      toast.error("Couldn't start checkout. Please try again.");
    } finally {
      setPreparing(false);
      if (!leaving) checkoutRedirect.reset();
    }
  };

  // Measured before paint so the panel never flashes at the wrong offset.
  // lockScroll() blocks scrolling without moving layout, so this stays
  // valid while open; only a resize (or rotation) can change it.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const measure = () => setAnchorTop(Math.max(0, Math.round(anchorRef?.current?.getBoundingClientRect().bottom ?? 0)));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [isOpen, anchorRef]);

  // Hide the floating chat launcher while the bag is open (it sits in the
  // bottom-right corner and covered the bag's coupon card / controls on
  // phones). Own event name, same pattern as the other launcher sources in
  // ChatWidget.tsx, so it can't race with Navbar's overlay-toggle.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("officeneed:cart-drawer-toggle", { detail: { open: isOpen } }));
    return () => {
      if (isOpen) window.dispatchEvent(new CustomEvent("officeneed:cart-drawer-toggle", { detail: { open: false } }));
    };
  }, [isOpen]);

  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (isOpen) {
      syncCart();
      lockScroll();
      window.dispatchEvent(new CustomEvent("close-overlays", { detail: "cart" }));
      if (!wasOpenRef.current) {
        wasOpenRef.current = true;
        const state = useCartStore.getState();
        if (state.items.length > 0) {
          trackGoogleViewCart({
            items: state.items.map((i) => ({
              variantId: i.variantId,
              name: i.product.node.title,
              price: parseFloat(i.price.amount) || 0,
              currency: i.price.currencyCode,
              quantity: i.quantity,
            })),
            value: discountedSubtotal,
          });
        }
      }
    } else {
      wasOpenRef.current = false;
      unlockScroll();
    }
    return () => unlockScroll();
  }, [isOpen, syncCart, discountedSubtotal]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) setIsOpen(false);
    };
    const handleCloseOverlays = (e: any) => {
      if (e.detail !== "cart") setIsOpen(false);
    };
    // Lets other components (e.g. the PDP's Add to Cart/Buy Now, when the
    // selected variant is already in the bag) open this drawer without
    // owning its state -- mirrors handleCloseOverlays above. Previously
    // dispatched from products.$slug.tsx with no listener anywhere, so it
    // silently did nothing: the click correctly short-circuited (item
    // already in cart, nothing to re-add) but never actually showed the
    // shopper their cart, which looked identical to the button being dead.
    const handleOpenOverlays = (e: any) => {
      if (e.detail === "cart") setIsOpen(true);
    };
    window.addEventListener("keydown", handleEsc);
    window.addEventListener("close-overlays", handleCloseOverlays);
    window.addEventListener("open-overlays", handleOpenOverlays);
    return () => {
      window.removeEventListener("keydown", handleEsc);
      window.removeEventListener("close-overlays", handleCloseOverlays);
      window.removeEventListener("open-overlays", handleOpenOverlays);
    };
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Open shopping bag"
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-full text-foreground transition-colors duration-200 hover:text-primary",
          triggerClassName,
        )}
      >
        <ShoppingBag className="size-5 md:size-[22px] xl:size-5" strokeWidth={1.5} />
        {totalItems > 0 ? (
          <span className="absolute -right-1 -top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.6rem] font-semibold leading-4 text-primary-foreground">
            {totalItems}
          </span>
        ) : null}
      </button>

      {isOpen && mounted && createPortal(
        <div className="fixed inset-0 z-40 flex flex-col">
          {/* Blurred Backdrop */}
          <div
            className="absolute inset-0 bg-background/50 backdrop-blur-xl transition-opacity duration-300 animate-in fade-in"
            onClick={() => setIsOpen(false)}
          />

          {/* Main Content Dropdown -- flush with the header's real bottom
              edge and never taller than the space below it (dvh tracks the
              mobile browser's visible viewport as its toolbars show/hide).
              The panel is a flex column: the heading row stays put and only
              the body below it scrolls. */}
          <div
            className="absolute inset-x-0 flex flex-col w-full bg-background/95 backdrop-blur-md border-b border-border shadow-[0_10px_40px_-10px_rgba(0,0,0,0.1)] animate-in slide-in-from-top-4 fade-in duration-300 overflow-hidden"
            style={{ top: anchorTop, maxHeight: `calc(100dvh - ${anchorTop}px)` }}
          >
            <div className="mx-auto flex min-h-0 w-full max-w-[700px] flex-col px-4 sm:px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:py-10">

              {/* Header Row -- Review Cart sits at the same horizontal level
                  as the heading (Apple's "Review Bag" placement), not as a
                  second action stacked under the cart items. It's the only
                  primary action this drawer offers; Checkout itself lives on
                  the full cart page. */}
              <div className="flex shrink-0 items-center justify-between gap-3 mb-4 md:mb-6">
                <h2 className="text-xl md:text-[26px] font-medium tracking-tight text-foreground">
                  {items.length === 0 ? "Your Bag is Empty" : "Your Bag"}
                </h2>
                <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
                  {items.length > 0 && (
                    <Link
                      to="/cart"
                      onClick={() => setIsOpen(false)}
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-foreground px-4 py-2 text-[12px] md:text-[13px] font-medium text-background transition-colors hover:bg-foreground/90"
                    >
                      Review Cart
                    </Link>
                  )}
                  <button
                    onClick={() => setIsOpen(false)}
                    className="rounded-full p-2 -mr-2 text-muted-foreground/70 hover:bg-muted hover:text-foreground transition-colors"
                    aria-label="Close shopping bag"
                  >
                    <X className="size-5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                // Sized to its content (no min-height filler); still scrolls
                // inside the drawer on a very short viewport (landscape).
                <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain" data-scrollable="true">
                  <p className="text-[13px] md:text-sm text-muted-foreground">
                    Items you add will appear here.
                  </p>

                  <Link
                    to="/products"
                    onClick={() => setIsOpen(false)}
                    className="mt-5 inline-flex w-full items-center justify-center rounded-full bg-foreground py-3.5 text-[14px] md:text-[15px] font-medium text-background transition-colors hover:bg-foreground/90"
                  >
                    Continue Shopping
                  </Link>

                  <div className="mt-8 md:mt-10">
                    <CartProfileLinks onNavigate={() => setIsOpen(false)} />
                  </div>
                </div>
              ) : (
                // The whole body (items + actions + profile links + continue
                // shopping) scrolls together as one region that fills the
                // space the panel's dvh-based max-height leaves below the
                // heading -- so on a short viewport (mobile, or a full cart)
                // everything stays reachable by scrolling the drawer itself,
                // the heading never scrolls away, and the drawer never grows
                // past the visible viewport.
                <div className="min-h-0 overflow-y-auto overscroll-contain pr-2" data-scrollable="true">
                  <div className="space-y-5">
                    {items.map((item) => (
                      <CartLineItem
                        key={item.variantId}
                        item={item}
                        onIncrease={() => updateQuantity(item.variantId, item.quantity + 1)}
                        onDecrease={() => updateQuantity(item.variantId, item.quantity - 1)}
                        onRemove={() => removeItem(item.variantId)}
                        onNavigate={() => setIsOpen(false)}
                      />
                    ))}
                  </div>

                  <div className="mt-6 space-y-4">
                    <CartCouponOffer />
                    <DiscountCodeInput />
                  </div>

                  <div className="mt-6 rounded-2xl border border-border p-6 space-y-5">
                    <div className="flex items-center justify-between">
                      <span className="text-[15px] font-medium text-foreground">Subtotal</span>
                      <span className="text-[17px] font-medium tabular-nums text-foreground">
                        {formatMoney(pricing.subtotal, currency)}
                      </span>
                    </div>
                    {discount > 0.009 ? (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Discount</span>
                        <span className="tabular-nums text-foreground">−{formatMoney(discount, currency)}</span>
                      </div>
                    ) : null}
                    <div className="flex items-center justify-between border-t border-border pt-5">
                      <span className="text-[15px] font-medium text-foreground">Total</span>
                      <span className="text-[17px] font-medium tabular-nums text-foreground">
                        {formatMoney(finalTotal, currency)}
                      </span>
                    </div>
                    <button
                      onClick={handleCheckout}
                      disabled={isLoading || isSyncing || preparing || checkoutRedirect.active}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-foreground py-3.5 text-[15px] font-medium text-background transition-colors hover:bg-foreground/90 disabled:opacity-50"
                    >
                      {isLoading || isSyncing || preparing || checkoutRedirect.active ? <Loader2 className="size-4 animate-spin" /> : "Checkout"}
                    </button>
                    <PrepaidCheckoutAssurance />
                  </div>

                  <div className="mt-6 border-t border-border pt-6">
                    <CartProfileLinks onNavigate={() => setIsOpen(false)} />
                  </div>

                  <div className="mt-2 px-2">
                    <Link
                      to="/products"
                      onClick={() => setIsOpen(false)}
                      className="inline-block py-2 text-[13px] md:text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Continue Shopping
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      , document.body)}
      <CheckoutRedirectOverlay open={checkoutRedirect.active} />
    </>
  );
}
