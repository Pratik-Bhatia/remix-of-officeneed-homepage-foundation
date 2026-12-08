/**
 * The review toast's pool of real reviews, cached per browser session so
 * page views don't refetch it. Cleared whenever a review is submitted or
 * approved in this browser, and expires after POOL_TTL_MS so newly approved
 * reviews reach every visitor's session too.
 */

export const REVIEW_POOL_KEY = "officeneed_review_pool";
export const POOL_TTL_MS = 10 * 60 * 1000;

/** Drops the cached pool so the next toast reloads reviews (incl. newly approved ones). */
export function invalidateReviewPool(): void {
  try {
    sessionStorage.removeItem(REVIEW_POOL_KEY);
  } catch {
    /* storage unavailable: nothing cached to clear */
  }
}

/** "Omar Sheikh" -> "Omar S."; a single name stays as it is. */
export function shortReviewerName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts[0]} ${parts[parts.length - 1]!.charAt(0).toUpperCase()}.`;
}

function shuffle<T>(xs: readonly T[], random: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * Random order that spreads products out: reviews are shuffled within each
 * product, products are shuffled, then taken round-robin -- so old and new
 * reviews mix, and the same product doesn't come up twice in a row while
 * other products remain.
 */
export function interleaveByProduct<T extends { handle: string }>(items: readonly T[], random: () => number = Math.random): T[] {
  const groups = new Map<string, T[]>();
  for (const it of items) (groups.get(it.handle) ?? groups.set(it.handle, []).get(it.handle)!).push(it);
  const queues = shuffle([...groups.values()].map((g) => shuffle(g, random)), random);
  const out: T[] = [];
  while (queues.some((q) => q.length)) for (const q of queues) if (q.length) out.push(q.shift()!);
  return out;
}
