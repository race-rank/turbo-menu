import { describe, expect, it } from 'vitest';
import { waiterTableKey } from '../src/services/waiterCalls';
import {
  RATE_PROMPT_WINDOW_MS, pickRatePromptOrder, rememberPrompted, MAX_PROMPTED_IDS,
} from '../src/services/ratePrompt';
import { squareCropRect } from '../src/services/avatarCrop';

describe('waiterTableKey', () => {
  it.each([
    ['/table-4', 'table-4'],
    ['table-12', 'table-12'],
    ['/table-4/extra', 'table-4'],
    ['/bar', 'bar'],
    ['bar', 'bar'],
    ['/table-1234', null],
    ['/table-', null],
    ['/menu', null],
    ['', null],
    [null, null],
  ])('%s -> %s', (raw, expected) => {
    expect(waiterTableKey(raw as string | null)).toBe(expected);
  });
});

const NOW = 1_800_000_000_000;
const order = (id: string, ageMs: number, extra: Record<string, unknown> = {}) => ({
  orderId: id, status: 'completed', createdAtMs: NOW - ageMs, ...extra,
});

describe('pickRatePromptOrder', () => {
  it('picks the newest completed, unrated order inside the window', () => {
    const orders = [order('old', 2 * 86_400_000), order('new', 3_600_000)];
    expect(pickRatePromptOrder(orders, [], NOW)).toBe('new');
  });
  it('skips rated, not-completed, prompted and too-old orders', () => {
    const orders = [
      order('rated', 1000, { rating: 4 }),
      order('pending', 1000, { status: 'pending' }),
      order('asked', 1000),
      order('stale', RATE_PROMPT_WINDOW_MS + 1),
    ];
    expect(pickRatePromptOrder(orders, ['asked'], NOW)).toBeNull();
  });
  it('accepts an order exactly at the window edge', () => {
    expect(pickRatePromptOrder([order('edge', RATE_PROMPT_WINDOW_MS)], [], NOW)).toBe('edge');
  });
  it('ignores orders without a time', () => {
    expect(pickRatePromptOrder([{ orderId: 'x', status: 'completed' }], [], NOW)).toBeNull();
  });
});

describe('rememberPrompted', () => {
  it('appends once and keeps only the newest ids', () => {
    const many = Array.from({ length: MAX_PROMPTED_IDS }, (_, i) => `o${i}`);
    const next = rememberPrompted(many, 'fresh');
    expect(next).toHaveLength(MAX_PROMPTED_IDS);
    expect(next[next.length - 1]).toBe('fresh');
    expect(next).not.toContain('o0');
    expect(rememberPrompted(['a'], 'a')).toEqual(['a']);
  });
});

describe('squareCropRect', () => {
  it('centres a landscape picture', () => {
    expect(squareCropRect(400, 200)).toEqual({ sx: 100, sy: 0, size: 200 });
  });
  it('centres a portrait picture', () => {
    expect(squareCropRect(200, 401)).toEqual({ sx: 0, sy: 100, size: 200 });
  });
  it('keeps a square picture whole', () => {
    expect(squareCropRect(300, 300)).toEqual({ sx: 0, sy: 0, size: 300 });
  });
});
