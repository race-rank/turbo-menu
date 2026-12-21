// @vitest-environment jsdom
import './support/animationEvents';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, expect, it } from 'vitest';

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

const { UserAvatar } = await import('../src/components/UserAvatar');
afterEach(cleanup);

it('shows the picture when there is one', () => {
  render(<UserAvatar name="Alex" photoURL="https://example.com/a.webp" />);
  expect(screen.getByRole('img', { name: 'Alex' }).getAttribute('src')).toBe('https://example.com/a.webp');
});

it('falls back to the first letter, and to ? without a name', () => {
  render(<UserAvatar name="maria" photoURL={null} />);
  expect(screen.getByText('M')).toBeTruthy();
  cleanup();
  render(<UserAvatar name={null} photoURL={null} />);
  expect(screen.getByText('?')).toBeTruthy();
});

it('falls back to the letter when the picture fails to load', () => {
  render(<UserAvatar name="Alex" photoURL="https://example.com/broken.webp" />);
  fireEvent.error(screen.getByRole('img', { name: 'Alex' }));
  expect(screen.getByText('A')).toBeTruthy();
});

it('ignores non-https URLs', () => {
  render(<UserAvatar name="Alex" photoURL="javascript:alert(1)" />);
  expect(screen.queryByRole('img')).toBeNull();
});
