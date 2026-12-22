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
    { id: 'h-m', name: 'Mix', price: 90, image: '', isActive: true, createdAt: now, updatedAt: now },
  ],
  tobaccoTypes: [
    { id: 'doc-virginia', name: 'Virginia', description: 'Virginia', type: 'virginia', image: '', strengthRange: { min: 1, max: 3 }, isActive: true, createdAt: now, updatedAt: now },
    { id: 'doc-darkblend', name: 'Darkblend', description: 'Darkblend', type: 'darkblend', image: '', strengthRange: { min: 6, max: 9 }, isActive: true, createdAt: now, updatedAt: now },
    { id: 'doc-mix', name: 'Mix', description: 'Mix', type: 'mix', image: '', strengthRange: { min: 3, max: 7 }, isActive: true, createdAt: now, updatedAt: now },
  ],
  flavors: [
    { id: 'f-mint', name: 'Menta', image: '', compatibleTobaccoTypes: ['virginia', 'darkblend'], isActive: true, createdAt: now, updatedAt: now },
    { id: 'f-grape', name: 'Struguri', image: '', compatibleTobaccoTypes: ['virginia'], isActive: true, createdAt: now, updatedAt: now },
    { id: 'f-cereal', name: 'Cereale cu lapte', image: '', compatibleTobaccoTypes: ['virginia'], isActive: true, createdAt: now, updatedAt: now },
    { id: 'f-soc', name: 'Soc', nameEn: 'Elder blossom', image: '', compatibleTobaccoTypes: ['virginia'], isActive: true, createdAt: now, updatedAt: now },
  ],
  recommendedMixes: [
    { id: 'm1', name: 'Turbo Mix', price: 90, category: 'Categorie', mainImage: '', flavorImages: [], bgColor: '', promoText: 'Guess the three flavours', isActive: true, createdAt: now, updatedAt: now },
    { id: 'm2', name: 'Berry Blast', price: 95, category: 'Fruity', mainImage: '', flavorImages: [], bgColor: '', promoText: 'Best seller', contents: 'Blueberry, raspberry and mint', isActive: true, createdAt: now, updatedAt: now },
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
  expect(slider.getAttribute('aria-valuetext')).toBe('2, Standard');
  expect(slider.className).toContain('h-11');
  const step2 = section(/^Step 2/);
  expect(within(step2).getByTestId('strength-min').textContent).toBe('Milder');
  expect(within(step2).getByTestId('strength-max').textContent).toBe('Stronger');

  expect(step2.textContent).toContain('How strong should your Virginia be? Standard is how we usually serve it.');
  expect(within(step2).getByTestId('strength-current').textContent).toBe('Standard');

  fireEvent.keyDown(slider, { key: 'ArrowRight' });
  expect(slider.getAttribute('aria-valuetext')).toBe('3, Stronger');
  expect(within(step2).getByText('Stronger', { selector: '[data-testid="strength-current"]' })).toBeTruthy();
});

