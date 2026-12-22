// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

let resizeCallback: (() => void) | null = null;
globalThis.ResizeObserver = class {
  constructor(cb: () => void) { resizeCallback = cb; }
  observe() {}
  unobserve() {}
  disconnect() { resizeCallback = null; }
} as unknown as typeof ResizeObserver;

const tracking = { activeOrders: [] as unknown[], removeOrder: vi.fn() };
vi.mock('../src/contexts/OrderTrackingContext', () => ({ useOrderTracking: () => tracking }));
const watchTableCall = vi.fn(() => () => {});
vi.mock('../src/services/waiterCallService', () => ({
  callWaiter: vi.fn(), dismissCall: vi.fn(), getTableCall: vi.fn(),
  watchTableCall: (...a: unknown[]) => watchTableCall(...(a as [])),
}));
vi.mock('../src/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1' } }) }));
vi.mock('../src/contexts/TableContext', () => ({ useTable: () => ({ table: '/table-5' }) }));
const { OrderStatusTracker } = await import('../src/components/OrderStatusTracker');
const { ShishaMasterCallProvider, useShishaMenuPresence } = await import('../src/contexts/ShishaMasterCallContext');

const ORDER = {
  orderId: 'abcdef123456', status: 'pending', timestamp: 1, total: 17,
  items: [], customerInfo: { uid: 'u1', table: '/table-5' },
};
const trackerHeight = () => document.documentElement.style.getPropertyValue('--order-tracker-h');
const renderAt = (path = '/drinks/table-5') => render(<MemoryRouter initialEntries={[path]}><OrderStatusTracker /></MemoryRouter>);

afterEach(() => { cleanup(); tracking.activeOrders = []; vi.restoreAllMocks(); });

it('publishes its height as --order-tracker-h so pages can clear it', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 138.4 } as DOMRect);
  tracking.activeOrders = [ORDER];
  const { unmount } = renderAt();
  expect(trackerHeight()).toBe('138px');
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 300 } as DOMRect);
  resizeCallback?.();
  expect(trackerHeight()).toBe('300px');
  unmount();
  expect(trackerHeight()).toBe('');
});

it('publishes nothing without a live order', () => {
  renderAt();
  expect(trackerHeight()).toBe('');
});

const ORDER_2 = { ...ORDER, orderId: 'zzzzzz999999', status: 'preparing', timestamp: 5 };

it('sits above the bottom bar, offset by --order-footer-h', () => {
  tracking.activeOrders = [ORDER];
  renderAt();
  const el = screen.getByTestId('order-status-tracker');
  expect(el.style.bottom).toBe('var(--order-footer-h, 0px)');
  expect(el.className).not.toContain('bottom-0');
});

it('has 44 px, labelled buttons', () => {
  tracking.activeOrders = [ORDER];
  renderAt();
  for (const name of ['Show order details', 'Dismiss order']) {
    expect(screen.getByRole('button', { name }).className).toContain('h-11');
  }
});

it('collapses several live orders into one card that expands on tap', () => {
  tracking.activeOrders = [ORDER, ORDER_2];
  renderAt();
  const summary = screen.getByRole('button', { name: /2 orders · latest: Preparing/ });
  expect(summary.getAttribute('aria-expanded')).toBe('false');
  expect(summary.className).toContain('min-h-11');
  expect(screen.queryByText('Order #ABCDEF12')).toBeNull();

  fireEvent.click(summary);
  expect(summary.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByText('Order #ABCDEF12')).toBeTruthy();
  expect(screen.getByText('Order #ZZZZZZ99')).toBeTruthy();
  within(screen.getByTestId('order-status-tracker')).getAllByRole('button', { name: 'Dismiss order' });
});

const ShishaMenu = () => { useShishaMenuPresence(); return null; };
const renderWithCall = (menu: boolean) => render(
  <ShishaMasterCallProvider>
    <MemoryRouter initialEntries={['/table-5']}>
      {menu && <ShishaMenu />}
      <OrderStatusTracker />
    </MemoryRouter>
  </ShishaMasterCallProvider>,
);

it('on the shisha menu, the expanded order card offers "Need coals or help? Call the shisha master"', () => {
  tracking.activeOrders = [ORDER];
  renderWithCall(true);
  expect(screen.queryByText('Need coals or help?')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Show order details' }));
  expect(screen.getByText('Need coals or help?')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Call the shisha master' }).className).toContain('h-11');
});

it('elsewhere (drinks), the order card has no shisha master line', () => {
  tracking.activeOrders = [ORDER];
  renderWithCall(false);
  fireEvent.click(screen.getByRole('button', { name: 'Show order details' }));
  expect(screen.queryByText('Need coals or help?')).toBeNull();
  expect(watchTableCall).not.toHaveBeenCalled();
});
