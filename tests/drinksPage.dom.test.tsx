// @vitest-environment jsdom
import './support/animationEvents';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Drink } from '../src/services/drinksFeed';
import type { DrinksMenu } from '../src/services/drinksService';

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
Element.prototype.scrollIntoView = vi.fn();
// The cart footer (StickyFooter) watches the page size.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const drink = (productId: number, name: string, priceLei: number, categoryId: number, categoryName: string): Drink => ({
  productId, name, description: `${name} description`, priceLei, image: null, categoryId, categoryName,
  nutrition: productId === 1 ? [{ name: 'Sugar', value: '0 g' }] : [],
});
const MENU: DrinksMenu = {
  fetchedAtMs: 1,
  categories: [
    { id: 10, name: 'Cocktails', drinks: [drink(1, 'Bailey’s Dream', 32, 10, 'Cocktails')] },
    { id: 20, name: 'Răcoritoare', drinks: [drink(2, 'Cola', 12.5, 20, 'Răcoritoare'), drink(3, 'Fanta', 12, 20, 'Răcoritoare'), drink(4, 'Aqua Carpatica Plata (750 ml)', 9, 20, 'Răcoritoare')] },
  ],
};

const hookState = { menu: MENU as DrinksMenu | null, status: 'ready' as 'loading' | 'ready' | 'error', refreshing: false, retry: vi.fn() };
vi.mock('../src/hooks/useDrinksMenu', () => ({ useDrinksMenu: () => hookState }));
vi.mock('../src/components/NavigationSidebar', () => ({ NavigationSidebar: () => null }));
vi.mock('../src/contexts/SeasonalThemeContext', () => ({ useSeasonalTheme: () => ({ christmas: false }) }));
vi.mock('../src/hooks/use-toast', () => ({ toast: vi.fn() }));
const { default: Drinks } = await import('../src/pages/Drinks');
const { CartProvider } = await import('../src/contexts/CartContext');
const { toast } = await import('../src/hooks/use-toast');

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
const renderPage = (path = '/drinks') => render(
  <CartProvider>
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/drinks" element={<Drinks />} />
        <Route path="/drinks/:tableId" element={<Drinks />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  </CartProvider>,
);
const card = (name: string) => screen.getByRole('article', { name });
/** The stepper count, read from its visually hidden "Quantity n" text; null when there is no stepper. */
const qty = (name: string): string | null => {
  const el = within(card(name)).queryByText((_, e) => e?.tagName === 'SPAN' && /^Quantity \d+$/.test(e.textContent ?? ''));
  return el ? (el.textContent ?? '').replace('Quantity ', '') : null;
};

beforeEach(() => {
  hookState.menu = MENU;
  hookState.status = 'ready';
  hookState.retry = vi.fn();
});
afterEach(() => { cleanup(); localStorage.clear(); vi.mocked(toast).mockClear(); });

it('renders a chip and a section per category, with prices', () => {
  renderPage();
  const chips = screen.getByRole('navigation', { name: /drink categories/i });
  expect(within(chips).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cocktails', 'Răcoritoare']);
  expect(screen.getByRole('heading', { level: 2, name: 'Răcoritoare' })).toBeTruthy();
  expect(within(card('Cola')).getByText('12,50 Lei')).toBeTruthy();
  expect(within(card('Bailey’s Dream')).getByText('32 Lei')).toBeTruthy();
  fireEvent.click(within(chips).getByRole('button', { name: 'Răcoritoare' }));
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
});

it('shows each drink as a row with its full name and the size on its own line', () => {
  renderPage();
  const row = card('Aqua Carpatica Plata (750 ml)');
  expect(within(row).getByRole('heading', { level: 3 }).textContent).toBe('Aqua Carpatica Plata');
  expect(within(row).getByText('750 ml')).toBeTruthy();
  expect(within(row).getByText('9 Lei')).toBeTruthy();
});

it('a row in the cart has the amber outline', () => {
  localStorage.setItem('turbo-table', '/table-4');
  renderPage();
  expect(card('Cola').className).not.toMatch(/border-amber-500/);
  fireEvent.click(within(card('Cola')).getByRole('button', { name: 'Add Cola' }));
  expect(card('Cola').className).toMatch(/border-amber-500/);
});

it('tapping a row opens its details; Add does not', () => {
  localStorage.setItem('turbo-table', '/table-4');
  renderPage();
  fireEvent.click(within(card('Cola')).getByRole('button', { name: 'Add Cola' }));
  expect(sheetOpen()).toBe(false);
  fireEvent.click(card('Fanta'));
  expect(sheetOpen()).toBe(true);
});

it('Add with a table turns into a stepper that counts up and down', () => {
  localStorage.setItem('turbo-table', '/table-4');
  renderPage();
  fireEvent.click(within(card('Cola')).getByRole('button', { name: 'Add Cola' }));
  expect(qty('Cola')).toBe('1');
  fireEvent.click(within(card('Cola')).getByRole('button', { name: 'One more Cola' }));
  expect(qty('Cola')).toBe('2');
  fireEvent.click(within(card('Cola')).getByRole('button', { name: 'One less Cola' }));
  fireEvent.click(within(card('Cola')).getByRole('button', { name: 'One less Cola' }));
  expect(within(card('Cola')).getByRole('button', { name: 'Add Cola' })).toBeTruthy();
});

it('a fast double tap on Add adds two and shows no "Added to cart" toast', () => {
  localStorage.setItem('turbo-table', '/table-4');
  renderPage();
  const add = within(card('Cola')).getByRole('button', { name: 'Add Cola' });
  // Both taps land before React re-renders the button into a stepper.
  act(() => { add.click(); add.click(); });
  expect(qty('Cola')).toBe('2');
  // The footer bump confirms the add; a toast would cover the header.
  expect(vi.mocked(toast).mock.calls.some(([t]) => t?.title === 'Added to cart')).toBe(false);
});

it('Add without a table shows the table toast and adds nothing', () => {
  renderPage();
  fireEvent.click(within(card('Cola')).getByRole('button', { name: 'Add Cola' }));
  expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'No table selected' }));
  expect(within(card('Cola')).getByRole('button', { name: 'Add Cola' })).toBeTruthy();
  expect(qty('Cola')).toBeNull();
});

