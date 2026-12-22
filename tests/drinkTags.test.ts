import { describe, expect, it } from 'vitest';
import type { Drink } from '../src/services/drinksFeed';
import { drinkTags } from '../src/services/drinkTags';

const drink = (name: string, categoryName: string): Drink => ({
  productId: 1, name, description: '', priceLei: 10, image: null, categoryId: 5, categoryName, nutrition: [],
});
const labels = (name: string, categoryName: string, popular = false) =>
  drinkTags(drink(name, categoryName), { popular }).map((t) => t.label);

describe('drinkTags: alcohol-free', () => {
  it.each([
    'Coffee', 'Coffee - Lapte vegetal', 'Infuzie ceai', 'Limonada', 'Mocktails', 'Răcoritoare', 'Smoothies & Milkshakes',
  ])('%s is alcohol-free', (category) => {
    expect(labels('Some drink', category)).toContain('Alcohol-free');
  });

  it.each(['Cocktails', 'Shots & others', 'Vin', 'Snacks', 'Other', 'Bere', 'Ceaiuri noi', ''])(
    '%s never is', (category) => {
      expect(labels('Some drink', category)).not.toContain('Alcohol-free');
    },
  );

  it('compares category names without dashes, diacritics or case mattering', () => {
    expect(labels('Cola', 'Racoritoare')).toEqual(['Alcohol-free']);
    expect(labels('Latte', 'Coffee – Lapte vegetal')).toContain('Alcohol-free');
    expect(labels('Smoothie', 'smoothies & milkshakes')).toEqual(['Alcohol-free']);
  });

  it('a beer is alcohol-free only when its name has "0%"', () => {
    expect(labels('Carlsberg 0% (330 ml)', 'Bere')).toEqual(['Alcohol-free']);
    expect(labels('Guinness (440 ml)', 'Bere')).toEqual([]);
    expect(labels('Something 0%', 'Cocktails')).toEqual([]);
  });

  it('look-alikes in safe categories stay alcohol-free (ginger beer, curacao syrup)', () => {
    expect(labels('Limonada cu bere de ghimbir', 'Limonada')).toEqual(['Alcohol-free']);
    expect(labels('Mocktail cu sirop blue curacao', 'Mocktails')).toEqual(['Alcohol-free']);
  });
});

describe('drinkTags: plant milk', () => {
  it('names the type from "LV <type>"', () => {
    expect(labels('Cortado – LV Ovaz', 'Coffee')).toEqual(['Alcohol-free', 'Oat milk']);
    expect(labels('Latte LV Ovăz', 'Coffee')).toContain('Oat milk');
    expect(labels('Latte LV Cocos', 'Coffee')).toContain('Coconut milk');
    expect(labels('Flat white LV Migdale', 'Coffee')).toContain('Almond milk');
    expect(labels('Cappuccino lv soia', 'Coffee')).toContain('Soy milk');
  });

  it('the plant milk category always gets it, typed when the name says so', () => {
    expect(labels('Cappuccino Ovaz', 'Coffee - Lapte vegetal')).toEqual(['Alcohol-free', 'Oat milk']);
    expect(labels('Cappuccino', 'Coffee - Lapte vegetal')).toEqual(['Alcohol-free', 'Plant milk']);
  });

  it('needs the category or "LV <type>"', () => {
    expect(labels('Cappuccino', 'Coffee')).toEqual(['Alcohol-free']);
    expect(labels('LV', 'Coffee')).toEqual(['Alcohol-free']);
    expect(labels('Cocos Colada', 'Cocktails')).toEqual([]);
  });
});

describe('drinkTags: popular', () => {
  it('comes first when the drink is popular', () => {
    expect(labels('Cola', 'Răcoritoare', true)).toEqual(['Popular', 'Alcohol-free']);
    expect(labels('Negroni', 'Cocktails', true)).toEqual(['Popular']);
  });

  it('is off by default', () => {
    expect(drinkTags(drink('Negroni', 'Cocktails'))).toEqual([]);
  });

  it('gives each tag a kind', () => {
    expect(drinkTags(drink('Latte LV Soia', 'Coffee'), { popular: true }).map((t) => t.kind)).toEqual(['popular', 'alcohol-free', 'plant-milk']);
  });
});
