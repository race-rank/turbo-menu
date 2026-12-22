// @vitest-environment jsdom
import './support/animationEvents';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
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
Element.prototype.scrollIntoView = vi.fn();
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
const motion = { reduced: false };
window.matchMedia = ((query: string) => ({
  matches: query.includes('reduced-motion') ? motion.reduced : false,
  media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
})) as unknown as typeof window.matchMedia;

const now = new Date(0);
const MENU = {
  hookahs: [
    { id: 'h-v', name: 'Virginia', price: 85, image: '', isActive: true, createdAt: now, updatedAt: now },
    { id: 'h-d', name: 'Darkblend', price: 95, image: '', isActive: true, createdAt: now, updatedAt: now },
  ],
  tobaccoTypes: [
    { id: 'doc-virginia', name: 'Virginia', description: 'Virginia', type: 'virginia', image: '', strengthRange: { min: 1, max: 3 }, isActive: true, createdAt: now, updatedAt: now },
    { id: 'doc-darkblend', name: 'Darkblend', description: 'Darkblend', type: 'darkblend', image: '', strengthRange: { min: 6, max: 9 }, isActive: true, createdAt: now, updatedAt: now },
  ],
  flavors: [
    { id: 'f-mint', name: 'Menta', image: '', compatibleTobaccoTypes: ['virginia', 'darkblend'], isActive: true, createdAt: now, updatedAt: now },
    { id: 'f-grape', name: 'Struguri', image: '', compatibleTobaccoTypes: ['virginia'], isActive: true, createdAt: now, updatedAt: now },
  ],
  recommendedMixes: [
    { id: 'm1', name: 'Turbo Mix', price: 90, category: 'Categorie', mainImage: '', flavorImages: [], bgColor: '', isActive: true, createdAt: now, updatedAt: now },
    { id: 'm2', name: 'Berry Blast', price: 95, category: 'Fruity', mainImage: '', flavorImages: [], bgColor: '', isActive: true, createdAt: now, updatedAt: now },
  ],
  communityMixes: [],
  hookahOfTheDay: { hookahId: 'h-d', promoText: 'Dark and minty' },
};

const auth = { user: { uid: 'u1' } as { uid: string } | null };
const favorites = { add: vi.fn(async () => undefined) };
vi.mock('../src/services/menuService', () => ({ getMenuData: vi.fn(async () => MENU) }));
vi.mock('../src/services/favoritesService', () => ({
  addFavorite: (...args: unknown[]) => favorites.add(...(args as [])),
  listFavorites: vi.fn(async () => []),
  removeFavorite: vi.fn(async () => undefined),
}));
vi.mock('../src/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../src/contexts/TableContext', () => ({ useTable: () => ({ table: null, setTable: () => {} }) }));
const waiter = { watch: vi.fn(), call: vi.fn(async () => undefined) };
vi.mock('../src/services/waiterCallService', () => ({
  callWaiter: (...a: unknown[]) => waiter.call(...(a as [])),
  dismissCall: vi.fn(async () => undefined),
  getTableCall: vi.fn(async () => null),
  watchTableCall: (tableId: string) => { waiter.watch(tableId); return () => {}; },
}));
vi.mock('../src/components/RatePromptDialog', () => ({ RatePromptDialog: () => null }));
vi.mock('../src/components/NavigationSidebar', () => ({ NavigationSidebar: () => null }));
vi.mock('../src/contexts/SeasonalThemeContext', () => ({ useSeasonalTheme: () => ({ christmas: false }) }));
vi.mock('../src/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('embla-carousel-autoplay', () => ({ default: () => ({}) }));
vi.mock('../src/components/ui/carousel', () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  return { Carousel: Pass, CarouselContent: Pass, CarouselItem: Pass, CarouselNext: () => null, CarouselPrevious: () => null };
});

const { default: Index } = await import('../src/pages/Index');
const { CartProvider, useCart } = await import('../src/contexts/CartContext');
const { ShishaMasterCallProvider } = await import('../src/contexts/ShishaMasterCallContext');
const { toast } = await import('../src/hooks/use-toast');

const cartSpy: { items: unknown[] } = { items: [] };
const CartSpy = () => { cartSpy.items = useCart().state.items; return null; };
const Where = () => <p data-testid="where">{useLocation().pathname}</p>;

