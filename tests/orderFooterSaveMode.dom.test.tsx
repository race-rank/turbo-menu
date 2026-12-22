// @vitest-environment jsdom
import './support/animationEvents';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import React, { useEffect, useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { CartProvider, useCart } from '../src/contexts/CartContext';
import { OrderFooter, type BuildState } from '../src/components/layout/OrderFooter';

afterEach(cleanup);

// StickyFooter measures itself; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const build: BuildState = {
  hookahName: 'Darkblend', tobaccoLabel: 'Darkblend · Standard',
  flavors: [{ id: 'mint', name: 'Mint' }], flavorMax: 3, complete: true, onAdd: () => {},
};

/** Puts one item in the cart, so the cart summary would normally show. */
function WithCartItem({ children }: { children: React.ReactNode }) {
  const { addItem } = useCart();
  // Once: addItem is a new function on every render, so depending on it loops.
  useEffect(() => {
    addItem({ id: 'x', type: 'mix', name: 'Turbo Mix', price: 100, image: '', comboId: 'mix:x', table: '/table-1' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <>{children}</>;
}

const renderFooter = (props: React.ComponentProps<typeof OrderFooter>) => render(
  <MemoryRouter>
    <CartProvider>
      <WithCartItem>
        <OrderFooter {...props} />
      </WithCartItem>
    </CartProvider>
  </MemoryRouter>,
);

describe('OrderFooter in save mode', () => {
  it('offers to save the build instead of adding it to the cart', () => {
    renderFooter({ build, saveMode: true });

    expect(screen.getByRole('button', { name: 'Save to favourites' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add to Cart' })).toBeNull();
  });

  it('shows no cart summary while nothing is being built', () => {
    renderFooter({ build: { ...build, hookahName: null, tobaccoLabel: null, flavors: [] }, saveMode: true });

    expect(screen.queryByRole('button', { name: 'View Cart' })).toBeNull();
  });

  it('is unchanged outside save mode', () => {
    renderFooter({ build });

    expect(screen.getByRole('button', { name: 'Add to Cart' })).toBeTruthy();
  });
});

describe('cart bar bump', () => {
  afterEach(() => { vi.useRealTimers(); });

  /** Exposes the cart's add/remove and lets a test mount the footer later. */
  let add: () => void = () => {};
  let setQty: (n: number) => void = () => {};
  let showFooter: (show: boolean) => void = () => {};
  function Harness({ footer, initiallyShown = true }: { footer: React.ReactNode; initiallyShown?: boolean }) {
    const { addItem, updateQuantity } = useCart();
    const [shown, setShown] = useState(initiallyShown);
    add = () => addItem({ id: 'y', type: 'mix', name: 'Mix', price: 10, image: '', comboId: 'mix:y', table: '/table-1' });
    setQty = (n) => updateQuantity('y', n);
    showFooter = setShown;
    return <>{shown && footer}</>;
  }
  const renderBar = (footer: React.ReactNode = <OrderFooter />, initiallyShown = true) => render(
    <MemoryRouter>
      <CartProvider>
        <Harness footer={footer} initiallyShown={initiallyShown} />
      </CartProvider>
    </MemoryRouter>,
  );
  const bumping = () => screen.getByTestId('cart-bar').getAttribute('data-bump');

  it('never wraps the count or the total (large text on narrow phones)', () => {
    renderBar();
    act(() => add());
    act(() => add());
    expect(screen.getByText('2 items').className).toMatch(/\bwhitespace-nowrap\b/);
    expect(screen.getByText('20 Lei').className).toMatch(/\bwhitespace-nowrap\b/);
    expect(screen.getByRole('button', { name: 'View Cart' }).className).toMatch(/\bwhitespace-nowrap\b/);
  });

  it('says "1 item", bumps when the count goes up, and clears after the pulse', () => {
    vi.useFakeTimers();
    renderBar();
    act(() => add());
    expect(screen.getByText('1 item')).toBeTruthy();
    expect(bumping()).toBe('true');
    // No animationend needed: reduced-motion users never get one.
    act(() => { vi.advanceTimersByTime(350); });
    expect(bumping()).toBe('false');
  });

  it('does not bump on mount when the cart already has items', () => {
    renderBar(<OrderFooter />, false);
    act(() => add());
    act(() => showFooter(true));
    expect(bumping()).toBe('false');
  });

  it('does not bump when the count goes down', () => {
    vi.useFakeTimers();
    renderBar();
    act(() => add());
    act(() => add());
    act(() => { vi.advanceTimersByTime(350); });
    expect(screen.getByText('2 items')).toBeTruthy();
    act(() => setQty(1));
    expect(screen.getByText('1 item')).toBeTruthy();
    expect(bumping()).toBe('false');
  });

  it('restarts the pulse on a fast second add', () => {
    vi.useFakeTimers();
    renderBar();
    act(() => add());
    const first = screen.getByTestId('cart-bump');
    act(() => { vi.advanceTimersByTime(200); });
    act(() => add());
    // A new element, so the CSS animation starts again from 0.
    expect(screen.getByTestId('cart-bump')).not.toBe(first);
    act(() => { vi.advanceTimersByTime(200); });
    expect(bumping()).toBe('true');
    act(() => { vi.advanceTimersByTime(150); });
    expect(bumping()).toBe('false');
  });

  it('does not start a bump while the build footer hides the cart bar', () => {
    const ui = (footer: React.ReactNode) => (
      <MemoryRouter>
        <CartProvider>
          <Harness footer={footer} />
        </CartProvider>
      </MemoryRouter>
    );
    const { rerender } = render(ui(<OrderFooter build={build} />));
    act(() => add());
    expect(screen.queryByTestId('cart-bar')).toBeNull();
    // The bar comes back later: no stale pulse from the add it never showed.
    rerender(ui(<OrderFooter />));
    expect(bumping()).toBe('false');
  });
});
