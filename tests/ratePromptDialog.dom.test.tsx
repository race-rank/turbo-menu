// @vitest-environment jsdom
import './support/animationEvents';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';

// Node's own (flag-gated) Web Storage globals shadow jsdom's and are
// undefined here, so give the window plain in-memory stores.
class MemoryStorage {
  private store = new Map<string, string>();
  getItem(key: string) { return this.store.get(key) ?? null; }
  setItem(key: string, value: string) { this.store.set(key, String(value)); }
  removeItem(key: string) { this.store.delete(key); }
  clear() { this.store.clear(); }
}
for (const name of ['localStorage', 'sessionStorage'] as const) {
  Object.defineProperty(window, name, { value: new MemoryStorage(), configurable: true });
  Object.defineProperty(globalThis, name, { value: window[name], configurable: true });
}

const NOW = Date.now();
const getRecentOrdersForUser = vi.fn();
const rateOrder = vi.fn().mockResolvedValue(undefined);
vi.mock('../src/services/orderService', () => ({ getRecentOrdersForUser: (...a: unknown[]) => getRecentOrdersForUser(...a) }));
vi.mock('../src/services/ratingsService', () => ({ rateOrder: (...a: unknown[]) => rateOrder(...a) }));
vi.mock('../src/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'alice' }, loading: false }) }));
vi.mock('../src/hooks/use-toast', () => ({ toast: vi.fn() }));
const { RatePromptDialog } = await import('../src/components/RatePromptDialog');
const { RATE_PROMPTED_STORAGE_KEY } = await import('../src/services/ratePrompt');

const completed = {
  orderId: 'o1', status: 'completed', createdAt: new Date(NOW - 3_600_000),
  items: [{ comboId: 'c1', comboLabel: 'Darkblend · Mint' }],
};

afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

it('asks about the newest completed order once, and rating it calls rateOrder', async () => {
  getRecentOrdersForUser.mockResolvedValue([completed]);
  render(<RatePromptDialog />);
  expect(await screen.findByText('How was your Darkblend · Mint?')).toBeTruthy();
  expect(JSON.parse(localStorage.getItem(RATE_PROMPTED_STORAGE_KEY)!)).toEqual(['o1']);
  fireEvent.click(screen.getByRole('radio', { name: 'Rate 4 out of 5' }));
  await waitFor(() => expect(rateOrder).toHaveBeenCalledWith('alice', 'o1', 'c1', 'Darkblend · Mint', 4));
  expect(getRecentOrdersForUser).toHaveBeenCalledTimes(1);
  expect(getRecentOrdersForUser).toHaveBeenCalledWith('alice');
});

it('stays closed for an order already prompted', async () => {
  localStorage.setItem(RATE_PROMPTED_STORAGE_KEY, JSON.stringify(['o1']));
  getRecentOrdersForUser.mockResolvedValue([completed]);
  render(<RatePromptDialog />);
  await waitFor(() => expect(getRecentOrdersForUser).toHaveBeenCalled());
  expect(screen.queryByText(/How was your/)).toBeNull();
});

it('stays closed when loading orders fails', async () => {
  getRecentOrdersForUser.mockRejectedValue(new Error('offline'));
  render(<RatePromptDialog />);
  await waitFor(() => expect(getRecentOrdersForUser).toHaveBeenCalled());
  expect(screen.queryByText(/How was your/)).toBeNull();
});

it('skips a newer order it cannot rate and asks about an older one it can', async () => {
  const noCombo = {
    orderId: 'o2', status: 'completed', createdAt: new Date(NOW - 600_000),
    items: [{ name: 'Lemonade' }],
  };
  getRecentOrdersForUser.mockResolvedValue([noCombo, completed]);
  render(<RatePromptDialog />);
  expect(await screen.findByText('How was your Darkblend · Mint?')).toBeTruthy();
  expect(JSON.parse(localStorage.getItem(RATE_PROMPTED_STORAGE_KEY)!)).toEqual(['o1']);
});

it('skips a newer drinks-only order and rates the hookah, not a leading drink', async () => {
  const drinksOnly = {
    orderId: 'o3', status: 'completed', createdAt: new Date(NOW - 300_000),
    items: [{ type: 'drink', comboId: 'drink:1', comboLabel: 'Cola', name: 'Cola' }],
  };
  const drinkFirst = {
    ...completed,
    items: [{ type: 'drink', comboId: 'drink:2', comboLabel: 'Bailey’s Dream' }, { type: 'mix', ...completed.items[0] }],
  };
  getRecentOrdersForUser.mockResolvedValue([drinksOnly, drinkFirst]);
  render(<RatePromptDialog />);
  expect(await screen.findByText('How was your Darkblend · Mint?')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'Rate 5 out of 5' }));
  await waitFor(() => expect(rateOrder).toHaveBeenCalledWith('alice', 'o1', 'c1', 'Darkblend · Mint', 5));
});