const renderPage = async (path = '/table-5') => {
  const utils = render(
    <CartProvider>
      <CartSpy />
      <ShishaMasterCallProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/table-5" element={<Index />} />
            <Route path="/save-favourite" element={<Index />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </ShishaMasterCallProvider>
    </CartProvider>,
  );
  // The menu loads in an effect.
  await act(async () => {});
  return utils;
};

const section = (name: RegExp | string) => screen.getByRole('heading', { level: 2, name }).closest('section')!;
const footer = () => document.querySelector('footer')!;
const pickHookah = (name: string) => fireEvent.click(within(section(/^Step 1/)).getByRole('button', { name: new RegExp(`^${name}`) }));
const pickFlavor = (name: string) => fireEvent.click(within(section(/^Step 3/)).getByRole('button', { name: new RegExp(name) }));

beforeEach(() => {
  motion.reduced = false;
  auth.user = { uid: 'u1' };
  localStorage.setItem('turbo-table', '/table-5');
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.mocked(toast).mockClear();
  vi.mocked(Element.prototype.scrollIntoView).mockClear();
  vi.mocked(window.scrollTo).mockClear();
  favorites.add.mockClear();
  waiter.watch.mockClear();
  waiter.call.mockClear();
  vi.useRealTimers();
});

it('lists the builder steps in order, Extras last', async () => {
  await renderPage();
  const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  const builder = headings.slice(headings.findIndex((h) => h?.startsWith('Step 1')));
  expect(builder.slice(0, 4)).toEqual([
    'Step 1: Choose your hookah', 'Step 2: Strength', 'Step 3: Flavours (up to 3)', 'Extras (optional)',
  ]);
});

it('shows Steps 2, 3 and Extras as placeholders until a hookah is picked', async () => {
  await renderPage();
  for (const name of [/^Step 2/, /^Step 3/, /^Extras/]) {
    expect(within(section(name)).getByText('Pick a hookah first')).toBeTruthy();
  }
  expect(screen.queryByRole('slider')).toBeNull();
});

it('scrolls to Step 2 when a hookah is picked, without animation under reduced motion', async () => {
  await renderPage();
  pickHookah('Virginia');
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
  expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts[0]).toBe(section(/^Step 2/));
  expect(vi.mocked(Element.prototype.scrollIntoView).mock.calls[0][0]).toMatchObject({ behavior: 'smooth' });
  cleanup();

  motion.reduced = true;
  vi.mocked(Element.prototype.scrollIntoView).mockClear();
  await renderPage();
  pickHookah('Virginia');
  expect(vi.mocked(Element.prototype.scrollIntoView).mock.calls[0][0]).toMatchObject({ behavior: 'auto' });
});

it("runs the strength slider over the tobacco's range, defaulting to the middle", async () => {
  await renderPage();
  pickHookah('Virginia');
  const slider = screen.getByRole('slider');
  expect(slider.getAttribute('aria-valuemin')).toBe('1');
  expect(slider.getAttribute('aria-valuemax')).toBe('3');
  expect(slider.getAttribute('aria-valuenow')).toBe('2');
  expect(slider.getAttribute('aria-valuetext')).toBe('2, Medium');
  expect(slider.className).toContain('h-11');
  const step2 = section(/^Step 2/);
  expect(within(step2).getByTestId('strength-min').textContent).toBe('Light');
  expect(within(step2).getByTestId('strength-max').textContent).toBe('Strong');

  fireEvent.keyDown(slider, { key: 'ArrowRight' });
  expect(slider.getAttribute('aria-valuetext')).toBe('3, Strong');
  expect(within(step2).getByText('Strong', { selector: '[data-testid="strength-current"]' })).toBeTruthy();
});

it('names the tobacco in the summary and each part once in the footer, with the running price', async () => {
  await renderPage();
  pickHookah('Virginia');
  const summary = screen.getByRole('heading', { name: 'Your selection' }).closest('section')!;
  expect(summary.textContent).not.toContain('undefined');
  expect(summary.textContent).toContain('Tobacco: Virginia');
  expect(summary.textContent).toContain('Strength: 2 · Medium');
  expect(within(summary).getByTestId('build-price').textContent).toBe('85 Lei');

  expect(footer().textContent).toMatch(/Virginia\s*·\s*Medium/);
  expect(footer().textContent!.match(/Virginia/g)).toHaveLength(1);
  expect(within(footer()).getByTestId('build-price').textContent).toBe('85 Lei');

  fireEvent.click(within(section(/^Extras/)).getByRole('button', { name: /LED Hookah/ }));
  expect(within(summary).getByTestId('build-price').textContent).toBe('115 Lei');
  expect(within(footer()).getByTestId('build-price').textContent).toBe('115 Lei');
});

it('carries the strength label on the cart line', async () => {
  await renderPage();
  pickHookah('Virginia');
  pickFlavor('Menta');
  fireEvent.click(within(footer()).getByRole('button', { name: 'Add to Cart' }));
  expect(cartSpy.items).toHaveLength(1);
  expect(cartSpy.items[0]).toMatchObject({ type: 'custom', tobaccoType: 'virginia', tobaccoStrength: 2, strengthLabel: 'Medium', price: 85 });
});

