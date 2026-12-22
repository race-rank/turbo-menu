import { describe, expect, it } from 'vitest';
import products from './fixtures/storeApiProducts.json';
import categories from './fixtures/storeApiCategories.json';
import {
  OTHER_CATEGORY, cleanFeedText, groupDrinks, parseStoreCategories, parseStoreProduct, type Drink,
} from '../src/services/drinksFeed';

const byId = (id: number) => (products as Array<{ id: number }>).find((p) => p.id === id)!;

describe('cleanFeedText', () => {
  it('decodes numeric and named entities', () => {
    expect(cleanFeedText('Bailey&#8217;s Dream')).toBe('Bailey’s Dream');
    expect(cleanFeedText('Purcari Nocturne &#8211; Rose')).toBe('Purcari Nocturne – Rose');
    expect(cleanFeedText('Shots &amp; others')).toBe('Shots & others');
    expect(cleanFeedText('&#x41;&lt;b&gt;&quot;&apos;&hellip;')).toBe('A<b>"\'…');
  });

  it('strips tags and collapses whitespace', () => {
    expect(cleanFeedText('<p>lapte*,  frisca*</p>\n<p>x</p>')).toBe('lapte*, frisca* x');
  });

  it('leaves unknown named entities and handles empty input', () => {
    expect(cleanFeedText('a &bogus; b')).toBe('a &bogus; b');
    expect(cleanFeedText(null)).toBe('');
    expect(cleanFeedText(undefined)).toBe('');
    expect(cleanFeedText('&nbsp;x&nbsp;')).toBe('x');
  });

  it('does not turn decoded entities into tags', () => {
    expect(cleanFeedText('&lt;script&gt;alert(1)&lt;/script&gt;')).toBe('<script>alert(1)</script>');
  });
});

describe('parseStoreProduct', () => {
  it('parses a full product', () => {
    const d = parseStoreProduct(byId(27068))!;
    expect(d.productId).toBe(27068);
    expect(d.name).toBe('Bailey’s Dream');
    expect(d.description).toBe('Bailey’s, vodka, banuti de ciocolata*, sirop de alune prajite*');
    expect(d.priceLei).toBe(32);
    expect(d.image?.src).toBe('https://turbolife.ro/wp-content/uploads/2026/12/Winter-Edition-Coffee-Martini-300x300.png');
    expect(d.image?.srcSet).toContain('1254w');
    expect(d.categoryId).toBe(372);
    expect(d.categoryName).toBe('Cocktails');
  });

  it('decodes the category name and keeps nutrition rows', () => {
    const d = parseStoreProduct(byId(27041))!;
    expect(d.categoryName).toBe('Smoothies & Milkshakes');
    expect(d.nutrition.length).toBeGreaterThan(0);
    expect(d.nutrition[0]).toEqual({ name: 'Grăsimi', value: expect.any(String) });
    expect(d.nutrition.find((n) => n.name === 'Acizi organici')?.value).toBe('0 g');
  });

  it('handles a product with no image', () => {
    const d = parseStoreProduct(byId(23488))!;
    expect(d.image).toBeNull();
    expect(d.name).toBe('Purcari Nocturne – Rose (750 ml)');
    expect(d.priceLei).toBe(120);
    expect(d.description).toBe('');
  });

  it('puts a product with no category in Other', () => {
    const d = parseStoreProduct(byId(15488))!;
    expect(d.categoryId).toBe(0);
    expect(d.categoryName).toBe('Other');
  });

  it('rejects a non-numeric, negative or zero price, no id, no name', () => {
    const base = byId(27068) as Record<string, unknown>;
    expect(parseStoreProduct({ ...base, prices: { price: 'abc', currency_minor_unit: 2 } })).toBeNull();
    expect(parseStoreProduct({ ...base, prices: { price: '-100', currency_minor_unit: 2 } })).toBeNull();
    expect(parseStoreProduct({ ...base, prices: { price: '0', currency_minor_unit: 2 } })).toBeNull();
    expect(parseStoreProduct({ ...base, prices: undefined })).toBeNull();
    expect(parseStoreProduct({ ...base, id: undefined })).toBeNull();
    expect(parseStoreProduct({ ...base, name: '  ' })).toBeNull();
    expect(parseStoreProduct(null)).toBeNull();
    expect(parseStoreProduct('x')).toBeNull();
  });

  it('honours currency_minor_unit and defaults it to 2', () => {
    const base = byId(27068) as Record<string, unknown>;
    expect(parseStoreProduct({ ...base, prices: { price: '325', currency_minor_unit: 1 } })!.priceLei).toBe(32.5);
    expect(parseStoreProduct({ ...base, prices: { price: '1550' } })!.priceLei).toBe(15.5);
  });

  it('rejects non-https images', () => {
    const base = byId(27068) as Record<string, unknown>;
    const d = parseStoreProduct({ ...base, images: [{ thumbnail: 'http://turbolife.ro/a.png', srcset: '' }] })!;
    expect(d.image).toBeNull();
    const js = parseStoreProduct({ ...base, images: [{ thumbnail: 'javascript:alert(1)' }] })!;
    expect(js.image).toBeNull();
  });

  it('skips empty nutrition terms', () => {
    const base = byId(27068) as Record<string, unknown>;
    const d = parseStoreProduct({
      ...base,
      attributes: [{ name: 'Glucide', terms: [] }, { name: 'Sare', terms: [{ name: '' }] }, { name: 'Zahăr', terms: [{ name: '1 g' }] }],
    })!;
    expect(d.nutrition).toEqual([{ name: 'Zahăr', value: '1 g' }]);
  });
});

