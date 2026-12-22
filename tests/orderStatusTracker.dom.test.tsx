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
const { OrderStatusTracker } = await import('../src/components/OrderStatusTracker');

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
