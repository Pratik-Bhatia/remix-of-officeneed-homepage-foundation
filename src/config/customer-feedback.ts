/**
 * Officeneed's overall customer rating, from the owner's direct conversations
 * with customers (offline, not online reviews). It rates Officeneed as a
 * whole, so it is shown worded that way -- never as a specific product's
 * rating -- and only on product pages that have no online reviews of their
 * own. Update these numbers as more feedback is gathered.
 */
export const STORE_FEEDBACK = {
  /** Average rating out of 5. */
  average: 4.0,
  /** Number of customers the average is based on. */
  customers: 20,
} as const;
