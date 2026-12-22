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
let fail: (error: Error) => void = () => {};
const watchAllCalls = vi.fn((onChange: (c: unknown[]) => void, onError: (e: Error) => void) => {
  emit = onChange; fail = onError; return () => {};
});
vi.mock('../src/services/waiterCallService', () => ({
  watchAllCalls: (...a: [(c: unknown[]) => void, (e: Error) => void]) => watchAllCalls(...a),
  dismissCall: (...a: unknown[]) => dismissCall(...a),
}));
const { WaiterCallsPanel } = await import('../src/components/admin/WaiterCallsPanel');

afterEach(() => { cleanup(); dismissCall.mockClear(); watchAllCalls.mockClear(); });

// What Admin keeps at module scope: the calls already announced in this tab.
const freshSeen = () => ({ current: null as Set<string> | null });
const props = (over: Partial<React.ComponentProps<typeof WaiterCallsPanel>> = {}) => ({
  onNewCall: vi.fn(), onError: vi.fn(), retryToken: 0, seen: freshSeen(), ...over,
});

it('renders nothing with no calls, a card per call, and Done dismisses it', async () => {
  const onNewCall = vi.fn();
  const { container } = render(<WaiterCallsPanel {...props({ onNewCall })} />);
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
  render(<WaiterCallsPanel {...props({ onNewCall })} />);
  act(() => emit([{ tableId: 'table-2', uid: 'a', createdAt: new Date() }]));
  expect(onNewCall).toHaveBeenCalledTimes(0);
});

it('reports a dead listener, resubscribes on retry, and rings once for calls made meanwhile', () => {
  const onNewCall = vi.fn();
  const onError = vi.fn();
  const seen = freshSeen();
  const at = new Date();
  const { rerender } = render(<WaiterCallsPanel {...props({ onNewCall, onError, seen })} />);
  act(() => emit([{ tableId: 'table-2', uid: 'a', createdAt: at }]));
  const error = new Error('permission-denied');
  act(() => fail(error));
  expect(onError).toHaveBeenCalledWith(error);
  expect(watchAllCalls).toHaveBeenCalledTimes(1);

  rerender(<WaiterCallsPanel {...props({ onNewCall, onError, seen, retryToken: 1 })} />);
  expect(watchAllCalls).toHaveBeenCalledTimes(2);
  act(() => emit([
    { tableId: 'table-2', uid: 'a', createdAt: at },
    { tableId: 'table-5', uid: 'b', createdAt: new Date(at.getTime() + 1000) },
    { tableId: 'bar', uid: 'c', createdAt: new Date(at.getTime() + 2000) },
  ]));
  expect(onNewCall).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Table 5 is calling')).toBeTruthy();
});

it('is titled "Shisha master calls"', () => {
  render(<WaiterCallsPanel {...props()} />);
  act(() => emit([{ tableId: 'table-4', uid: 'a', createdAt: new Date() }]));
  expect(screen.getByRole('heading', { name: 'Shisha master calls' })).toBeTruthy();
  expect(screen.getByRole('region', { name: 'Shisha master calls' })).toBeTruthy();
});
