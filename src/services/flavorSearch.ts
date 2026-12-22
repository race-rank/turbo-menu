/**
 * Pure flavour search for the hookah builder. Every word of the query must
 * match the flavour's Romanian name or its English name (typed in admin, else
 * the draft), as a substring, or through a small synonym list, so "mint" finds
 * "menta" and "grape" finds "struguri". Case, diacritics and dash style are
 * ignored, as in drinkSearch.
 */
import { normalizeSearch } from './drinkSearch';
import { flavorNameEn } from './flavorNames';

/** Each group's terms stand for each other. Normalised, no diacritics. */
const SYNONYMS: ReadonlyArray<ReadonlyArray<string>> = [
  ['mint', 'menta'],
  ['grape', 'struguri'],
  ['strawberry', 'strawberries', 'capsuni', 'capsune', 'capsuna'],
  ['watermelon', 'pepene rosu'],
  ['peach', 'piersica', 'piersici'],
  ['apple', 'mere', 'mar'],
  ['lemon', 'lamaie'],
  ['orange', 'portocala'],
  ['cherry', 'cirese'],
  ['blueberry', 'afine'],
  ['raspberry', 'zmeura'],
  ['pear', 'pere'],
  ['vanilla', 'vanilie'],
  ['chocolate', 'ciocolata'],
  ['cinnamon', 'scortisoara'],
  ['coconut', 'cocos'],
  ['pineapple', 'ananas'],
  ['melon', 'pepene galben'],
  ['ice', 'cool', 'menta'],
];

/** The synonym terms a query word stands for: it is a term, or the start of one. */
const alternativesFor = (word: string): string[] => {
  const out = new Set<string>();
  for (const group of SYNONYMS) {
    if (group.some((term) => term === word || (word.length >= 3 && term.startsWith(word)))) {
      for (const term of group) out.add(term);
    }
  }
  return [...out];
};

/**
 * Flavours matching every word of the query, in their original order; all of
 * them for a blank query. A word matches as a substring; a synonym only at the
 * start of a word, so "mar" (apple) never finds "caramel".
 */
export const searchFlavors = <T extends { name: string; nameEn?: string }>(
  flavors: ReadonlyArray<T>,
  query: string,
): T[] => {
  const words = normalizeSearch(query).split(' ').filter(Boolean);
  if (words.length === 0) return [...flavors];
  const matchers = words.map((word) => ({ word, alternatives: alternativesFor(word) }));
  return flavors.filter((flavor) => {
    const text = normalizeSearch(`${flavor.name} ${flavorNameEn(flavor) ?? ''}`);
    const padded = ` ${text}`;
    return matchers.every(({ word, alternatives }) =>
      text.includes(word) || alternatives.some((alt) => padded.includes(` ${alt}`)));
  });
};
