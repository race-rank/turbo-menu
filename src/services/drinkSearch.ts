/**
 * Pure drinks search: every word of the query must appear (as a substring)
 * in the drink's name, description, feed category name or category label.
 * Case, diacritics, dash style and apostrophes are ignored. Pure.
 */
import type { Drink } from './drinksFeed';
import type { DrinksMenu } from './drinksService';
import { categoryLabel } from './categoryLabel';

/** Lowercase, no diacritics (ă â î ș ț ş ţ ä …), all dashes "-", no apostrophes. */
export const normalizeSearch = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[‐-―−]/g, '-')
    .replace(/['’‘`´]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const haystack = (drink: Drink) =>
  normalizeSearch(`${drink.name} ${drink.description} ${drink.categoryName} ${categoryLabel(drink.categoryName)}`);

/** Matching drinks in menu order; [] for a blank query or no menu. */
export const searchDrinks = (menu: Pick<DrinksMenu, 'categories'> | null | undefined, query: string): Drink[] => {
  const words = normalizeSearch(query).split(' ').filter(Boolean);
  if (!menu || words.length === 0) return [];
  const out: Drink[] = [];
  for (const category of menu.categories) {
    for (const drink of category.drinks) {
      const text = haystack(drink);
      if (words.every((w) => text.includes(w))) out.push(drink);
    }
  }
  return out;
};