const buildAndAdd = () => {
  pickHookah('Virginia');
  pickFlavor('Menta');
  fireEvent.click(within(footer()).getByRole('button', { name: 'Add to Cart' }));
};

it('after Add stays in place, resets the builder and focuses View Cart, with no toast', async () => {
  await renderPage();
  buildAndAdd();
  expect(window.scrollTo).not.toHaveBeenCalled();
  expect(toast).not.toHaveBeenCalled();
  expect(within(section(/^Step 2/)).getByText('Pick a hookah first')).toBeTruthy();
  const viewCart = within(footer()).getByRole('button', { name: 'View Cart' });
  expect(document.activeElement).toBe(viewCart);
});

it('offers "Save as favourite?" inline in the footer, never as a dialog, for 8 s', async () => {
  vi.useFakeTimers();
  await renderPage();
  buildAndAdd();
  expect(screen.queryByRole('dialog')).toBeNull();
  const offer = within(footer()).getByRole('group', { name: 'Save as favourite?' });
  expect(within(offer).getByRole('button', { name: 'Save' })).toBeTruthy();
  expect(within(offer).getByRole('button', { name: 'No thanks' })).toBeTruthy();
  act(() => { vi.advanceTimersByTime(7900); });
  expect(within(footer()).queryByRole('group', { name: 'Save as favourite?' })).toBeTruthy();
  act(() => { vi.advanceTimersByTime(200); });
  expect(within(footer()).queryByRole('group', { name: 'Save as favourite?' })).toBeNull();
});

it('Save in the inline offer saves the build as a favourite', async () => {
  await renderPage();
  buildAndAdd();
  const offer = within(footer()).getByRole('group', { name: 'Save as favourite?' });
  await act(async () => { fireEvent.click(within(offer).getByRole('button', { name: 'Save' })); });
  expect(favorites.add).toHaveBeenCalledWith('u1', expect.objectContaining({ kind: 'custom', hookahId: 'h-v' }));
  expect(within(footer()).queryByRole('group', { name: 'Save as favourite?' })).toBeNull();
});

it('No thanks closes the offer, and a guest gets no offer', async () => {
  await renderPage();
  buildAndAdd();
  fireEvent.click(within(footer()).getByRole('button', { name: 'No thanks' }));
  expect(within(footer()).queryByRole('group', { name: 'Save as favourite?' })).toBeNull();
  cleanup();

  auth.user = null;
  await renderPage();
  buildAndAdd();
  expect(within(footer()).queryByRole('group', { name: 'Save as favourite?' })).toBeNull();
});

it('adds a recommended mix and the hookah of the day without a toast or a scroll', async () => {
  await renderPage();
  fireEvent.click(screen.getAllByRole('button', { name: 'Add' })[0]);
  fireEvent.click(screen.getByRole('button', { name: /^Virginia/ , hidden: false }));
  expect(cartSpy.items).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Order' }));
  expect(cartSpy.items).toHaveLength(2);
  expect(toast).not.toHaveBeenCalled();
  expect(window.scrollTo).not.toHaveBeenCalled();
});

it('pads the page end by the bottom bar plus the order card above it', async () => {
  const { container } = await renderPage();
  const cls = (container.firstElementChild as HTMLElement).className;
  expect(cls).toContain('var(--order-footer-h,0px)_+_var(--order-tracker-h,0px)');
});

it('hides placeholder mix categories and keeps real ones', async () => {
  await renderPage();
  const mixes = screen.getByRole('heading', { level: 2, name: 'Recommended Mixes' }).closest('section')!;
  expect(mixes.textContent).not.toMatch(/Categor(y|ie)/);
  expect(within(mixes).getByText('Fruity')).toBeTruthy();
});

it('uses amber-700 + white, 44 px, for Add and Order', async () => {
  await renderPage();
  const buttons = [...screen.getAllByRole('button', { name: 'Add' }), screen.getByRole('button', { name: 'Order' })];
  for (const b of buttons) {
    expect(b.className).toContain('bg-amber-700');
    expect(b.className).toContain('text-white');
    expect(b.className).toContain('h-11');
    expect(b.className).not.toContain('bg-amber-600');
  }
});

it('keeps the hookah of the day heading on one line and never wraps its price', async () => {
  await renderPage();
  const card = screen.getByTestId('hookah-of-the-day');
  expect(within(card).getByText('Hookah of the day').className).toContain('whitespace-nowrap');
  expect(within(card).getByText('95 Lei').className).toContain('whitespace-nowrap');
  const name = within(card).getByRole('heading', { name: 'Darkblend' });
  expect(name.className).not.toContain('truncate');
});

