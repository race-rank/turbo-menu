// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';

let resizeCallbacks: (() => void)[] = [];
globalThis.ResizeObserver = class {
  constructor(cb: () => void) { resizeCallbacks.push(cb); }
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;
const { StickyFooter } = await import('../src/components/layout/StickyFooter');

const footerHeight = () => document.documentElement.style.getPropertyValue('--order-footer-h');
afterEach(() => { cleanup(); resizeCallbacks = []; vi.restoreAllMocks(); });

it('publishes its height as --order-footer-h, so the order card sits above it', () => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 68.6 } as DOMRect);
  const { unmount } = render(<StickyFooter>bar</StickyFooter>);
  expect(footerHeight()).toBe('69px');
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 120 } as DOMRect);
  resizeCallbacks.forEach((cb) => cb());
  expect(footerHeight()).toBe('120px');
  unmount();
  expect(footerHeight()).toBe('');
});
