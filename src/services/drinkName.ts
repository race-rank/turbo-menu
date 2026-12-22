/**
 * Splits the size turbolife.ro writes into drink names ("Guinness (440 ml)",
 * "Corona (330ml)", "Holsten Weizen (500 ml) – Nefiltrata") out of the name,
 * so a row can show the whole name and the size on its own line. Pure.
 */

const UNIT = '(?:ml|cl|l|g|kg|buc)';
const AMOUNT = `\\d+(?:[.,]\\d+)?\\s*${UNIT}`;
/** "(440 ml)", "( 4 buc)", "(120g + 80g)" anywhere in the name. */
const IN_PARENS = new RegExp(`\\(\\s*(${AMOUNT}(?:\\s*\\+\\s*${AMOUNT})*)\\s*\\)`, 'gi');
/** A bare trailing "150 ml" or "0,5 l". */
const TRAILING = new RegExp(`\\s(${AMOUNT})$`, 'i');

/** "120g + 80g" → "120 g + 80 g". */
const tidySize = (size: string) =>
  size
    .replace(new RegExp(`(\\d)\\s*(${UNIT})\\b`, 'gi'), '$1 $2')
    .replace(/\s*\+\s*/g, ' + ')
    .trim();

const tidyTitle = (title: string) => title.replace(/\s+/g, ' ').replace(/\s+[–-]\s*$/, '').trim();

export interface DrinkNameParts {
  /** The name without its size. */
  title: string;
  /** e.g. "440 ml"; '' when the name has none. */
  size: string;
}

export const splitDrinkSize = (name: string): DrinkNameParts => {
  const matches = [...name.matchAll(IN_PARENS)];
  const last = matches[matches.length - 1];
  if (last && last.index !== undefined) {
    const title = tidyTitle(`${name.slice(0, last.index)} ${name.slice(last.index + last[0].length)}`);
    if (title) return { title, size: tidySize(last[1]) };
    return { title: name, size: '' };
  }
  const trailing = name.match(TRAILING);
  if (trailing && trailing.index !== undefined) {
    const title = tidyTitle(name.slice(0, trailing.index));
    if (title) return { title, size: tidySize(trailing[1]) };
  }
  return { title: name, size: '' };
};
