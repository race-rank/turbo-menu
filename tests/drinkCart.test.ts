import { describe, expect, it } from 'vitest';
import { drinkCartItem, drinkComboId, formatLei, ratedItemOf } from '../src/services/drinkCart';
import type { Drink } from '../src/services/drinksFeed';

const drink: Drink = {
  productId: 27068, name: 'Bailey’s Dream', description: 'x', priceLei: 32,
  image: { src: 'https://turbolife.ro/a-300x300.png', srcSet: 'https://turbolife.ro/a.png 1254w' },
  categoryId: 372, categoryName: 'Cocktails', nutrition: [],
};

describe('drinkCartItem', () => {
  it('builds a cart item keyed by product id', () => {
    expect(drinkComboId(27068)).toBe('drink:27068');
    expect(drinkCartItem(drink, '/table-7')).toEqual({
      id: 'drink:27068', comboId: 'drink:27068', type: 'drink', productId: 27068,
      name: 'Bailey’s Dream', comboLabel: 'Bailey’s Dream', price: 32,
      image: 'https://turbolife.ro/a-300x300.png', table: '/table-7',
    });
  });

  it('uses an empty image when the drink has none', () => {
    expect(drinkCartItem({ ...drink, image: null }, '/table-7').image).toBe('');
  });
});

describe('ratedItemOf', () => {
  const d = { type: 'drink', comboId: 'drink:1' };
  const h = { type: 'mix', comboId: 'mix:a' };
  it('skips a leading drink', () => {
    expect(ratedItemOf([d, h])).toBe(h);
  });
  it('is undefined for drinks only, no items, or no comboId', () => {
    expect(ratedItemOf([d, d])).toBeUndefined();
    expect(ratedItemOf(undefined)).toBeUndefined();
    expect(ratedItemOf([{ type: 'custom' }])).toBeUndefined();
  });
  it('treats an item with no type as a hookah (old orders)', () => {
    const old = { comboId: 'custom:x' };
    expect(ratedItemOf([old])).toBe(old);
  });
});

describe('formatLei', () => {
  it('drops decimals for whole prices, else two with a comma', () => {
    expect(formatLei(32)).toBe('32 Lei');
    expect(formatLei(12.5)).toBe('12,50 Lei');
    expect(formatLei(0)).toBe('0 Lei');
  });
});
