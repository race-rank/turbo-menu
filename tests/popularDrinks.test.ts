import { describe, expect, it } from 'vitest';
import {
  POPULAR_MAX, POPULAR_MIN_COUNT, POPULAR_STALE_MS, POPULAR_WINDOW_MS,
  isPopularStale, parsePopularDoc, rankPopularDrinks, type PopularOrder,
} from '../src/services/popularDrinks';

const NOW = Date.UTC(2026, 11, 22, 20);
const DAY = 24 * 3600 * 1000;
const line = (productId: number, quantity?: number) => ({ type: 'drink', productId, quantity });
const order = (daysAgo: number, ...items: PopularOrder['items']): PopularOrder => ({ createdAtMs: NOW - daysAgo * DAY, items });

describe('rankPopularDrinks', () => {
  it('constants match the spec', () => {
    expect(POPULAR_WINDOW_MS).toBe(30 * DAY);
    expect(POPULAR_MIN_COUNT).toBe(3);
    expect(POPULAR_MAX).toBe(8);
    expect(POPULAR_STALE_MS).toBe(DAY);
  });

  it('sums quantities per product and keeps those ordered 3 or more times, most first', () => {
    expect(rankPopularDrinks([
      order(1, line(1, 2), line(2, 1)),
      order(2, line(1, 1), line(2, 1), line(3, 5)),
      order(3, line(2, 1)),
      order(4, line(4, 2)),
    ], NOW)).toEqual([3, 1, 2]);
  });

  it('counts a line without a quantity once', () => {
    expect(rankPopularDrinks([order(1, line(7)), order(1, line(7)), order(1, line(7))], NOW)).toEqual([7]);
  });

  it('only counts the last 30 days', () => {
    expect(rankPopularDrinks([order(29.9, line(1, 3)), order(30.1, line(2, 9)), order(-0.01, line(3, 3))], NOW)).toEqual([1, 3]);
  });

  it('skips orders with no time', () => {
    expect(rankPopularDrinks([{ createdAtMs: null, items: [line(1, 9)] }], NOW)).toEqual([]);
  });

  it('ignores hookah lines and lines without a numeric product id', () => {
    expect(rankPopularDrinks([order(1,
      { type: 'hookah', productId: 5, quantity: 9 },
      { productId: 5, quantity: 9 },
      { type: 'drink', productId: '5' as unknown as number, quantity: 9 },
      { type: 'drink', quantity: 9 },
      { type: 'drink', productId: 6, quantity: -4 },
    )], NOW)).toEqual([]);
  });

  it('keeps the top 8, ties by product id', () => {
    const orders = Array.from({ length: 10 }, (_, i) => order(1, line(100 - i, 3)));
    orders.push(order(1, line(50, 4)));
    expect(rankPopularDrinks(orders, NOW)).toEqual([50, 91, 92, 93, 94, 95, 96, 97]);
  });

  it('copes with orders without items', () => {
    expect(rankPopularDrinks([{ createdAtMs: NOW, items: undefined as unknown as [] }], NOW)).toEqual([]);
  });
});

describe('isPopularStale', () => {
  it('is stale when missing or older than 24 h', () => {
    expect(isPopularStale(null, NOW)).toBe(true);
    expect(isPopularStale(NOW - DAY - 1, NOW)).toBe(true);
    expect(isPopularStale(NOW - DAY + 1000, NOW)).toBe(false);
    expect(isPopularStale(NOW, NOW)).toBe(false);
  });
});

describe('parsePopularDoc', () => {
  it('keeps positive integer ids and reads updatedAt from a Timestamp or a number', () => {
    expect(parsePopularDoc({ productIds: [1, '2', 3.5, -1, 4], updatedAt: { toMillis: () => 42 } })).toEqual({ productIds: [1, 4], updatedAtMs: 42 });
    expect(parsePopularDoc({ productIds: [9], updatedAt: 7 })).toEqual({ productIds: [9], updatedAtMs: 7 });
  });

  it('is empty for a missing or broken document', () => {
    expect(parsePopularDoc(undefined)).toEqual({ productIds: [], updatedAtMs: null });
    expect(parsePopularDoc({ productIds: 'x' })).toEqual({ productIds: [], updatedAtMs: null });
  });
});
