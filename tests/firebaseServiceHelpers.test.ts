import { describe, expect, it, vi } from 'vitest';
import { serverTimestamp, Timestamp } from 'firebase/firestore';

vi.mock('../src/lib/firebase', () => ({ app: {}, firestore: {}, auth: {} }));
const { cleanObject, safeConvertTimestamp } = await import('../src/services/firebaseService');

const isValidDate = (d: Date) => d instanceof Date && !Number.isNaN(d.getTime());

describe('safeConvertTimestamp', () => {
  it('converts Timestamps, Dates, epoch seconds and ISO strings', () => {
    const at = new Date('2026-11-08T19:07:55.766Z');
    expect(safeConvertTimestamp(Timestamp.fromDate(at)).getTime()).toBe(at.getTime());
    expect(safeConvertTimestamp(at)).toBe(at);
    expect(safeConvertTimestamp({ seconds: 1_800_000_000, nanoseconds: 0 }).getTime()).toBe(1_800_000_000_000);
    expect(safeConvertTimestamp(at.toISOString()).getTime()).toBe(at.getTime());
  });

  // Production menu documents hold this: a serverTimestamp() sentinel that
  // cleanObject flattened into a plain map before it was sent. new Date() of it
  // is an Invalid Date, which made publishing the menu snapshot throw
  // "RangeError: Invalid time value".
  it('never returns an Invalid Date, whatever is stored', () => {
    for (const stored of [{ _methodName: 'serverTimestamp' }, {}, 'not a date', NaN, [], { seconds: 'x' }]) {
      expect(isValidDate(safeConvertTimestamp(stored))).toBe(true);
    }
  });
});

describe('cleanObject', () => {
  it('drops undefined, recursing into plain objects and arrays', () => {
    expect(cleanObject({ a: 1, b: undefined, c: { d: undefined, e: [1, { f: undefined, g: 2 }] } }))
      .toEqual({ a: 1, c: { e: [1, { g: 2 }] } });
  });

  it('passes Firestore sentinels, Timestamps and Dates through untouched', () => {
    const sentinel = serverTimestamp();
    const stamp = Timestamp.fromMillis(1_800_000_000_000);
    const date = new Date(1_800_000_000_000);
    const out = cleanObject({ createdAt: sentinel, updatedAt: stamp, seenAt: date, nested: { at: date } });
    expect(out.createdAt).toBe(sentinel);
    expect(out.updatedAt).toBe(stamp);
    expect(out.seenAt).toBe(date);
    expect(out.nested.at).toBe(date);
  });
});
