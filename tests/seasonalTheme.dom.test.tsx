// @vitest-environment jsdom
import './support/animationEvents';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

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

const getSeasonalTheme = vi.fn();
vi.mock('../src/services/themeService', () => ({
  getSeasonalTheme: () => getSeasonalTheme(),
  setChristmasTheme: vi.fn(),
}));

const { SeasonalThemeProvider, useSeasonalTheme } = await import('../src/contexts/SeasonalThemeContext');
const { SantaFlyover } = await import('../src/components/christmas/SantaFlyover');
const { THEME_STORAGE_KEY, SANTA_FLOWN_KEY, CHRISTMAS_CLASS } = await import('../src/services/seasonalTheme');

const html = () => document.documentElement;

const Probe = () => {
  const { christmas, theme } = useSeasonalTheme();
  return <span data-testid="probe">{`${theme}|${christmas}`}</span>;
};

const renderAt = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <SeasonalThemeProvider><Probe /></SeasonalThemeProvider>
  </MemoryRouter>,
);

const setReducedMotion = (reduce: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
};

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  html().classList.remove(CHRISTMAS_CLASS);
  getSeasonalTheme.mockReset();
  setReducedMotion(false);
});

afterEach(cleanup);

describe('SeasonalThemeProvider', () => {
  it('switches the page to Christmas when the admin switch is on, and remembers it', async () => {
    getSeasonalTheme.mockResolvedValue('christmas');
    renderAt('/table-3');
    await waitFor(() => expect(html().classList.contains(CHRISTMAS_CLASS)).toBe(true));
    expect(screen.getByTestId('probe').textContent).toBe('christmas|true');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('christmas');
  });

  it('leaves staff pages alone even when the switch is on', async () => {
    getSeasonalTheme.mockResolvedValue('christmas');
    renderAt('/menu-management');
    await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('christmas|false'));
    expect(html().classList.contains(CHRISTMAS_CLASS)).toBe(false);
  });

  it('paints the remembered theme before the server answers', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'christmas');
    getSeasonalTheme.mockReturnValue(new Promise(() => {}));
    renderAt('/');
    expect(html().classList.contains(CHRISTMAS_CLASS)).toBe(true);
  });

  it('turns off and forgets when the switch has been turned off', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'christmas');
    getSeasonalTheme.mockResolvedValue(null);
    renderAt('/');
    await waitFor(() => expect(html().classList.contains(CHRISTMAS_CLASS)).toBe(false));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('keeps the remembered theme when the read fails', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'christmas');
    getSeasonalTheme.mockRejectedValue(new Error('offline'));
    renderAt('/');
    await act(async () => {});
    expect(html().classList.contains(CHRISTMAS_CLASS)).toBe(true);
  });
});

describe('SantaFlyover', () => {
  it('flies on the first visit, then parks and remembers', () => {
    render(<SantaFlyover />);
    const flying = screen.getByTestId('santa-flying');
    fireEvent.animationEnd(flying.querySelector('svg')!);
    expect(screen.getByTestId('santa-parked')).toBeTruthy();
    expect(sessionStorage.getItem(SANTA_FLOWN_KEY)).toBe('1');
  });

  it('is parked from the start once it has flown this visit', () => {
    sessionStorage.setItem(SANTA_FLOWN_KEY, '1');
    render(<SantaFlyover />);
    expect(screen.queryByTestId('santa-flying')).toBeNull();
    expect(screen.getByTestId('santa-parked')).toBeTruthy();
  });

  it('never flies with "reduce motion" on', () => {
    setReducedMotion(true);
    render(<SantaFlyover />);
    expect(screen.queryByTestId('santa-flying')).toBeNull();
    expect(screen.getByTestId('santa-parked')).toBeTruthy();
  });
});