it('shows a short welcome card with the full text behind "More about Turbo"', async () => {
  await renderPage();
  expect(screen.getByRole('heading', { name: 'Welcome to Turbo' })).toBeTruthy();
  expect(screen.queryByText(/Every flavour tells your story/)).toBeNull();
  const more = screen.getByRole('button', { name: 'More about Turbo' });
  expect(more.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(more);
  expect(more.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByText(/Every flavour tells your story/)).toBeTruthy();
});

it('save mode still saves the build as a favourite and orders nothing', async () => {
  await renderPage('/save-favourite');
  expect(screen.queryByRole('button', { name: 'Order' })).toBeNull();
  pickHookah('Virginia');
  pickFlavor('Menta');
  expect(within(footer()).queryByTestId('build-price')).toBeNull();
  await act(async () => { fireEvent.click(within(footer()).getByRole('button', { name: 'Save to favourites' })); });
  expect(favorites.add).toHaveBeenCalledWith('u1', expect.objectContaining({ kind: 'custom', hookahId: 'h-v', tobaccoStrength: 2 }));
  expect(cartSpy.items).toHaveLength(0);
  expect(screen.getByTestId('where').textContent).toBe('/account');
});

const CALL = 'Call the shisha master';

it('puts the shisha master help card just above Step 1, not under the welcome card', async () => {
  await renderPage();
  const card = screen.getByTestId('shisha-master-card');
  expect(card.textContent).toContain('Not sure what to pick? The shisha master will help you choose.');
  const step1 = section(/^Step 1/);
  expect(card.compareDocumentPosition(step1) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // Nothing between the card and Step 1.
  expect(card.closest('section')!.nextElementSibling).toBe(step1);
  const welcome = screen.getByRole('button', { name: /More about Turbo/ }).closest('section')!;
  expect(within(welcome).queryByRole('button', { name: CALL })).toBeNull();
  expect(waiter.watch).toHaveBeenCalledWith('table-5');
});

it('keeps a compact Shisha master button at the left of the bottom bar, even with an empty cart', async () => {
  await renderPage();
  const bar = footer();
  const compact = within(bar).getByRole('button', { name: CALL });
  expect(compact.textContent).toBe('Shisha master');
  expect(compact.className).toContain('h-11');
  pickHookah('Virginia');
  vi.mocked(Element.prototype.scrollIntoView).mockClear();
  const left = within(footer()).getByRole('button', { name: CALL });
  // First control in the bar, and tapping it does not jump to the summary.
  expect(within(footer()).getAllByRole('button')[0]).toBe(left);
  fireEvent.click(left);
  expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  expect(waiter.call).toHaveBeenCalledWith('table-5', 'u1');
});

it('save mode offers no shisha master call and watches nothing', async () => {
  await renderPage('/save-favourite');
  expect(screen.queryByRole('button', { name: CALL })).toBeNull();
  expect(screen.queryByTestId('shisha-master-card')).toBeNull();
  expect(waiter.watch).not.toHaveBeenCalled();
});

it('on phones the build bar is two rows: the summary, then the call button, price and Add', async () => {
  await renderPage();
  pickHookah('Virginia');
  pickFlavor('Menta');
  const summary = within(footer()).getByTestId('build-summary');
  const actions = within(footer()).getByTestId('build-actions');
  // Row 1 first, full width; row 2 after it.
  expect(summary.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(summary.parentElement!.className).toMatch(/(^|\s)flex-col(\s|$)/);
  expect(summary.parentElement!.className).toContain('sm:flex-row');
  expect(within(summary).queryAllByRole('button')).toHaveLength(0);
  expect(summary.textContent).toContain('Virginia');
  // Chips wrap and stay inside the row instead of overflowing onto the price.
  const chip = within(summary).getByText(/Menta/).closest('span[class*="rounded-full"]')!;
  expect(chip.className).toContain('max-w-full');
  const row2 = within(actions).getAllByRole('button');
  expect(row2[0]).toBe(within(actions).getByRole('button', { name: CALL }));
  expect(row2[row2.length - 1].textContent).toBe('Add to Cart');
  expect(within(actions).getByTestId('build-price')).toBeTruthy();
});

it('a called shisha master shows in the build bar without a Cancel; the help card keeps it', async () => {
  await renderPage();
  pickHookah('Virginia');
  fireEvent.click(within(footer()).getByRole('button', { name: CALL }));
  await act(async () => {});
  expect(within(footer()).getByText('Coming')).toBeTruthy();
  expect(within(footer()).queryByRole('button', { name: /cancel/i })).toBeNull();
  expect(within(screen.getByTestId('shisha-master-card')).getByRole('button', { name: /cancel/i })).toBeTruthy();
});

it('shows recommended mixes as a list, never a horizontal carousel', async () => {
  await renderPage();
  expect(screen.getByRole('list', { name: 'Recommended mixes' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Next slide|Previous slide/ })).toBeNull();
  expect(document.querySelector('[aria-roledescription="carousel"]')).toBeNull();
});
