import { describe, expect, it } from 'vitest';
import { buildPrice, hookahLines, tobaccoDisplayName } from '../src/services/hookahBuild';
import { mixCategoryLabel } from '../src/services/mixCard';

const NONE = { hasLED: false, hasColoredWater: false, hasAlcohol: false, hasFruits: false };

describe('buildPrice', () => {
  it('is the hookah price plus each chosen add-on', () => {
    expect(buildPrice(85, NONE)).toBe(85);
    expect(buildPrice(85, { ...NONE, hasLED: true, hasFruits: true })).toBe(135);
    expect(buildPrice(85, { hasLED: true, hasColoredWater: true, hasAlcohol: true, hasFruits: true })).toBe(185);
  });

  it('treats a missing hookah price as 0', () => {
    expect(buildPrice(undefined, { ...NONE, hasColoredWater: true })).toBe(10);
  });
});

describe('tobaccoDisplayName', () => {
  const types = [{ type: 'virginia' as const, name: 'Virginia Gold' }, { type: 'darkblend' as const, name: '' }];

  it('finds the tobacco by its type, not its document id', () => {
    expect(tobaccoDisplayName('virginia', types)).toBe('Virginia Gold');
  });

  it('falls back to the capitalised type, never "undefined"', () => {
    expect(tobaccoDisplayName('darkblend', types)).toBe('Darkblend');
    expect(tobaccoDisplayName('cigarleaf', [])).toBe('Cigar leaf');
    expect(tobaccoDisplayName('mix', [])).toBe('Mix');
  });
});

describe('mixCategoryLabel', () => {
  it('hides empty and placeholder categories', () => {
    for (const c of [undefined, '', '  ', 'Category', 'Categorie', ' categorie ', 'CATEGORY']) {
      expect(mixCategoryLabel(c)).toBeNull();
    }
  });

  it('keeps a real category, trimmed', () => {
    expect(mixCategoryLabel(' Fruity ')).toBe('Fruity');
  });
});

describe('hookahLines', () => {
  it('one line when the hookah is named after its tobacco', () => {
    expect(hookahLines({ hookah: 'Darkblend', tobaccoType: 'darkblend', strengthLabel: 'Standard' })).toEqual(['Darkblend · Standard']);
    expect(hookahLines({ hookah: ' darkblend ', tobaccoType: 'darkblend' })).toEqual(['Darkblend']);
  });
  it('hookah and tobacco apart when they differ', () => {
    expect(hookahLines({ hookah: 'Turbo LED', tobaccoType: 'virginia', strengthLabel: 'Milder' }))
      .toEqual(['Hookah: Turbo LED', 'Tobacco: Virginia · Milder']);
    expect(hookahLines({ hookah: 'Turbo LED' })).toEqual(['Hookah: Turbo LED']);
  });
});
