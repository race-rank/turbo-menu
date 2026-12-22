import { describe, expect, it } from 'vitest';
import {
  defaultStrength, strengthLabel, strengthRangeFor, strengthValueText,
} from '../src/services/hookahStrength';

const labels = (min: number, max: number) => {
  const out: string[] = [];
  for (let v = min; v <= max; v++) out.push(strengthLabel(v, { min, max }));
  return out;
};

describe('strengthLabel', () => {
  it('names a 1–3 range Milder, Standard, Stronger (no more "3 – Mild" at the Strong end)', () => {
    expect(labels(1, 3)).toEqual(['Milder', 'Standard', 'Stronger']);
  });

  it('splits by thirds of the range, relative to it', () => {
    expect(labels(1, 5)).toEqual(['Milder', 'Milder', 'Standard', 'Stronger', 'Stronger']);
    expect(labels(3, 7)).toEqual(['Milder', 'Milder', 'Standard', 'Stronger', 'Stronger']);
    expect(labels(7, 10)).toEqual(['Milder', 'Standard', 'Standard', 'Stronger']);
  });

  it('has no floating-point edge at exactly one third', () => {
    expect(labels(1, 4)).toEqual(['Milder', 'Standard', 'Standard', 'Stronger']);
    expect(labels(0, 6)).toEqual(['Milder', 'Milder', 'Standard', 'Standard', 'Standard', 'Stronger', 'Stronger']);
  });

  it('is Standard for a single-value range', () => {
    expect(strengthLabel(4, { min: 4, max: 4 })).toBe('Standard');
  });

  it('clamps values outside the range', () => {
    expect(strengthLabel(0, { min: 1, max: 3 })).toBe('Milder');
    expect(strengthLabel(9, { min: 1, max: 3 })).toBe('Stronger');
  });
});

describe('defaultStrength', () => {
  it('is the middle of the range, rounded down', () => {
    expect(defaultStrength({ min: 1, max: 3 })).toBe(2);
    expect(defaultStrength({ min: 1, max: 4 })).toBe(2);
    expect(defaultStrength({ min: 3, max: 7 })).toBe(5);
    expect(defaultStrength({ min: 5, max: 5 })).toBe(5);
  });
});

describe('strengthRangeFor', () => {
  const tobacco = (type: 'virginia' | 'darkblend' | 'cigarleaf' | 'mix', min: number, max: number) => ({ type, strengthRange: { min, max } });

  it("reads the tobacco's own range", () => {
    expect(strengthRangeFor('virginia', [tobacco('darkblend', 6, 9), tobacco('virginia', 1, 3)])).toEqual({ min: 1, max: 3 });
  });

  it('falls back to 3–7 for mix and 1–5 for the rest when the tobacco is missing', () => {
    expect(strengthRangeFor('mix', [])).toEqual({ min: 3, max: 7 });
    expect(strengthRangeFor('darkblend', [])).toEqual({ min: 1, max: 5 });
  });

  it('orders a reversed range and ignores non-numbers', () => {
    expect(strengthRangeFor('virginia', [tobacco('virginia', 5, 2)])).toEqual({ min: 2, max: 5 });
    expect(strengthRangeFor('virginia', [{ type: 'virginia', strengthRange: { min: NaN, max: 3 } }])).toEqual({ min: 1, max: 5 });
  });
});

describe('strengthValueText', () => {
  it('reads the value and its label for screen readers', () => {
    expect(strengthValueText(3, { min: 1, max: 3 })).toBe('3, Stronger');
  });
});

describe('the default strength', () => {
  it('reads Standard for every range wider than one step', () => {
    for (const [min, max] of [[1, 3], [1, 5], [6, 9], [3, 7], [0, 6], [1, 4]]) {
      const range = { min, max };
      expect(strengthLabel(defaultStrength(range), range)).toBe('Standard');
    }
  });
});