it('names the tobacco in the summary and each part once in the footer, with the running price', async () => {
  await renderPage();
  pickHookah('Virginia');
  const summary = screen.getByRole('heading', { name: 'Your selection' }).closest('section')!;
  expect(summary.textContent).not.toContain('undefined');
  expect(summary.textContent).toContain('Tobacco: Virginia');
  expect(summary.textContent).toContain('Strength: 2 · Standard');
  expect(within(summary).getByTestId('build-price').textContent).toBe('85 Lei');

  expect(footer().textContent).toMatch(/Virginia\s*·\s*Standard/);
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
  expect(cartSpy.items[0]).toMatchObject({ type: 'custom', tobaccoType: 'virginia', tobaccoStrength: 2, strengthLabel: 'Standard', price: 85 });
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
  const chip = within(summary).getByText(/Mint/).closest('span[class*="rounded-full"]')!;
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

const flavourCard = (name: RegExp) => within(section(/^Step 3/)).getByRole('button', { name });
const search = () => within(section(/^Step 3/)).getByRole('textbox', { name: 'Search flavours' });

it('flavour cards show the English name on up to 2 lines, the Romanian name below it', async () => {
  await renderPage();
  pickHookah('Virginia');
  const card = flavourCard(/Cereal with milk/);
  const english = within(card).getByText('Cereal with milk');
  expect(english.className).toContain('line-clamp-2');
  expect(english.className).not.toContain('truncate');
  const romanian = within(card).getByText('Cereale cu lapte');
  expect(romanian.className).toContain('text-turbo-muted');
  expect(english.compareDocumentPosition(romanian) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // The English name typed in admin wins over the draft.
  expect(within(flavourCard(/Elder blossom/)).getByText('Soc')).toBeTruthy();
  // The selection line uses the same English name.
  fireEvent.click(card);
  expect(section(/^Step 3/).textContent).toContain('Selected flavours: 1/3Cereal with milk');
});

it('the cart line keeps the Romanian flavour name for the shisha master', async () => {
  await renderPage();
  pickHookah('Virginia');
  pickFlavor('Menta');
  fireEvent.click(within(footer()).getByRole('button', { name: 'Add to Cart' }));
  expect(cartSpy.items[0]).toMatchObject({ flavors: ['Menta'] });
});

it('search finds flavours in either language and through synonyms', async () => {
  await renderPage();
  pickHookah('Virginia');
  fireEvent.change(search(), { target: { value: 'mint' } });
  expect(flavourCard(/Menta/)).toBeTruthy();
  expect(within(section(/^Step 3/)).queryByRole('button', { name: /Struguri/ })).toBeNull();
  fireEvent.change(search(), { target: { value: 'GRAPE' } });
  expect(flavourCard(/Struguri/)).toBeTruthy();
  fireEvent.change(search(), { target: { value: 'cereale' } });
  expect(flavourCard(/Cereal with milk/)).toBeTruthy();
});

it('says when no flavour matches, with Clear and Ask the shisha master', async () => {
  await renderPage();
  pickHookah('Virginia');
  fireEvent.change(search(), { target: { value: 'durian' } });
  const empty = within(section(/^Step 3/)).getByTestId('flavour-search-empty');
  // Only the message is a live region; the provider announces the call itself.
  expect(within(empty).getByRole('status').textContent).toBe('No flavour found for "durian"');
  fireEvent.click(within(empty).getByRole('button', { name: 'Ask the shisha master' }));
  await act(async () => {});
  expect(waiter.call).toHaveBeenCalledWith('table-5', 'u1');
  expect(within(section(/^Step 3/)).getByTestId('flavour-search-empty').textContent).toContain('The shisha master is coming');

  fireEvent.click(within(section(/^Step 3/)).getByRole('button', { name: 'Clear search' }));
  expect((search() as HTMLInputElement).value).toBe('');
  expect(within(section(/^Step 3/)).queryByText(/No flavour found/)).toBeNull();
  expect(flavourCard(/Struguri/)).toBeTruthy();
  expect(document.activeElement).toBe(search());
});

it('save mode: the empty search state offers Clear only', async () => {
  await renderPage('/save-favourite');
  pickHookah('Virginia');
  fireEvent.change(search(), { target: { value: 'durian' } });
  const empty = within(section(/^Step 3/)).getByTestId('flavour-search-empty');
  expect(within(empty).queryByRole('button', { name: 'Ask the shisha master' })).toBeNull();
  expect(within(section(/^Step 3/)).getByRole('button', { name: 'Clear search' })).toBeTruthy();
});

it('Step 1 tiles explain the tobacco with a one-line description and a strength badge', async () => {
  await renderPage();
  const step1 = section(/^Step 1/);
  const virginia = within(step1).getByRole('button', { name: /^Virginia/ });
  // The admin description only repeats the name, so the draft shows.
  expect(virginia.textContent).toContain('Light and sweet, the easiest start for first-timers.');
  expect(within(virginia).getByTestId('strength-badge').textContent).toBe('Light');
  expect(virginia.getAttribute('aria-label')).toBe('Virginia, 85 Lei, Light');
  const describedBy = virginia.getAttribute('aria-describedby')!;
  expect(document.getElementById(describedBy)!.textContent).toBe('Light and sweet, the easiest start for first-timers.');
  const dark = within(step1).getByRole('button', { name: /^Darkblend/ });
  expect(within(dark).getByTestId('strength-badge').textContent).toBe('Strong');
});

it('mix cards show what is in them when set, else the promo text', async () => {
  await renderPage();
  const list = screen.getByRole('list', { name: 'Recommended mixes' });
  const [turbo, berry] = within(list).getAllByRole('listitem');
  expect(berry.textContent).toContain("What's in it: Blueberry, raspberry and mint");
  expect(berry.textContent).not.toContain('Best seller');
  expect(turbo.textContent).toContain('Guess the three flavours');
  expect(turbo.textContent).not.toContain("What's in it");
});

it('on phones the cart bar is two rows too: count and total, then the call button and View Cart', async () => {
  await renderPage();
  buildAndAdd();
  const bar = within(footer()).getByTestId('cart-bar');
  const summary = within(bar).getByTestId('cart-summary');
  const actions = within(bar).getByTestId('cart-actions');
  expect(bar.className).toMatch(/(^|\s)flex-col(\s|$)/);
  expect(bar.className).toContain('sm:flex-row');
  expect(summary.compareDocumentPosition(actions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(summary).queryAllByRole('button')).toHaveLength(0);
  expect(summary.textContent).toContain('1 item');
  expect(summary.textContent).toContain('85 Lei');
  // Row 2 wraps rather than letting a long called pill push into View Cart.
  expect(actions.className).toContain('flex-wrap');
  const row2 = within(actions).getAllByRole('button');
  expect(row2[0]).toBe(within(actions).getByRole('button', { name: CALL }));
  expect(row2[row2.length - 1].textContent).toBe('View Cart');
  // The "Save as favourite?" row stays below, its own row.
  const offer = within(footer()).getByRole('group', { name: 'Save as favourite?' });
  expect(bar.contains(offer)).toBe(false);
});

it('puts the results straight under the search box; the selection row sits above it', async () => {
  await renderPage();
  pickHookah('Virginia');
  const step3 = section(/^Step 3/);
  const controls = [...step3.querySelectorAll('button, input')];
  const at = controls.indexOf(search());
  expect(controls.indexOf(within(step3).getByRole('button', { name: /Random Mix/ }))).toBeLessThan(at);
  expect(controls.indexOf(within(step3).getByRole('button', { name: /Clear All/ }))).toBeLessThan(at);
  expect(controls[at + 1]).toBe(flavourCard(/Menta/));
});

it('a fourth flavour gets an inline line under the search, not a toast', async () => {
  await renderPage();
  pickHookah('Virginia');
  for (const name of ['Menta', 'Struguri', 'Cereale']) pickFlavor(name);
  pickFlavor('Soc');
  expect(toast).not.toHaveBeenCalled();
  const notice = within(section(/^Step 3/)).getByTestId('flavour-limit');
  expect(notice.getAttribute('role')).toBe('status');
  expect(notice.textContent).toBe("You've picked 3 flavours. Remove one to change.");
  expect(flavourCard(/Soc/).getAttribute('aria-pressed')).toBe('false');
  pickFlavor('Menta');
  expect(notice.textContent).toBe('');
});

it('Mix hookah: one line explains the doubled flavours, and the tag reads "on Virginia"', async () => {
  await renderPage();
  pickHookah('Mix');
  const step3 = section(/^Step 3/);
  expect(step3.textContent).toContain('Mix hookah: pick each flavour on Virginia or Darkblend tobacco.');
  const onVirginia = within(step3).getAllByRole('button', { name: /Menta/ });
  expect(onVirginia.map((b) => within(b).getByTestId('variant-tag').textContent).sort()).toEqual(['on Darkblend', 'on Virginia']);
  cleanup();
  await renderPage();
  pickHookah('Virginia');
  expect(section(/^Step 3/).textContent).not.toContain('Mix hookah:');
});

it('names the header cart button with its count', async () => {
  await renderPage();
  expect(screen.getByRole('button', { name: 'Cart, empty' })).toBeTruthy();
  buildAndAdd();
  expect(screen.getByRole('button', { name: 'Cart, 1 item' })).toBeTruthy();
});

it('keeps user-facing copy on "flavours"', async () => {
  await renderPage();
  pickHookah('Virginia');
  expect(document.body.textContent).not.toMatch(/flavor/i);
});

it('the hookah of the day carries the same strength badge as its Step 1 tile', async () => {
  await renderPage();
  const card = screen.getByTestId('hookah-of-the-day');
  expect(within(card).getByTestId('strength-badge').textContent).toBe('Strong');
  const tile = within(section(/^Step 1/)).getByRole('button', { name: /^Darkblend/ });
  expect(within(card).getByTestId('strength-badge').className).toBe(within(tile).getByTestId('strength-badge').className);
});
