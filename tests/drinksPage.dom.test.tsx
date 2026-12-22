// @vitest-environment jsdom
import './support/animationEvents';
import { stickyHeaderHeight } from '@/hooks/useCategoryScrollSpy';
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
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
window.requestAnimationFrame = ((cb: FrameRequestCallback) => { cb(0); return 0; }) as typeof window.requestAnimationFrame;

// IntersectionObserver: tests decide what is on screen.
class FakeIO {
  static all: FakeIO[] = [];
  readonly targets = new Set<Element>();
  constructor(readonly callback: IntersectionObserverCallback, readonly options?: IntersectionObserverInit) { FakeIO.all.push(this); }
  observe(el: Element) { this.targets.add(el); }
  unobserve(el: Element) { this.targets.delete(el); }
  disconnect() { this.targets.clear(); }
  takeRecords() { return []; }
}
globalThis.IntersectionObserver = FakeIO as unknown as typeof IntersectionObserver;
/** Tells every live observer watching `el` whether it now intersects. */
const intersect = (el: Element, isIntersecting: boolean) => act(() => {
  for (const io of FakeIO.all) {
    if (io.targets.has(el)) {
      io.callback([{ target: el, isIntersecting } as unknown as IntersectionObserverEntry], io as unknown as IntersectionObserver);
    }
  }
});

const drink = (productId: number, name: string, priceLei: number, categoryId: number, categoryName: string): Drink => ({
  productId, name, description: `${name} description`, priceLei, image: null, categoryId, categoryName,
  nutrition: productId === 1
    ? [{ name: 'Valoare energetică kj', value: '410.5' }, { name: 'Zaharuri', value: '8.1877 g' }, { name: 'Sare', value: '0.09 g' }, { name: 'Grăsimi', value: '0 g' }]
    : productId === 2 ? [{ name: 'Grăsimi', value: '0 g' }] : [],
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
const popularState = { ids: [] as number[] };
vi.mock('../src/hooks/usePopularDrinks', () => ({ usePopularDrinks: () => popularState.ids }));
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
  popularState.ids = [];
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.mocked(toast).mockClear();
  vi.mocked(Element.prototype.scrollIntoView).mockClear();
  vi.mocked(window.scrollTo).mockClear();
  FakeIO.all = [];
});

const tiles = () => screen.getByRole('navigation', { name: 'Drink categories' });
const pickerButton = () => screen.queryByRole('button', { name: /, change category$/ });

