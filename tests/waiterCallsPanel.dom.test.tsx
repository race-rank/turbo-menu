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

const dismissCall = vi.fn().mockResolvedValue(undefined);
let emit: (calls: unknown[]) => void = () => {};
vi.mock('../src/services/waiterCallService', () => ({
  watchAllCalls: (onChange: (c: unknown[]) => void) => { emit = onChange; return () => {}; },
  dismissCall: (...a: unknown[]) => dismissCall(...a),
}));
const { WaiterCallsPanel } = await import('../src/components/admin/WaiterCallsPanel');

afterEach(() => { cleanup(); dismissCall.mockClear(); });

it('renders nothing with no calls, a card per call, and Done dismisses it', async () => {
  const onNewCall = vi.fn();
  const { container } = render(<WaiterCallsPanel onNewCall={onNewCall} />);
  act(() => emit([]));
  expect(container.textContent).toBe('');
  act(() => emit([{ tableId: 'table-4', uid: 'a', createdAt: new Date() }]));
  expect(screen.getByText('Table 4 is calling')).toBeTruthy();
  expect(onNewCall).toHaveBeenCalledTimes(1);
  act(() => emit([
    { tableId: 'table-4', uid: 'a', createdAt: new Date() },
    { tableId: 'bar', uid: 'b', createdAt: new Date() },
  ]));
  expect(screen.getByText('The bar is calling')).toBeTruthy();
  expect(onNewCall).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getAllByRole('button', { name: /done/i })[0]);
  await waitFor(() => expect(dismissCall).toHaveBeenCalledWith('table-4'));
});

it('does not ring for calls already open when the page loads', () => {
  const onNewCall = vi.fn();
  render(<WaiterCallsPanel onNewCall={onNewCall} />);
  act(() => emit([{ tableId: 'table-2', uid: 'a', createdAt: new Date() }]));
  expect(onNewCall).toHaveBeenCalledTimes(0);
});