describe('parseStoreCategories', () => {
  it('cleans names and skips bad entries', () => {
    const cats = parseStoreCategories(categories);
    expect(cats.find((c) => c.id === 378)?.name).toBe('Shots & others');
    expect(parseStoreCategories([{ id: 'x', name: 'a' }, { id: 1 }, null, { id: 2, name: 'B' }])).toEqual([{ id: 2, name: 'B' }]);
    expect(parseStoreCategories('nope')).toEqual([]);
  });
});

describe('groupDrinks', () => {
  const drink = (productId: number, name: string, categoryId: number, categoryName = 'x'): Drink => ({
    productId, name, description: '', priceLei: 10, image: null, categoryId, categoryName, nutrition: [],
  });

  it('hides empty categories, sorts with ro collation, puts Other last', () => {
    const cats = parseStoreCategories(categories);
    const grouped = groupDrinks([
      drink(1, 'Pepsi', 367), drink(2, 'Cola', 367), drink(3, 'Mojito', 372),
      drink(4, 'Matcha', 0, 'Other'), drink(5, 'Ursus', 368), drink(6, 'Stray', 9999, 'Lost'),
    ], cats);
    expect(grouped.map((c) => c.name)).toEqual(['Bere', 'Cocktails', 'Răcoritoare', 'Other']);
    expect(grouped[2].drinks.map((d) => d.name)).toEqual(['Cola', 'Pepsi']);
    expect(grouped[3].id).toBe(OTHER_CATEGORY.id);
    expect(grouped[3].drinks.map((d) => d.productId)).toEqual([4, 6]);
  });

  it('sorts ă as its own letter after a (ro collation)', () => {
    // Root collation would put Răcoritoare before Razz (ă ~ a); Romanian puts it after.
    const grouped = groupDrinks(
      [drink(1, 'a', 1), drink(2, 'b', 2), drink(3, 'c', 3)],
      [{ id: 1, name: 'Rbc' }, { id: 2, name: 'Răcoritoare' }, { id: 3, name: 'Razz' }],
    );
    expect(grouped.map((c) => c.name)).toEqual(['Razz', 'Răcoritoare', 'Rbc']);
  });

  it('prefers the categories-endpoint name', () => {
    const grouped = groupDrinks([drink(1, 'a', 5, 'Old name')], [{ id: 5, name: 'New name' }]);
    expect(grouped).toEqual([{ id: 5, name: 'New name', drinks: [drink(1, 'a', 5, 'Old name')] }]);
  });

  it('works on the fixture', () => {
    const drinks = (products as unknown[]).map(parseStoreProduct).filter((d): d is Drink => d !== null);
    const grouped = groupDrinks(drinks, parseStoreCategories(categories));
    expect(grouped.map((c) => c.name)).toEqual(['Cocktails', 'Smoothies & Milkshakes', 'Vin', 'Other']);
  });
});
