import { describe, expect, it } from 'vitest';
import type { Drink } from '../src/services/drinksFeed';
import type { DrinksMenu } from '../src/services/drinksService';
import { normalizeSearch, searchDrinks } from '../src/services/drinkSearch';
import { categoryLabel } from '../src/services/categoryLabel';

const drink = (productId: number, name: string, categoryName: string, description = ''): Drink => ({
  productId, name, description, priceLei: 10, image: null, categoryId: productId * 10, categoryName, nutrition: [],
});
const MENU: DrinksMenu = {
  fetchedAtMs: 1,
  categories: [
    { id: 1, name: 'Bere', drinks: [drink(1, 'Guinness (440 ml)', 'Bere'), drink(2, 'Carlsberg 0% (330 ml)', 'Bere')] },
    { id: 2, name: 'Coffee - Lapte vegetal', drinks: [drink(3, 'Cortado – LV Ovaz', 'Coffee - Lapte vegetal')] },
    { id: 3, name: 'Limonada', drinks: [drink(4, 'Limonada Clasica', 'Limonada', 'lamaie, menta si ghimbir')] },
    { id: 4, name: 'Răcoritoare', drinks: [drink(5, 'Aqua Carpatica Plata (750 ml)', 'Răcoritoare'), drink(6, 'Pepsi Max (250 ml)', 'Răcoritoare')] },
    { id: 5, name: 'Cocktails', drinks: [drink(7, 'Jäger-Cola', 'Cocktails'), drink(8, 'Hendrick’s Tonic', 'Cocktails')] },
  ],
};
const names = (q: string) => searchDrinks(MENU, q).map((d) => d.name);

describe('categoryLabel', () => {
  it('gives every known feed category its English label', () => {
    const table: Array<[string, string]> = [
      ['Bere', 'Beer'],
      ['Cocktails', 'Cocktails'],
      ['Coffee', 'Coffee'],
      ['Coffee - Lapte vegetal', 'Coffee · plant milk'],
      ['Infuzie ceai', 'Tea'],
      ['Limonada', 'Lemonade'],
      ['Mocktails', 'Mocktails'],
      ['Răcoritoare', 'Soft drinks'],
      ['Shots & others', 'Shots & more'],
      ['Smoothies & Milkshakes', 'Smoothies & milkshakes'],
      ['Snacks', 'Snacks'],
      ['Vin', 'Wine'],
      ['Other', 'Other'],
    ];
    for (const [ro, en] of table) expect(categoryLabel(ro)).toBe(en);
  });

  it('matches whatever the dash, diacritics, case or spacing', () => {
    expect(categoryLabel('Coffee – Lapte vegetal')).toBe('Coffee · plant milk');
    expect(categoryLabel('Coffee-Lapte Vegetal')).toBe('Coffee · plant milk');
    expect(categoryLabel('Racoritoare')).toBe('Soft drinks');
    expect(categoryLabel(' răcoritoare ')).toBe('Soft drinks');
    expect(categoryLabel('Răcoritoare')).toBe('Soft drinks');
  });

  it('shows an unknown category by its own name, spaced hyphens as en dashes', () => {
    expect(categoryLabel('Jäger-Cola')).toBe('Jäger-Cola');
    expect(categoryLabel('Ceaiuri - reci')).toBe('Ceaiuri – reci');
    expect(categoryLabel('Popular')).toBe('Popular');
  });
});

describe('normalizeSearch', () => {
  it('lowercases, drops diacritics and unifies dashes, drops apostrophes', () => {
    expect(normalizeSearch('Răcoritoare ȘȚ şţ Î Â')).toBe('racoritoare st st i a');
    expect(normalizeSearch('Cortado – LV')).toBe('cortado - lv');
    expect(normalizeSearch('Hendrick’s')).toBe('hendricks');
    expect(normalizeSearch("Bailey's")).toBe('baileys');
    expect(normalizeSearch('Jäger')).toBe('jager');
  });
});

describe('searchDrinks', () => {
  it('returns nothing for a blank query', () => {
    expect(names('')).toEqual([]);
    expect(names('   ')).toEqual([]);
  });

  it('matches name substrings, ignoring case and diacritics', () => {
    expect(names('guin')).toEqual(['Guinness (440 ml)']);
    expect(names('JAGER')).toEqual(['Jäger-Cola']);
    expect(names('hendricks')).toEqual(['Hendrick’s Tonic']);
    expect(names("hendrick's")).toEqual(['Hendrick’s Tonic']);
  });

  it('matches the description', () => {
    expect(names('ghimbir')).toEqual(['Limonada Clasica']);
  });

  it('matches the category name, with or without diacritics', () => {
    expect(names('racoritoare')).toEqual(['Aqua Carpatica Plata (750 ml)', 'Pepsi Max (250 ml)']);
    expect(names('răcoritoare')).toHaveLength(2);
    expect(names('lapte vegetal')).toEqual(['Cortado – LV Ovaz']);
  });

  it('matches the English category label too', () => {
    expect(names('soft drinks')).toEqual(['Aqua Carpatica Plata (750 ml)', 'Pepsi Max (250 ml)']);
    expect(names('plant milk')).toEqual(['Cortado – LV Ovaz']);
    expect(names('beer')).toEqual(['Guinness (440 ml)', 'Carlsberg 0% (330 ml)']);
    expect(names('beer 0%')).toEqual(['Carlsberg 0% (330 ml)']);
    expect(names('lemonade')).toEqual(['Limonada Clasica']);
  });

  it('needs every word to match somewhere (AND)', () => {
    expect(names('bere 0%')).toEqual(['Carlsberg 0% (330 ml)']);
    expect(names('cortado ovaz')).toEqual(['Cortado – LV Ovaz']);
    expect(names('cortado cola')).toEqual([]);
  });

  it('keeps menu order', () => {
    expect(names('a')).toEqual(MENU.categories.flatMap((c) => c.drinks).filter((d) => /a/i.test(`${d.name} ${d.description} ${d.categoryName}`)).map((d) => d.name));
  });

  it('copes with no menu', () => {
    expect(searchDrinks(null, 'cola')).toEqual([]);
  });
});
