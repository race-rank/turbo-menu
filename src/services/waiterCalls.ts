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

/**
 * A call older than this counts as finished: the customer sees the button
 * again, and the rules let anyone signed in delete the stale document so a new
 * call can be made (firestore.rules, match /waiterCalls).
 */
export const CALL_TTL_MS = 20 * 60_000;

export const isCallExpired = (createdAt: Date, now: number): boolean =>
  now - createdAt.getTime() > CALL_TTL_MS;

export const calledAgo = (createdAt: Date, now: number): string => {
  const minutes = Math.floor(Math.max(0, now - createdAt.getTime()) / 60_000);
  return minutes === 0 ? 'Called just now' : `Called ${minutes} min ago`;
};

/** "table 5" or "the bar", for "The shisha master is coming to …". */
export const shishaTableLabel = (tableId: string): string =>
  tableId === 'bar' ? 'the bar' : `table ${tableId.replace('table-', '')}`;
