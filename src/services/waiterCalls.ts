/**
 * The menu stores where the customer scanned as a pathname ("/table-4") or a
 * ?table= value. The waiterCalls document id is the bare table key, and the
 * security rule accepts only `table-<1..3 digits>` or `bar`, so this must
 * produce exactly that or null. The apps implement the same rule
 * (contract/vectors/webFeatures.json).
 */
export const waiterTableKey = (raw: string | null | undefined): string | null => {
  if (!raw) return null;
  const match = raw.match(/(?:^|\/)(table-\d{1,3}|bar)(?:\/|$)/);
  return match ? match[1] : null;
};
