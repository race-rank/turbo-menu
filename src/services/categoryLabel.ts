/**
 * The one place a drinks category name becomes display text: the tiles, the
 * sticky picker, section headings, the categories sheet and search labels all
 * go through it. For now it shows the feed's (Romanian) name with spaced
 * hyphens as en dashes; PR 3 swaps in the English labels.
 */
export const categoryLabel = (name: string): string => name.replace(/\s+-\s+/g, ' – ');
