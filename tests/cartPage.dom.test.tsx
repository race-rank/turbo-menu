// @vitest-environment jsdom
import './support/animationEvents';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React, { useEffect } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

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
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

vi.mock('../src/services/authService', () => ({ ensureSignedIn: vi.fn(async () => ({ uid: 'u1' })) }));
vi.mock('../src/services/orderService', () => ({
  submitOrder: vi.fn(async (o: { total: number; table: string }) => ({ orderId: 'abcdefgh123', total: o.total, table: o.table })),
}));
vi.mock('../src/services/userService', () => ({ recordOrderPlaced: vi.fn(async () => undefined) }));
vi.mock('../src/services/nowSmokingService', () => ({ shareWhatImSmoking: vi.fn(async () => undefined) }));
vi.mock('../src/contexts/OrderTrackingContext', () => ({ useOrderTracking: () => ({ addOrder: vi.fn() }) }));
vi.mock('../src/hooks/use-toast', () => ({ toast: vi.fn() }));

const { default: Cart } = await import('../src/pages/Cart');
const { CartProvider, useCart } = await import('../src/contexts/CartContext');
const { rememberMenu } = await import('../src/services/menuNav');

const Where = () => <p data-testid="where">{useLocation().pathname}</p>;
function Seed() {
  const { addItem } = useCart();
  useEffect(() => {
    addItem({ id: 'drink:1', comboId: 'drink:1', type: 'drink', productId: 1, name: 'Negroni', price: 35, image: '', table: '/table-5' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
const renderCart = () => render(
  <CartProvider>
    <Seed />
    <MemoryRouter initialEntries={['/cart']}>
      <Routes>
        <Route path="/cart" element={<Cart />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  </CartProvider>,
);

beforeEach(() => { localStorage.setItem('turbo-table', '/table-5'); });
afterEach(() => { cleanup(); localStorage.clear(); });

it('labels the row controls and the back button', () => {
  renderCart();
  expect(screen.getByRole('button', { name: 'One less Negroni' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'One more Negroni' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Remove Negroni' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Back to menu' })).toBeTruthy();
  // The count reads "Quantity 1": a hidden prefix, not an aria-label on a span.
  expect(screen.getByText('Quantity', { exact: false }).parentElement?.textContent).toBe('Quantity 1');
});

it('keeps the row controls in the row, wrapping below only when they do not fit', () => {
  renderCart();
  const controls = screen.getByRole('button', { name: 'One less Negroni' }).parentElement!;
  expect(controls.className).toContain('ml-auto');
  expect(controls.parentElement!.className).toContain('flex-wrap');
  expect(within(controls.parentElement!).getByText('Negroni')).toBeTruthy();
});

it('back goes to the hookah table when no menu was remembered', () => {
  renderCart();
  fireEvent.click(screen.getByRole('button', { name: 'Back to menu' }));
  expect(screen.getByTestId('where').textContent).toBe('/table-5');
});

it('back goes to the hookah table after the hookah menu', () => {
  rememberMenu('hookah');
  renderCart();
  fireEvent.click(screen.getByRole('button', { name: 'Back to menu' }));
  expect(screen.getByTestId('where').textContent).toBe('/table-5');
});

it('back goes to the drinks menu when the customer came from drinks', () => {
  rememberMenu('drinks');
  renderCart();
  fireEvent.click(screen.getByRole('button', { name: 'Back to menu' }));
  expect(screen.getByTestId('where').textContent).toBe('/drinks/table-5');
});

it('after ordering from drinks, "Back to menu now" returns to /drinks/table-5', async () => {
  rememberMenu('drinks');
  renderCart();
  // The Submit in the total card, not the footer's copy.
  const totalCard = screen.getByText('Total:').closest('div.p-6') as HTMLElement;
  await act(async () => { fireEvent.click(within(totalCard).getByRole('button', { name: 'Submit Order' })); });
  expect(await screen.findByText('Table 5')).toBeTruthy();
  expect(screen.getByText('1 × Negroni')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Back to menu now' }));
  expect(screen.getByTestId('where').textContent).toBe('/drinks/table-5');
});

it('Clear cart asks first and only clears on confirm', async () => {
  renderCart();
  fireEvent.click(screen.getByRole('button', { name: 'Clear cart' }));
  expect(await screen.findByRole('alertdialog')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Keep items' }));
  expect(screen.getByText('Negroni')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Clear cart' }));
  expect(screen.getByRole('button', { name: 'Keep items' }).className).toContain('h-11');
  expect(screen.getByRole('button', { name: 'Yes, clear' }).className).toContain('h-11');
  fireEvent.click(await screen.findByRole('button', { name: 'Yes, clear' }));
  expect(await screen.findByText('Your cart is empty')).toBeTruthy();
  // Focus lands on the way forward, not on <body> where the trigger was.
  const start = screen.getByRole('button', { name: 'Start Shopping' });
  await waitFor(() => expect(document.activeElement).toBe(start));
  await new Promise((r) => setTimeout(r, 20));
  expect(document.activeElement).toBe(start);
});

it('shows each line total once there is more than one', () => {
  renderCart();
  expect(screen.queryByText(/×/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'One more Negroni' }));
  expect(screen.getByText('2 × 35 Lei = 70 Lei')).toBeTruthy();
});

it('shows the tobacco and its strength label on a custom hookah line', () => {
  function SeedCustom() {
    const { addItem } = useCart();
    useEffect(() => {
      addItem({
        id: 'custom-1', comboId: 'custom:1', type: 'custom', name: 'Custom Mix', price: 85, image: '', table: '/table-5',
        hookah: 'Virginia', tobaccoType: 'virginia', tobaccoStrength: 3, strengthLabel: 'Strong', flavors: ['Menta'],
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
  }
  render(
    <CartProvider>
      <SeedCustom />
      <MemoryRouter initialEntries={['/cart']}>
        <Routes><Route path="/cart" element={<Cart />} /></Routes>
      </MemoryRouter>
    </CartProvider>,
  );
  // The hookah is named after its tobacco: one line, not "Hookah: Virginia / Tobacco: Virginia".
  expect(screen.getByText('Virginia · Strong')).toBeTruthy();
  expect(screen.queryByText(/^Hookah:/)).toBeNull();
});

it('pads the page end by the bottom bar plus the live order card, so Submit is never covered', () => {
  const { container } = renderCart();
  const cls = (container.firstElementChild as HTMLElement).className;
  expect(cls).toContain('var(--order-footer-h,0px)_+_var(--order-tracker-h,0px)');
});