it('opens the details with the nutrition table', () => {
  renderPage();
  fireEvent.click(within(card('Bailey’s Dream')).getByText('Bailey’s Dream description'));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('Nutrition (per portion)')).toBeTruthy();
  expect(within(dialog).getByText('0 g')).toBeTruthy();
});

it('the details sheet has one 44 px Close button', () => {
  renderPage();
  fireEvent.click(within(card('Bailey’s Dream')).getByText('Bailey’s Dream description'));
  const closes = within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Close' });
  expect(closes).toHaveLength(1);
  expect(closes[0].className).toContain('h-11');
  expect(closes[0].className).toContain('w-11');
});

it('the details sheet shows the name without its size, the size line and the price', () => {
  renderPage();
  fireEvent.click(card('Aqua Carpatica Plata (750 ml)'));
  const sheet = screen.getByRole('dialog');
  expect(within(sheet).getByRole('heading', { name: 'Aqua Carpatica Plata' })).toBeTruthy();
  expect(within(sheet).getByText('750 ml')).toBeTruthy();
  expect(within(sheet).getByText('9 Lei')).toBeTruthy();
});

/** vaul keeps a closed sheet mounted for its exit animation, so look at its state. */
const sheetOpen = () => screen.queryAllByRole('dialog', { hidden: true }).some((d) => d.getAttribute('data-state') === 'open');
/** Waits for jsdom's async history traversal to fire popstate. */
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 30)); });

it('opening the sheet pushes #drink-<id>, and the back gesture closes it', async () => {
  renderPage();
  const before = window.history.length;
  fireEvent.click(card('Fanta'));
  expect(window.location.hash).toBe('#drink-3');
  expect(window.history.length).toBe(before + 1);
  await act(async () => { window.history.back(); });
  await settle();
  expect(sheetOpen()).toBe(false);
  expect(window.location.hash).toBe('');
});

