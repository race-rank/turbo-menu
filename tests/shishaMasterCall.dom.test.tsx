// @vitest-environment jsdom
import './support/animationEvents';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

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

type Call = { uid: string; createdAt: Date } | null;
const callWaiter = vi.fn();
const dismissCall = vi.fn();
const getTableCall = vi.fn();
const watchTableCall = vi.fn();
let emit: (call: Call) => void = () => {};
vi.mock('../src/services/waiterCallService', () => ({
  callWaiter: (...a: unknown[]) => callWaiter(...a),
  dismissCall: (...a: unknown[]) => dismissCall(...a),
  getTableCall: (...a: unknown[]) => getTableCall(...a),
  watchTableCall: (tableId: string, onChange: (c: Call) => void) => {
    watchTableCall(tableId);
    emit = onChange;
    return () => {};
  },
}));
const auth = { user: { uid: 'alice' } as { uid: string } | null };
vi.mock('../src/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../src/contexts/TableContext', () => ({ useTable: () => ({ table: null }) }));
vi.mock('../src/hooks/use-toast', () => ({ toast: vi.fn() }));

const { ShishaMasterCallProvider, useShishaMenuPresence } = await import('../src/contexts/ShishaMasterCallContext');
const { ShishaMasterCall } = await import('../src/components/ShishaMasterCall');
const { toast } = await import('../src/hooks/use-toast');

const Menu = () => {
  useShishaMenuPresence();
  return (
    <>
      <div data-testid="card"><ShishaMasterCall variant="card" /></div>
      <div data-testid="bar"><ShishaMasterCall variant="compact" /></div>
    </>
  );
};
const renderMenu = ({ menu = true } = {}) => render(
  <ShishaMasterCallProvider>
    {menu && <Menu />}
    <div data-testid="tracker"><ShishaMasterCall variant="inline" /></div>
  </ShishaMasterCallProvider>,
);
const place = (id: 'card' | 'bar' | 'tracker') => within(screen.getByTestId(id));
const callButtons = () => screen.getAllByRole('button', { name: 'Call the shisha master' }) as HTMLButtonElement[];
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);
const COMING = 'The shisha master is coming to table 5';

beforeEach(() => {
  auth.user = { uid: 'alice' };
  localStorage.setItem('turbo-table', '/table-5');
  callWaiter.mockResolvedValue(undefined);
  dismissCall.mockResolvedValue(undefined);
  getTableCall.mockResolvedValue(null);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  for (const f of [callWaiter, dismissCall, getTableCall, watchTableCall]) f.mockReset();
  vi.mocked(toast).mockClear();
  emit = () => {};
});

it('shows the help card, the bar button and the tracker line while the menu is open', () => {
  renderMenu();
  expect(place('card').getByText('Not sure what to pick? The shisha master will help you choose.')).toBeTruthy();
  expect(place('card').getByRole('button', { name: 'Call the shisha master' })).toBeTruthy();
  const compact = place('bar').getByRole('button', { name: 'Call the shisha master' });
  expect(compact.textContent).toBe('Shisha master');
  expect(compact.className).toContain('h-11');
  expect(place('tracker').getByText('Need coals or help?')).toBeTruthy();
  expect(place('tracker').getByRole('button', { name: 'Call the shisha master' })).toBeTruthy();
  expect(watchTableCall).toHaveBeenCalledWith('table-5');
});

it('away from the shisha menu: no tracker line and no Firestore watch', () => {
  renderMenu({ menu: false });
  expect(screen.getByTestId('tracker').textContent).toBe('');
  expect(watchTableCall).not.toHaveBeenCalled();
});

it('calling: every placement shows a spinner and is disabled, then all switch to called', async () => {
  let resolve: () => void = () => {};
  callWaiter.mockReturnValue(new Promise<void>((r) => { resolve = r; }));
  renderMenu();
  fireEvent.click(place('card').getByRole('button', { name: 'Call the shisha master' }));
  expect(callWaiter).toHaveBeenCalledWith('table-5', 'alice');
  await waitFor(() => expect(callButtons().every((b) => b.disabled)).toBe(true));
  for (const b of callButtons()) {
    expect(b.getAttribute('aria-busy')).toBe('true');
    expect(b.querySelector('[data-testid="spinner"]')).toBeTruthy();
  }
  await act(async () => { resolve(); });
  expect(screen.queryAllByRole('button', { name: 'Call the shisha master' })).toHaveLength(0);
  expect(place('card').getByText(COMING)).toBeTruthy();
  expect(place('card').getByText('Called just now')).toBeTruthy();
  expect(place('tracker').getByText(COMING)).toBeTruthy();
  // The pill says who is coming; its Cancel is a word, not a bare ✕.
  expect(place('bar').getByText('Shisha master coming')).toBeTruthy();
  expect(place('bar').getByRole('button', { name: /cancel/i }).textContent).toBe('Cancel');
  // One polite announcement, not one per placement.
  const status = screen.getAllByRole('status');
  expect(status).toHaveLength(1);
  expect(status[0].getAttribute('aria-live')).toBe('polite');
  expect(status[0].textContent).toBe(COMING);
  // Every placement has a 44 px Cancel.
  const cancels = screen.getAllByRole('button', { name: /cancel/i });
  expect(cancels).toHaveLength(3);
  for (const c of cancels) expect(c.className).toMatch(/h-11/);
});

