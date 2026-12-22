import { describe, expect, it } from 'vitest';
import { FLAVOR_NAMES_EN, comboLabelEn, flavorLabels, flavorNameEn, flavorKey, flavorLineEn } from '../src/services/flavorNames';
import { CURRENT_FLAVOR_NAMES } from './fixtures/flavorNames2026-12';

describe('flavorKey', () => {
  it('trims, collapses spaces, lowercases and strips diacritics', () => {
    expect(flavorKey('  Ceai   roșu ')).toBe('ceai rosu');
    expect(flavorKey('Coacăze')).toBe('coacaze');
  });
});

describe('FLAVOR_NAMES_EN', () => {
  it('has a draft English name for every current flavour', () => {
    expect(CURRENT_FLAVOR_NAMES).toHaveLength(121);
    const missing = CURRENT_FLAVOR_NAMES.filter((name) => !FLAVOR_NAMES_EN[flavorKey(name)]);
    expect(missing).toEqual([]);
  });

  it('only has normalised keys', () => {
    for (const key of Object.keys(FLAVOR_NAMES_EN)) expect(flavorKey(key)).toBe(key);
  });

  it('keeps brand and English names as they are', () => {
    for (const name of ['Love66', 'Lady Killer', 'Code Red', 'Pinkman', 'Rocketman', 'Skittles', 'Kinder Bueno', 'Jager', 'Carribean Rum']) {
      expect(flavorNameEn({ name })).toBe(name);
    }
  });

  it('uses natural English', () => {
    expect(flavorNameEn({ name: 'Fructul dragonului' })).toBe('Dragon fruit');
    expect(flavorNameEn({ name: 'Soc' })).toBe('Elderflower');
    expect(flavorNameEn({ name: 'Coacăze' })).toBe('Blackcurrant');
    expect(flavorNameEn({ name: 'Iaurt de capsune' })).toBe('Strawberry yogurt');
  });
});

describe('flavorNameEn precedence', () => {
  it('an English name typed in admin wins over the draft', () => {
    expect(flavorNameEn({ name: 'Soc', nameEn: '  Elder blossom ' })).toBe('Elder blossom');
  });
  it('a blank admin value falls back to the draft', () => {
    expect(flavorNameEn({ name: 'Soc', nameEn: '   ' })).toBe('Elderflower');
  });
  it('no admin value and no draft gives nothing', () => {
    expect(flavorNameEn({ name: 'Something new' })).toBeUndefined();
  });
});

describe('flavorLabels', () => {
  it('English first, the Romanian name second', () => {
    expect(flavorLabels({ name: 'Cereale cu lapte' })).toEqual({ primary: 'Cereal with milk', secondary: 'Cereale cu lapte' });
  });
  it('no second line when the names are the same', () => {
    expect(flavorLabels({ name: 'Mango ' })).toEqual({ primary: 'Mango' });
  });
  it('the Romanian name alone when there is no English', () => {
    expect(flavorLabels({ name: ' Something new ' })).toEqual({ primary: 'Something new' });
  });
});

describe('flavorLineEn', () => {
  it('translates the name and keeps the share', () => {
    expect(flavorLineEn('Pere 50%')).toBe('Pear 50%');
    expect(flavorLineEn('Ceai roșu')).toBe('Red tea');
    expect(flavorLineEn('Lady Killer 40%')).toBe('Lady Killer 40%');
    expect(flavorLineEn('Something new 30%')).toBe('Something new 30%');
  });
  it('keeps the Mix hookah tobacco tag', () => {
    expect(flavorLineEn('Pepene rosu (Virginia) 30%')).toBe('Watermelon (Virginia) 30%');
    expect(flavorLineEn('Lamaie (Darkblend)')).toBe('Lemon (Darkblend)');
    expect(flavorLineEn('Ice (20%)')).toBe('Ice (20%)');
  });
});

describe('comboLabelEn', () => {
  it('translates each flavour after the hookah name', () => {
    expect(comboLabelEn('Mix · Cane Mint (Darkblend) 40%, Pepene rosu (Virginia) 30%, Lamaie (Virginia) 30%'))
      .toBe('Mix · Cane Mint (Darkblend) 40%, Watermelon (Virginia) 30%, Lemon (Virginia) 30%');
    expect(comboLabelEn('Virginia · Pere')).toBe('Virginia · Pear');
  });
  it('leaves labels without flavours alone', () => {
    expect(comboLabelEn('Turbo Mix')).toBe('Turbo Mix');
    expect(comboLabelEn('Custom Mix')).toBe('Custom Mix');
  });
});
