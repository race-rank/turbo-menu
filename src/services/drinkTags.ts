/**
 * Small facts shown as pills on a drink: Popular, Alcohol-free and the kind of
 * plant milk. Alcohol-free is a safety claim, so it is a whitelist of
 * categories checked against the live feed (2026-12-22): new or unknown
 * categories never get it. Pure.
 */
import type { Drink } from './drinksFeed';
import { categoryKey } from './categoryLabel';
import { normalizeSearch } from './drinkSearch';

export type DrinkTagKind = 'popular' | 'alcohol-free' | 'plant-milk';
export interface DrinkTag { kind: DrinkTagKind; label: string }

const ALCOHOL_FREE = new Set([
  'coffee', 'coffee-lapte vegetal', 'infuzie ceai', 'limonada', 'mocktails', 'racoritoare', 'smoothies & milkshakes',
].map(categoryKey));
const BEER = categoryKey('Bere');
const PLANT_MILK_CATEGORY = categoryKey('Coffee - Lapte vegetal');

const MILKS: Record<string, string> = { ovaz: 'Oat milk', cocos: 'Coconut milk', migdale: 'Almond milk', soia: 'Soy milk' };
const LV_TYPE = /\blv (ovaz|cocos|migdale|soia)\b/;
const ANY_TYPE = /\b(ovaz|cocos|migdale|soia)\b/;

const plantMilk = (name: string, category: string): string | null => {
  const lv = LV_TYPE.exec(name);
  if (lv) return MILKS[lv[1]];
  if (category !== PLANT_MILK_CATEGORY) return null;
  const any = ANY_TYPE.exec(name);
  return any ? MILKS[any[1]] : 'Plant milk';
};

export const drinkTags = (drink: Drink, { popular = false }: { popular?: boolean } = {}): DrinkTag[] => {
  const category = categoryKey(drink.categoryName);
  const name = normalizeSearch(drink.name);
  const tags: DrinkTag[] = [];
  if (popular) tags.push({ kind: 'popular', label: 'Popular' });
  if (ALCOHOL_FREE.has(category) || (category === BEER && name.includes('0%'))) {
    tags.push({ kind: 'alcohol-free', label: 'Alcohol-free' });
  }
  const milk = plantMilk(name, category);
  if (milk) tags.push({ kind: 'plant-milk', label: milk });
  return tags;
};
