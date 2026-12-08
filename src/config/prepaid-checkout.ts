/**
 * Customer-facing prepaid-checkout messaging -- the single source of truth for
 * the footer benefits row, the cart drawer / cart page assurance line and the
 * FAQ. Display copy only: it does not change payment methods, Razorpay, or
 * Shopify checkout in any way. Cash on Delivery stays unavailable; this copy
 * simply leads with what IS offered instead of what is not.
 */

export const PREPAID_CHECKOUT = {
  title: "100% Secure Prepaid Checkout",
  paymentMethods: "Pay securely using UPI, Credit/Debit Cards, or Net Banking.",
} as const;

/**
 * "Priority 24-Hour Dispatch" is a DISPATCH commitment (order handed to the
 * courier within 24 hours, subject to operational conditions) -- never a
 * delivery promise. Set to false to hide the priority-dispatch line
 * everywhere it appears (cart assurance, footer) if fulfilment cannot
 * consistently meet it; the footer then falls back to its previous
 * "Next Day Dispatch" wording.
 */
export const SHOW_PRIORITY_DISPATCH = true;

export const PRIORITY_DISPATCH = {
  title: "Priority 24-Hour Dispatch",
  description:
    "Prepaid orders are processed on priority and dispatched within 24 hours, subject to operational conditions. Delivery times depend on your location.",
} as const;