it('closing the sheet with Close pops its history entry', async () => {
  renderPage();
  fireEvent.click(card('Fanta'));
  expect(window.location.hash).toBe('#drink-3');
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
  await settle();
  expect(sheetOpen()).toBe(false);
  expect(window.location.hash).toBe('');
  // A second open/close still works. (jsdom never ends the exit animation,
  // so the page behind stays aria-hidden here.)
  fireEvent.click(screen.getByRole('article', { name: 'Cola', hidden: true }));
  expect(window.location.hash).toBe('#drink-2');
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
  await settle();
  expect(window.location.hash).toBe('');
});

it('the sheet stepper adds the drink', () => {
  localStorage.setItem('turbo-table', '/table-4');
  renderPage();
  fireEvent.click(card('Fanta'));
  const sheet = screen.getByRole('dialog');
  fireEvent.click(within(sheet).getByRole('button', { name: 'Add Fanta' }));
  expect(within(sheet).getByRole('button', { name: 'One more Fanta' })).toBeTruthy();
  expect(within(sheet).getByText('1')).toBeTruthy();
});

it('shows skeletons while loading', () => {
  hookState.menu = null;
  hookState.status = 'loading';
  renderPage();
  expect(screen.getAllByTestId('drink-skeleton')).toHaveLength(6);
});

it('shows the error with a Retry that refetches', () => {
  hookState.menu = null;
  hookState.status = 'error';
  renderPage();
  expect(screen.getByText('Drinks menu unavailable — please ask the waiter.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(hookState.retry).toHaveBeenCalledTimes(1);
});

it('has no Hookah | Drinks switch', () => {
  renderPage();
  expect(screen.queryByRole('button', { name: /hookah/i })).toBeNull();
});

it('the drinks QR /drinks/table-N sets the table, so ordering works', () => {
  renderPage('/drinks/table-7');
  expect(localStorage.getItem('turbo-table')).toBe('/table-7');
  fireEvent.click(within(card('Cola')).getByRole('button', { name: 'Add Cola' }));
  expect(qty('Cola')).toBe('1');
});

it('the bar QR /drinks/bar sets the bar', () => {
  renderPage('/drinks/bar');
  expect(localStorage.getItem('turbo-table')).toBe('/bar');
});

it('ignores a junk table in the drinks URL', () => {
  localStorage.setItem('turbo-table', '/table-4');
  renderPage('/drinks/nonsense');
  expect(localStorage.getItem('turbo-table')).toBe('/table-4');
});

it('remembers drinks as the last menu', () => {
  renderPage('/drinks/table-5');
  expect(localStorage.getItem('turbo-last-menu')).toBe('drinks');
});

it('names the cart button with its count', () => {
  localStorage.setItem('turbo-table', '/table-5');
  renderPage();
  expect(screen.getByRole('button', { name: 'Cart, empty' })).toBeTruthy();
  fireEvent.click(within(card('Cola')).getByRole('button', { name: 'Add Cola' }));
  expect(screen.getByRole('button', { name: 'Cart, 1 item' })).toBeTruthy();
});

it('uses 44px targets and AA colours for Add and the stepper', () => {
  localStorage.setItem('turbo-table', '/table-5');
  renderPage();
  const add = within(card('Cola')).getByRole('button', { name: 'Add Cola' });
  expect(add.className).toMatch(/\bh-11\b/);
  expect(add.className).toMatch(/\bbg-amber-700\b/);
  fireEvent.click(add);
  const more = within(card('Cola')).getByRole('button', { name: 'One more Cola' });
  expect(more.className).toMatch(/\bh-11\b/);
  expect(more.className).toMatch(/\bw-11\b/);
  for (const chip of within(screen.getByRole('navigation', { name: 'Drink categories' })).getAllByRole('button')) {
    expect(chip.className).toMatch(/\bmin-h-11\b/);
  }
});
