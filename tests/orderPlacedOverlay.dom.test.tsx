// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { OrderPlacedOverlay } from '../src/components/OrderPlacedOverlay';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const items = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `Drink ${i + 1}`, quantity: i === 0 ? 2 : 1 }));

it('shows "Table 5", not the raw path', () => {
  render(<OrderPlacedOverlay orderId="abcdefgh123" total={64} table="/table-5" items={items(1)} onDone={() => {}} />);
  expect(screen.getByText('Table 5')).toBeTruthy();
  expect(screen.queryByText(/\/table-5/)).toBeNull();
});

it('lists up to 6 lines then "+N more"', () => {
  render(<OrderPlacedOverlay orderId="abcdefgh123" total={64} table="/bar" items={items(8)} onDone={() => {}} />);
  expect(screen.getByText('Bar')).toBeTruthy();
  expect(screen.getByText('2 × Drink 1')).toBeTruthy();
  expect(screen.getByText('1 × Drink 6')).toBeTruthy();
  expect(screen.queryByText('1 × Drink 7')).toBeNull();
  expect(screen.getByText('+2 more')).toBeTruthy();
});

it('returns after 6 seconds, not 3', () => {
  vi.useFakeTimers();
  const onDone = vi.fn();
  render(<OrderPlacedOverlay orderId="abcdefgh123" total={64} items={items(1)} onDone={onDone} />);
  for (let i = 0; i < 5; i++) act(() => { vi.advanceTimersByTime(1000); });
  expect(onDone).not.toHaveBeenCalled();
  act(() => { vi.advanceTimersByTime(1000); });
  act(() => { vi.advanceTimersByTime(0); });
  expect(onDone).toHaveBeenCalledTimes(1);
});

it('keeps the ticking countdown away from screen readers', () => {
  render(<OrderPlacedOverlay orderId="abcdefgh123" total={64} items={items(1)} onDone={() => {}} />);
  expect(screen.getByText(/Returning to the menu/).getAttribute('aria-hidden')).toBe('true');
});
