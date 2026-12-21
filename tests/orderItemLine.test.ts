import { describe, expect, it } from 'vitest';
import { formatItemName, formatOrderItemLine, totalQuantity } from '@/services/orderItemLine';

describe('formatOrderItemLine', () => {
  it('prints the real quantity', () => {
    expect(formatOrderItemLine({ name: 'Mix Lemon', quantity: 2, type: 'mix' })).toBe('2x Mix Lemon');
  });
  it('prefixes drinks', () => {
    expect(formatOrderItemLine({ name: 'Bailey’s Dream', quantity: 2, type: 'drink' })).toBe('🍹 2x Bailey’s Dream');
  });
  it('treats a missing or bad quantity as 1', () => {
    expect(formatOrderItemLine({ name: 'Custom Mix', type: 'custom' })).toBe('1x Custom Mix');
    expect(formatOrderItemLine({ name: 'X', quantity: 0 })).toBe('1x X');
  });
});

describe('formatItemName', () => {
  it('adds n× only above 1', () => {
    expect(formatItemName({ name: 'Cola', quantity: 1 })).toBe('Cola');
    expect(formatItemName({ name: 'Cola', quantity: 3 })).toBe('3× Cola');
    expect(formatItemName({ name: 'Cola' })).toBe('Cola');
  });
});

describe('totalQuantity', () => {
  it('sums quantities, missing counts as 1', () => {
    expect(totalQuantity([{ name: 'a', quantity: 2 }, { name: 'b' }, { name: 'c', quantity: 3 }])).toBe(6);
    expect(totalQuantity([])).toBe(0);
  });
});
