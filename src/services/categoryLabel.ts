/**
 * The one place a drinks category name becomes display text: the tiles, the
 * sticky picker, section headings, the categories sheet and search labels all
 * go through it. Known feed (Romanian) names get their English label; an
 * unknown one shows its own name, spaced hyphens as en dashes. Pure.
 */

/**
 * A category name as a lookup key: lowercase, no diacritics, every dash a
 * plain hyphen with no spaces around it, single spaces.
 */
export const categoryKey = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[‐-―−]/g, '-')
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, ' ')
    .trim();

const ENGLISH: Record<string, string> = {
  bere: 'Beer',
  cocktails: 'Cocktails',
  coffee: 'Coffee',
  'coffee-lapte vegetal': 'Coffee · plant milk',
  'infuzie ceai': 'Tea',
  limonada: 'Lemonade',
  mocktails: 'Mocktails',
  racoritoare: 'Soft drinks',
  'shots & others': 'Shots & more',
  'smoothies & milkshakes': 'Smoothies & milkshakes',
  snacks: 'Snacks',
  vin: 'Wine',
  other: 'Other',
};

export const categoryLabel = (name: string): string =>
  ENGLISH[categoryKey(name)] ?? name.replace(/\s+-\s+/g, ' – ');
