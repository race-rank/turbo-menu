/**
 * Which drinks are popular: counted from the last 30 days of orders by the
 * admin page (customers cannot read orders) and stored in
 * menu/popularDrinks for everyone to read. Pure: no Firebase here.
 */

export const POPULAR_WINDOW_MS = 30 * 24 * 3600 * 1000;
export const POPULAR_MIN_COUNT = 3;
export const POPULAR_MAX = 8;
export const POPULAR_STALE_MS = 24 * 3600 * 1000;
/** The page shows Popular only when this many stored ids are still on the menu. */
export const POPULAR_MIN_SHOWN = 5;

export interface PopularLine { type?: string; productId?: number; quantity?: number }
export interface PopularOrder { createdAtMs: number | null; items: PopularLine[] }

const isId = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0;

/**
 * Product ids of drinks ordered at least 3 times in the 30 days before
 * `nowMs` (quantities summed, a line without one counts once), most ordered
 * first, ties by id, at most 8. Orders have no cancelled status, so all count.
 */
export const rankPopularDrinks = (orders: PopularOrder[], nowMs: number): number[] => {
  const counts = new Map<number, number>();
  for (const order of orders) {
    if (order.createdAtMs === null || nowMs - order.createdAtMs > POPULAR_WINDOW_MS) continue;
    for (const line of order.items ?? []) {
      if (line?.type !== 'drink' || !isId(line.productId)) continue;
      const quantity = line.quantity === undefined ? 1 : line.quantity;
      if (!Number.isFinite(quantity) || quantity <= 0) continue;
      counts.set(line.productId, (counts.get(line.productId) ?? 0) + quantity);
    }
  }
  return [...counts]
    .filter(([, n]) => n >= POPULAR_MIN_COUNT)
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, POPULAR_MAX)
    .map(([id]) => id);
};

export const isPopularStale = (updatedAtMs: number | null, nowMs: number): boolean =>
  updatedAtMs === null || nowMs - updatedAtMs > POPULAR_STALE_MS;

const toMillis = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'object' && v !== null && typeof (v as { toMillis?: unknown }).toMillis === 'function') {
    return (v as { toMillis: () => number }).toMillis();
  }
  return null;
};

/** The stored document, defensively: positive integer ids only. */
export const parsePopularDoc = (data: unknown): { productIds: number[]; updatedAtMs: number | null } => {
  if (typeof data !== 'object' || data === null) return { productIds: [], updatedAtMs: null };
  const { productIds, updatedAt } = data as { productIds?: unknown; updatedAt?: unknown };
  return {
    productIds: Array.isArray(productIds) ? productIds.filter(isId) : [],
    updatedAtMs: toMillis(updatedAt),
  };
};