it('follows the table call from Firestore, and the minutes count up', () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date('2026-12-22T20:00:00Z'));
  renderMenu();
  act(() => emit({ uid: 'alice', createdAt: minutesAgo(2) }));
  expect(place('card').getByText('Called 2 min ago')).toBeTruthy();
  expect(place('tracker').getByText('Called 2 min ago')).toBeTruthy();
  expect(place('bar').getByText('2 min ago')).toBeTruthy();
  act(() => { vi.advanceTimersByTime(60_000); });
  expect(place('card').getByText('Called 3 min ago')).toBeTruthy();
  // Staff pressed Done: everything returns to idle.
  act(() => emit(null));
  expect(callButtons()).toHaveLength(3);
});

it('Cancel deletes the call and returns everything to idle', async () => {
  renderMenu();
  act(() => emit({ uid: 'alice', createdAt: minutesAgo(1) }));
  fireEvent.click(place('bar').getByRole('button', { name: /cancel/i }));
  await waitFor(() => expect(dismissCall).toHaveBeenCalledWith('table-5'));
  await waitFor(() => expect(callButtons()).toHaveLength(3));
  expect(screen.getByRole('status').textContent).toBe('');
});

it('a call older than 20 minutes shows idle; the next tap clears it and calls again', async () => {
  renderMenu();
  act(() => emit({ uid: 'bob', createdAt: minutesAgo(25) }));
  expect(callButtons()).toHaveLength(3);
  fireEvent.click(place('card').getByRole('button', { name: 'Call the shisha master' }));
  await waitFor(() => expect(callWaiter).toHaveBeenCalledWith('table-5', 'alice'));
  expect(dismissCall).toHaveBeenCalledWith('table-5');
  expect(dismissCall.mock.invocationCallOrder[0]).toBeLessThan(callWaiter.mock.invocationCallOrder[0]);
  await waitFor(() => expect(place('card').getByText(COMING)).toBeTruthy());
});

it('still calls when someone else already cleared the stale call', async () => {
  dismissCall.mockRejectedValue(Object.assign(new Error('gone'), { code: 'permission-denied' }));
  renderMenu();
  act(() => emit({ uid: 'bob', createdAt: minutesAgo(25) }));
  fireEvent.click(place('card').getByRole('button', { name: 'Call the shisha master' }));
  await waitFor(() => expect(callWaiter).toHaveBeenCalledWith('table-5', 'alice'));
  expect(toast).not.toHaveBeenCalled();
});

it('an open call expires on screen after 20 minutes', () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date('2026-12-22T20:00:00Z'));
  renderMenu();
  act(() => emit({ uid: 'alice', createdAt: minutesAgo(19.5) }));
  expect(place('card').getByText(COMING)).toBeTruthy();
  act(() => { vi.advanceTimersByTime(60_000); });
  expect(callButtons()).toHaveLength(3);
});

it('shows the error and stays usable when the call fails', async () => {
  callWaiter.mockRejectedValue(new Error('offline'));
  renderMenu();
  fireEvent.click(place('bar').getByRole('button', { name: 'Call the shisha master' }));
  await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({
    title: 'Could not call the shisha master. Please try again.' })));
  await waitFor(() => expect(callButtons().every((b) => !b.disabled)).toBe(true));
});

it('a refused call is success when someone at the table already called', async () => {
  callWaiter.mockRejectedValue(Object.assign(new Error('denied'), { code: 'permission-denied' }));
  getTableCall.mockResolvedValue({ uid: 'bob', createdAt: minutesAgo(0) });
  renderMenu();
  fireEvent.click(place('card').getByRole('button', { name: 'Call the shisha master' }));
  await waitFor(() => expect(place('card').getByText(COMING)).toBeTruthy());
  expect(getTableCall).toHaveBeenCalledWith('table-5');
  expect(toast).not.toHaveBeenCalled();
});

it("someone else's call shows as called, without a Cancel the rules would refuse", () => {
  renderMenu();
  act(() => emit({ uid: 'bob', createdAt: minutesAgo(3) }));
  expect(place('card').getByText(COMING)).toBeTruthy();
  expect(place('card').getByText('Called from another phone at this table')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /cancel/i })).toBeNull();
});

it('where the bar is tight the pill falls back to "Coming", without a Cancel', () => {
  render(
    <ShishaMasterCallProvider>
      <Menu />
      <div data-testid="tight"><ShishaMasterCall variant="compact" tight /></div>
    </ShishaMasterCallProvider>,
  );
  act(() => emit({ uid: 'alice', createdAt: minutesAgo(0) }));
  expect(within(screen.getByTestId('tight')).getByText('Coming')).toBeTruthy();
  expect(within(screen.getByTestId('tight')).queryByRole('button', { name: /cancel/i })).toBeNull();
});

it('with no table remembered, a tap explains how to call', async () => {
  localStorage.clear();
  renderMenu();
  fireEvent.click(place('card').getByRole('button', { name: 'Call the shisha master' }));
  await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({
    title: 'Scan the QR code on your table to call the shisha master.' })));
  expect(callWaiter).not.toHaveBeenCalled();
});

it('names the bar', async () => {
  localStorage.setItem('turbo-table', '/bar');
  renderMenu();
  act(() => emit({ uid: 'alice', createdAt: minutesAgo(0) }));
  expect(place('card').getByText('The shisha master is coming to the bar')).toBeTruthy();
});
