// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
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
