import { describe, expect, it } from 'vitest';
import { TOBACCO_GUIDE, tobaccoGuide } from '../src/services/tobaccoGuide';

const t = (type: 'virginia' | 'darkblend' | 'cigarleaf' | 'mix', name: string, description: string) => ({ type, name, description });

describe('TOBACCO_GUIDE', () => {
  it('ships the spec copy and badges', () => {
    expect(TOBACCO_GUIDE.virginia).toEqual({ description: 'Light and sweet, the easiest start for first-timers.', badge: 'Light' });
    expect(TOBACCO_GUIDE.mix).toEqual({ description: 'A balanced blend, medium strength.', badge: 'Medium' });
    expect(TOBACCO_GUIDE.darkblend).toEqual({ description: 'Dark-leaf tobacco: strong, rich and long-lasting.', badge: 'Strong' });
    expect(TOBACCO_GUIDE.cigarleaf).toEqual({ description: 'Cigar-leaf tobacco: very strong and dry, for experienced smokers.', badge: 'Very strong' });
  });
});

describe('tobaccoGuide precedence', () => {
  it('a description typed in admin wins', () => {
    expect(tobaccoGuide('virginia', [t('virginia', 'Virginia', 'Our mildest leaf.')]))
      .toEqual({ description: 'Our mildest leaf.', badge: 'Light' });
  });
  it('a description that only repeats the name counts as empty', () => {
    expect(tobaccoGuide('darkblend', [t('darkblend', 'Darkblend', '  dark   BLEND ')]).description)
      .toBe(TOBACCO_GUIDE.darkblend.description);
  });
  it('a blank description, or no tobacco document, falls back to the draft', () => {
    expect(tobaccoGuide('mix', [t('mix', 'Mix', '')]).description).toBe(TOBACCO_GUIDE.mix.description);
    expect(tobaccoGuide('cigarleaf', []).description).toBe(TOBACCO_GUIDE.cigarleaf.description);
  });
  it('looks the document up by type, not id', () => {
    expect(tobaccoGuide('mix', [t('virginia', 'Virginia', 'Our mildest leaf.')]).description).toBe(TOBACCO_GUIDE.mix.description);
  });
});
