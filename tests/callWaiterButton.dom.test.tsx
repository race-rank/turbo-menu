// @vitest-environment jsdom
import './support/animationEvents';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

const callWaiter = vi.fn();
let emit: (open: boolean) => void = () => {};
vi.mock('../src/services/waiterCallService', () => ({
  callWaiter: (...a: unknown[]) => callWaiter(...a),
  watchTableCall: (_t: string, onChange: (open: boolean) => void) => { emit = onChange; return () => {}; },
}));
vi.mock('../src/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'alice' } }) }));
vi.mock('../src/contexts/TableContext', () => ({ useTable: () => ({ table: null }) }));
vi.mock('../src/hooks/use-toast', () => ({ toast: vi.fn() }));
const { CallWaiterButton } = await import('../src/components/CallWaiterButton');

afterEach(() => { cleanup(); localStorage.clear(); callWaiter.mockReset(); });

it('is hidden without a scanned table', () => {
  render(<CallWaiterButton />);
  expect(screen.queryByRole('button', { name: /call waiter/i })).toBeNull();
});

it('calls for the stored table and shows the open state until staff clear it', async () => {
  localStorage.setItem('turbo-table', '/table-4');
  callWaiter.mockResolvedValue(undefined);
  render(<CallWaiterButton />);
  fireEvent.click(screen.getByRole('button', { name: /call waiter/i }));
  await waitFor(() => expect(callWaiter).toHaveBeenCalledWith('table-4', 'alice'));
  act(() => emit(true));
  expect((screen.getByRole('button', { name: /waiter is on the way/i }) as HTMLButtonElement).disabled).toBe(true);
  act(() => emit(false));
  expect((screen.getByRole('button', { name: /call waiter/i }) as HTMLButtonElement).disabled).toBe(false);
});

it('shows an error toast and stays usable when the call fails', async () => {
  localStorage.setItem('turbo-table', '/bar');
  callWaiter.mockRejectedValue(new Error('offline'));
  const { toast } = await import('../src/hooks/use-toast');
  render(<CallWaiterButton />);
  fireEvent.click(screen.getByRole('button', { name: /call waiter/i }));
  await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({
    title: 'Could not call the waiter. Please try again.' })));
  expect((screen.getByRole('button', { name: /call waiter/i }) as HTMLButtonElement).disabled).toBe(false);
});
