export const RATE_PROMPT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
export const RATE_PROMPTED_STORAGE_KEY = 'turbo-rate-prompted';
export const MAX_PROMPTED_IDS = 20;

export interface RatePromptCandidate {
  orderId: string;
  status: string;
  rating?: number;
  /** Order time, epoch ms. */
  createdAtMs?: number;
}

/** Newest completed, unrated order no older than the window and never prompted. */
export const pickRatePromptOrder = (
  orders: RatePromptCandidate[],
  promptedIds: string[],
  nowMs: number,
): string | null => {
  const eligible = orders.filter((o) =>
    o.status === 'completed'
    && o.rating == null
    && typeof o.createdAtMs === 'number'
    && nowMs - o.createdAtMs <= RATE_PROMPT_WINDOW_MS
    && !promptedIds.includes(o.orderId));
  eligible.sort((a, b) => (b.createdAtMs as number) - (a.createdAtMs as number));
  return eligible[0]?.orderId ?? null;
};

export const rememberPrompted = (ids: string[], orderId: string): string[] =>
  (ids.includes(orderId) ? ids : [...ids, orderId]).slice(-MAX_PROMPTED_IDS);

export const readPrompted = (): string[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(RATE_PROMPTED_STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

export const writePrompted = (ids: string[]): void => {
  try {
    localStorage.setItem(RATE_PROMPTED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Private mode: the prompt may repeat next visit, which is harmless.
  }
};
