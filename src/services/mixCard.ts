/**
 * The category line on a recommended-mix card. Mixes saved from the admin form
 * without one carry its placeholder ("Category" / "Categorie"), which customers
 * read as a label; those and empty values show nothing.
 */
const PLACEHOLDERS = new Set(['category', 'categorie']);

export const mixCategoryLabel = (category: string | null | undefined): string | null => {
  const trimmed = (category ?? '').trim();
  if (!trimmed || PLACEHOLDERS.has(trimmed.toLowerCase())) return null;
  return trimmed;
};