it('renders a tile and a section per category, with prices', () => {
  renderPage();
  expect(within(tiles()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cocktails1 drink', 'Soft drinks3 drinks']);
  expect(screen.getByRole('heading', { level: 2, name: 'Soft drinks' })).toBeTruthy();
  expect(within(card('Cola')).getByText('12,50 Lei')).toBeTruthy();
  expect(within(card('Bailey’s Dream')).getByText('32 Lei')).toBeTruthy();
});

it('has no horizontally scrolling chip row', () => {
  const { container } = renderPage();
  expect(container.querySelector('.overflow-x-auto')).toBeNull();
});

it('a tile jumps to its section', () => {
  renderPage();
  fireEvent.click(within(tiles()).getByRole('button', { name: /Soft drinks/ }));
  const section = screen.getByRole('region', { name: 'Soft drinks' });
  expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(section);
});

it('the picker bar appears only once the tiles leave the screen', () => {
  renderPage();
  expect(pickerButton()).toBeNull();
  intersect(tiles(), false);
  const button = pickerButton()!;
  expect(button.textContent).toBe('Cocktails');
  expect(button.getAttribute('aria-haspopup')).toBe('dialog');
  expect(button.className).toMatch(/\bmin-h-11\b/);
  expect(screen.getByRole('button', { name: 'Go to search' }).className).toMatch(/\bh-11\b/);
  intersect(tiles(), true);
  expect(pickerButton()).toBeNull();
});

it('the tiles count as gone once they are under the header and the picker bar', () => {
  // A jump to the first section leaves the last tile row in the bar's band;
  // counting only the header kept the bar hidden there.
  renderPage();
  const io = FakeIO.all.find((o) => o.targets.has(tiles()))!;
  const top = Number(/^-(\d+)px/.exec(io.options?.rootMargin ?? '')?.[1] ?? 0);
  expect(top).toBe(Math.round(stickyHeaderHeight() + 64));
});

it('the scroll-spy names the current section and marks it in the sheet', () => {
  renderPage();
  intersect(tiles(), false);
  intersect(screen.getByRole('region', { name: 'Soft drinks' }), true);
  expect(pickerButton()!.textContent).toBe('Soft drinks');
  fireEvent.click(pickerButton()!);
  const sheet = screen.getByRole('dialog', { name: 'Categories' });
  expect(within(sheet).getByRole('button', { name: /^Soft drinks/ }).getAttribute('aria-current')).toBe('true');
  expect(within(sheet).getByRole('button', { name: /^Cocktails/ }).getAttribute('aria-current')).toBeNull();
});

it('picking a category in the sheet closes it and jumps there', () => {
  renderPage();
  intersect(tiles(), false);
  fireEvent.click(pickerButton()!);
  const sheet = screen.getByRole('dialog', { name: 'Categories' });
  fireEvent.click(within(sheet).getByRole('button', { name: /^Soft drinks/ }));
  expect(sheet.getAttribute('data-state')).toBe('closed');
  const section = screen.getByRole('region', { name: 'Soft drinks', hidden: true });
  expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(section);
  expect(pickerButton() ?? screen.getByRole('button', { name: /, change category$/, hidden: true })).toBeTruthy();
  expect(screen.getByRole('button', { name: /, change category$/, hidden: true }).textContent).toBe('Soft drinks');
});

it('"All categories" goes back to the tiles', () => {
  renderPage();
  intersect(tiles(), false);
  fireEvent.click(pickerButton()!);
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Categories' })).getByRole('button', { name: 'All categories' }));
  expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
});

const searchBox = () => screen.getByRole('searchbox', { name: 'Search drinks' });
const typeSearch = (q: string) => fireEvent.change(searchBox(), { target: { value: q } });

it('the search field sits above the tiles', () => {
  renderPage();
  const box = searchBox();
  expect(box.compareDocumentPosition(tiles()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('search shows one flat list with category labels and hides the sections', () => {
  renderPage();
  typeSearch('a');
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  expect(screen.queryByRole('navigation', { name: 'Drink categories' })).toBeNull();
  const results = screen.getByRole('list', { name: 'Search results' });
  expect(within(results).getAllByRole('article').map((a) => a.getAttribute('aria-label'))).toEqual([
    'Bailey’s Dream', 'Cola', 'Fanta', 'Aqua Carpatica Plata (750 ml)',
  ]);
  expect(within(card('Cola')).getByText('Soft drinks')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toBe('4 drinks found');
});

it('search ignores case and diacritics and needs every word', () => {
  renderPage();
  typeSearch('RACORITOARE fan');
  expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-label'))).toEqual(['Fanta']);
  expect(screen.getByRole('status').textContent).toBe('1 drink found');
});

it('search with no match says so and offers Clear search', () => {
  renderPage();
  typeSearch('zzz');
  expect(screen.getByText('No drinks match “zzz”')).toBeTruthy();
  const clears = screen.getAllByRole('button', { name: 'Clear search' });
  for (const b of clears) expect(b.className).toMatch(/\bh-11\b|\bmin-h-11\b/);
  fireEvent.click(clears[clears.length - 1]);
  expect((searchBox() as HTMLInputElement).value).toBe('');
  expect(document.activeElement).toBe(searchBox());
  expect(tiles()).toBeTruthy();
});

it('the ✕ appears only with a query and clears it; Escape clears too', () => {
  renderPage();
  expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
  typeSearch('cola');
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect((searchBox() as HTMLInputElement).value).toBe('');
  typeSearch('cola');
  fireEvent.keyDown(searchBox(), { key: 'Escape' });
  expect((searchBox() as HTMLInputElement).value).toBe('');
});

it('adding from search results works and keeps the results', () => {
  localStorage.setItem('turbo-table', '/table-4');
  renderPage();
  typeSearch('cola');
  fireEvent.click(within(card('Cola')).getByRole('button', { name: 'Add Cola' }));
  expect(qty('Cola')).toBe('1');
  expect(screen.getByRole('list', { name: 'Search results' })).toBeTruthy();
});

it('the picker bar hides while searching; its search button goes back up to the field', () => {
  renderPage();
  intersect(tiles(), false);
  fireEvent.click(screen.getByRole('button', { name: 'Go to search' }));
  expect(window.scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
  expect(document.activeElement).toBe(searchBox());
  typeSearch('cola');
  expect(pickerButton()).toBeNull();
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

it('the details keep nutrition in a collapsed section, in English and rounded', () => {
  renderPage();
  fireEvent.click(within(card('Bailey’s Dream')).getByText('Bailey’s Dream description'));
  const dialog = screen.getByRole('dialog');
  const summary = within(dialog).getByText('Nutrition, from turbolife.ro').closest('summary')!;
  const details = summary.closest('details')!;
  expect(details.open).toBe(false);
  expect(summary.className).toMatch(/min-h-11/);
  fireEvent.click(summary);
  expect(details.open).toBe(true);
  const rows = within(details).getAllByRole('row').map((r) => r.textContent);
  expect(rows).toEqual(['Sugars8 g', 'Salt<1 g']);
  expect(within(dialog).queryByText(/kcal|kj/i)).toBeNull();
});

it('a drink whose nutrition is all zero has no nutrition section', () => {
  renderPage();
  fireEvent.click(within(card('Cola')).getByText('Cola description'));
  expect(within(screen.getByRole('dialog')).queryByText(/Nutrition/)).toBeNull();
});

it('rows show small, non-interactive tags; drinks without any show none', () => {
  renderPage();
  const tags = (name: string) => within(card(name)).queryAllByRole('listitem').map((t) => t.textContent);
  expect(tags('Cola')).toEqual(['Alcohol-free']);
  expect(tags('Bailey’s Dream')).toEqual([]);
  expect(within(card('Cola')).getByRole('list', { name: 'Tags' }).querySelector('button, a, [tabindex]')).toBeNull();
});

it('the details sheet shows the drink tags', () => {
  renderPage();
  fireEvent.click(within(card('Cola')).getByText('Cola description'));
  const dialog = screen.getByRole('dialog');
  expect(within(within(dialog).getByRole('list', { name: 'Tags' })).getAllByRole('listitem').map((t) => t.textContent)).toEqual(['Alcohol-free']);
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

it('pads its bottom to clear the live order card', () => {
  const { container } = renderPage();
  expect((container.firstElementChild as HTMLElement).className).toContain('var(--order-tracker-h,0px)');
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
  for (const tile of within(tiles()).getAllByRole('button')) {
    expect(tile.className).toMatch(/\bh-24\b/);
  }
});

// ---------------------------------------------------------------- Popular
const BIG: DrinksMenu = {
  fetchedAtMs: 1,
  categories: [
    { id: 10, name: 'Cocktails', drinks: [drink(51, 'Negroni', 30, 10, 'Cocktails'), drink(52, 'Mojito', 28, 10, 'Cocktails'), drink(53, 'Spritz', 27, 10, 'Cocktails')] },
    { id: 20, name: 'Răcoritoare', drinks: [drink(61, 'Cola', 12, 20, 'Răcoritoare'), drink(62, 'Fanta', 12, 20, 'Răcoritoare'), drink(63, 'Sprite', 12, 20, 'Răcoritoare')] },
  ],
};
const articles = (root: HTMLElement) => within(root).getAllByRole('article').map((a) => a.getAttribute('aria-label'));

it('Popular stays hidden while fewer than 5 stored ids are on the menu', () => {
  hookState.menu = BIG;
  popularState.ids = [61, 51, 999, 998, 52, 62]; // 4 live, 2 gone
  renderPage();
  expect(screen.queryByRole('region', { name: 'Popular' })).toBeNull();
  expect(within(tiles()).queryByRole('button', { name: /Popular/ })).toBeNull();
  expect(screen.queryByText('Popular')).toBeNull();
});

it('Popular shows first, as a section, a tile and a sheet row, once 5 ids are live', () => {
  hookState.menu = BIG;
  popularState.ids = [61, 51, 999, 52, 62, 53];
  renderPage();
  const section = screen.getByRole('region', { name: 'Popular' });
  expect(articles(section)).toEqual(['Cola', 'Negroni', 'Mojito', 'Fanta', 'Spritz']);
  // Normal vertical rows, no scroller.
  expect(section.querySelector('[class*="overflow-x"]')).toBeNull();
  const regions = screen.getAllByRole('region').map((r) => r.getAttribute('aria-labelledby'));
  expect(regions[0]).toBe('drinks-cat--1-h');
  expect(within(tiles()).getAllByRole('button')[0].textContent).toBe('Popular5 drinks');

  fireEvent.click(within(tiles()).getByRole('button', { name: /^Popular/ }));
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled();

  intersect(tiles(), false);
  fireEvent.click(pickerButton()!);
  const sheet = screen.getByRole('dialog', { name: 'Categories' });
  const rows = within(sheet).getAllByRole('button').map((b) => b.textContent);
  expect(rows[1]).toMatch(/^Popular5 drinks/);
});

it('popular drinks carry the Popular tag wherever they appear', () => {
  hookState.menu = BIG;
  popularState.ids = [61, 51, 52, 62, 53];
  renderPage();
  const inCocktails = screen.getByRole('region', { name: 'Cocktails' });
  const negroni = within(inCocktails).getByRole('article', { name: 'Negroni' });
  expect(within(negroni).getAllByRole('listitem').map((t) => t.textContent)).toEqual(['Popular']);
  const sprite = within(screen.getByRole('region', { name: 'Soft drinks' })).getByRole('article', { name: 'Sprite' });
  expect(within(sprite).getAllByRole('listitem').map((t) => t.textContent)).toEqual(['Alcohol-free']);

  typeSearch('cola');
  expect(within(screen.getByRole('article', { name: 'Cola' })).getByText('Popular')).toBeTruthy();
  fireEvent.click(within(screen.getByRole('article', { name: 'Cola' })).getByText('Cola description'));
  const dialog = screen.getByRole('dialog');
  expect(within(within(dialog).getByRole('list', { name: 'Tags' })).getAllByRole('listitem').map((t) => t.textContent)).toEqual(['Popular', 'Alcohol-free']);
});

it('has no shisha master call: it belongs to the shisha menu only', () => {
  renderPage();
  expect(screen.queryByRole('button', { name: /shisha master/i })).toBeNull();
  expect(screen.queryByText(/shisha master/i)).toBeNull();
});
