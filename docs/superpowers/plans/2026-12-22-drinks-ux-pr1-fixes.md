# Drinks UX PR 1: Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the problems all four drinks personas hit:
- the post-order return to the hookah page
- the raw "/table-5" label
- the add-toast covering the header
- the cart breaking at large text
- small tap targets
- low-contrast Add
- missing accessible names
- "1 items"
- unguarded Clear Cart

**Architecture:**
- A small pure module `src/services/menuNav.ts` owns:
  - "which menu did the customer come from" (`rememberMenu` / `menuHome`)
  - display helpers (`tableLabel`, `pluralItems`)
- The Cart, the order overlay, the footer and the drinks page consume it.
- UI changes are Tailwind-only and need no new dependencies. The AlertDialog and the animations already exist.

**Tech Stack:**
- React 18, React Router 6, TypeScript, Tailwind + shadcn/ui
- Vitest + Testing Library (jsdom per-file via `// @vitest-environment jsdom`)

Spec: `docs/superpowers/specs/2026-12-22-drinks-usability-design.md`, section "PR 1".

**Working directory:** `/private/tmp/claude-501/-Users-alexalbu-Projects-others-race-rank-mega/33d68aed-3fb7-46d8-89ad-6c97aafdd58a/scratchpad/wt/drinks-ux`. The branch is `feat/drinks-ux` and `node_modules` is a symlink.

**Test commands:**
- A single test file, no emulator needed: `npx vitest run tests/<file>`
- The full suite starts emulators. Run it only in the final task: `PATH=/opt/homebrew/opt/openjdk/bin:$PATH npm test`
- Type check: `npx tsc --noEmit -p tsconfig.app.json`. It has 4 known errors in `src/services/firebaseService.ts` (lines 265, 266, 283, 284). Add no new ones.

**Never run** `npm run dev` or `vite preview`, because both talk to production Firebase.

**Commits:** end every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

**jsdom storage:** in these tests Node's own Web Storage globals shadow jsdom's and are undefined. Every DOM or storage test file must start with the `MemoryStorage` shim from `tests/drinksPage.dom.test.tsx` (lines 10–21). Copy it as-is.

---

## File map

| File | Change |
|---|---|
| `src/services/menuNav.ts` | **Create.** `rememberMenu`, `menuHome`, `tableLabel`, `pluralItems`, `LAST_MENU_STORAGE_KEY` |
| `tests/menuNav.test.ts` | **Create.** Unit tests |
| `src/pages/Drinks.tsx` | `rememberMenu('drinks')`. Drop the add toast and the `toasted` ref. Header cart a11y + 44 px. Chips min 44 px |
| `src/pages/Index.tsx` | `rememberMenu('hookah')` in the existing table effect (around line 739) |
| `src/pages/Cart.tsx` | `menuHome()` replaces the local `getTableHome`. Pass items to the overlay. Wrapping rows, 44 px labelled controls. Clear cart moves to the top with an AlertDialog. Header back button 44 px + label |
| `src/components/OrderPlacedOverlay.tsx` | `tableLabel`, an items list (max 6 + "+N more"), 6 s countdown |
| `src/components/layout/OrderFooter.tsx` | `pluralItems`. Bump animation when the count goes up |
| `tailwind.config.ts` | `cart-bump` keyframes + animation |
| `src/components/drinks/DrinkQuantityControl.tsx` | 44 px targets, amber-700, focus ring |
| `src/components/NavigationSidebar.tsx` | Trigger button 44 px (shared with the hookah page: size only) |
| `tests/orderPlacedOverlay.dom.test.tsx` | **Create** |
| `tests/cartPage.dom.test.tsx` | **Create** |
| `tests/drinksPage.dom.test.tsx` | Update the toast expectations. Add the remember-menu and a11y tests |
| `tests/orderFooterSaveMode.dom.test.tsx` | Update any "items" text expectation, if present |

---

### Task 1: `menuNav` helpers

**Files:**
- Create: `src/services/menuNav.ts`
- Test: `tests/menuNav.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// tests/menuNav.test.ts
import { afterEach, describe, expect, it } from 'vitest';

class MemoryStorage {
  private store = new Map<string, string>();
  getItem(key: string) { return this.store.get(key) ?? null; }
  setItem(key: string, value: string) { this.store.set(key, String(value)); }
  removeItem(key: string) { this.store.delete(key); }
  clear() { this.store.clear(); }
}
Object.defineProperty(globalThis, 'localStorage', { value: new MemoryStorage(), configurable: true });

const { rememberMenu, menuHome, tableLabel, pluralItems, LAST_MENU_STORAGE_KEY } = await import('../src/services/menuNav');

afterEach(() => localStorage.clear());

describe('menuHome', () => {
  it('goes to the hookah table home by default', () => {
    localStorage.setItem('turbo-table', '/table-5');
    expect(menuHome()).toBe('/table-5');
  });
  it('goes to the drinks menu for the same table after drinks', () => {
    localStorage.setItem('turbo-table', '/table-5');
    rememberMenu('drinks');
    expect(localStorage.getItem(LAST_MENU_STORAGE_KEY)).toBe('drinks');
    expect(menuHome()).toBe('/drinks/table-5');
  });
  it('handles the bar and a stored value without a slash', () => {
    localStorage.setItem('turbo-table', 'bar');
    rememberMenu('drinks');
    expect(menuHome()).toBe('/drinks/bar');
    rememberMenu('hookah');
    expect(menuHome()).toBe('/bar');
  });
  it('falls back to / without a valid table, whatever the last menu', () => {
    expect(menuHome()).toBe('/');
    rememberMenu('drinks');
    expect(menuHome()).toBe('/drinks');
    localStorage.setItem('turbo-table', '/nonsense');
    expect(menuHome()).toBe('/drinks');
  });
});

describe('tableLabel', () => {
  it('names tables and the bar', () => {
    expect(tableLabel('/table-5')).toBe('Table 5');
    expect(tableLabel('table-12')).toBe('Table 12');
    expect(tableLabel('/bar')).toBe('Bar');
  });
  it('returns empty for anything else', () => {
    expect(tableLabel(undefined)).toBe('');
    expect(tableLabel('')).toBe('');
    expect(tableLabel('/lounge')).toBe('');
  });
});

describe('pluralItems', () => {
  it('uses the singular for one', () => {
    expect(pluralItems(0)).toBe('0 items');
    expect(pluralItems(1)).toBe('1 item');
    expect(pluralItems(2)).toBe('2 items');
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/menuNav.test.ts`
Expected: FAIL. Cannot find module `../src/services/menuNav`.

- [ ] **Step 3: Implement**

```ts
// src/services/menuNav.ts
import { isValidTableId, TURBO_TABLE_STORAGE_KEY } from '@/services/tableValidation';

/**
 * Which menu the customer last browsed. The hookah and drinks menus have
 * separate QR codes and share one cart, so after an order we go back to the
 * menu they came from, not always the hookah one.
 */
export const LAST_MENU_STORAGE_KEY = 'turbo-last-menu';
export type MenuKind = 'hookah' | 'drinks';

export const rememberMenu = (kind: MenuKind): void => {
  localStorage.setItem(LAST_MENU_STORAGE_KEY, kind);
};

/** '/table-5' or '/bar' from storage, with a leading slash, or null. */
const storedTablePath = (): string | null => {
  const stored = localStorage.getItem(TURBO_TABLE_STORAGE_KEY) || '';
  if (!isValidTableId(stored)) return null;
  return stored.startsWith('/') ? stored : `/${stored}`;
};

/** Where "back to the menu" goes: /drinks/table-5, /table-5, /drinks or /. */
export const menuHome = (): string => {
  const drinks = localStorage.getItem(LAST_MENU_STORAGE_KEY) === 'drinks';
  const table = storedTablePath();
  if (drinks) return table ? `/drinks${table}` : '/drinks';
  return table ?? '/';
};

/** '/table-5' → 'Table 5', '/bar' → 'Bar', anything else → ''. */
export const tableLabel = (table: string | undefined | null): string => {
  const slug = (table ?? '').replace(/^\//, '');
  const n = /^table-(\d{1,3})$/.exec(slug);
  if (n) return `Table ${n[1]}`;
  return slug === 'bar' ? 'Bar' : '';
};

export const pluralItems = (n: number): string => `${n} ${n === 1 ? 'item' : 'items'}`;
```

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/menuNav.test.ts`
Expected: PASS (all tests).

- [ ] **Step 5: Commit**

```bash
git add src/services/menuNav.ts tests/menuNav.test.ts
git commit -m "feat: menuNav helpers (last menu, table label, item plural)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Order overlay shows the table, the items and waits 6 s

**Files:**
- Modify: `src/components/OrderPlacedOverlay.tsx`
- Test: `tests/orderPlacedOverlay.dom.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// tests/orderPlacedOverlay.dom.test.tsx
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
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/orderPlacedOverlay.dom.test.tsx`
Expected: FAIL. The first test finds "Table /table-5"; the `items` prop doesn't exist.

- [ ] **Step 3: Implement.** Edit `src/components/OrderPlacedOverlay.tsx`.

  a. Change the constant and the props:

```tsx
import { tableLabel } from '@/services/menuNav';

const RETURN_AFTER_SECONDS = 6;
const MAX_LINES = 6;

interface OrderPlacedOverlayProps {
  orderId: string;
  total: number;
  table?: string;
  /** What was ordered, so the customer can check it before the screen moves on. */
  items?: { name: string; quantity: number }[];
  onDone: () => void;
}
```

  b. Add `items = []` to the destructured props.

  c. Replace the details block (the `<div className="mb-8 space-y-1 text-sm">…</div>`) with:

```tsx
<div className="mb-8 space-y-1 text-sm">
  <p className="font-mono text-base">{`#${orderId.substring(0, 8).toUpperCase()}`}</p>
  {tableLabel(table) && <p className="text-turbo-muted">{tableLabel(table)}</p>}
  {items.length > 0 && (
    <ul className="mx-auto max-w-xs py-2 text-left text-turbo-text">
      {items.slice(0, MAX_LINES).map((item, i) => (
        <li key={i} className="truncate">{`${item.quantity} × ${item.name}`}</li>
      ))}
      {items.length > MAX_LINES && (
        <li className="text-turbo-muted">{`+${items.length - MAX_LINES} more`}</li>
      )}
    </ul>
  )}
  <p className="font-bold text-amber-400">{formatLei(total)}</p>
</div>
```

  d. Make the "Back to menu now" button `className="w-full max-w-xs h-11"`.

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/orderPlacedOverlay.dom.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/OrderPlacedOverlay.tsx tests/orderPlacedOverlay.dom.test.tsx
git commit -m "feat: order overlay shows Table N, the items, and waits 6 s

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Cart returns to the right menu, with large-text-safe rows, labelled 44 px controls, and a guarded Clear cart

**Files:**
- Modify: `src/pages/Cart.tsx`
- Test: `tests/cartPage.dom.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// tests/cartPage.dom.test.tsx
// @vitest-environment jsdom
import './support/animationEvents';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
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
  await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Submit Order' })[0]); });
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
  fireEvent.click(await screen.findByRole('button', { name: 'Yes, clear' }));
  expect(await screen.findByText('Your cart is empty')).toBeTruthy();
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/cartPage.dom.test.tsx`
Expected: FAIL. There are no labelled buttons and the back button goes to `/table-5`.

- [ ] **Step 3: Implement.** Edit `src/pages/Cart.tsx`.

  a. Imports. Add:

```tsx
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { menuHome } from '@/services/menuNav';
```

  b. Delete the local `getTableHome`. Use `navigate(menuHome())` in `navigateBack` and `returnToMenu`.

  c. The `placedOrder` state gains `items: { name: string; quantity: number }[]`. In `handleOrderSubmission`, set it with `items: orderData.items.map((i) => ({ name: i.name, quantity: i.quantity }))`, and pass `items={placedOrder.items}` to `<OrderPlacedOverlay>`.

  d. Header back button:

```tsx
<Button variant="ghost" size="icon" aria-label="Back to menu" className="text-turbo-text h-11 w-11" onClick={navigateBack}>
```

  The spacer on the right becomes `<div className="w-11" />`.

  e. Replace the row layout (everything inside `<CardContent className="p-4">`) with one that wraps. The picture and text sit on top; the controls sit on their own line below them, right-aligned:

```tsx
<CardContent className="p-4">
  <div className="flex items-start gap-4">
    {/* existing image / GlassWater block, unchanged, plus className "shrink-0" on both branches */}
    <div className="min-w-0 flex-1">
      <h3 className="font-semibold text-turbo-text break-words">{item.name}</h3>
      {/* existing custom-mix details block, unchanged */}
      <p className="text-amber-400 font-bold mt-2">{formatLei(item.price)}</p>
    </div>
  </div>
  <div className="mt-3 flex items-center justify-end gap-2">
    <Button variant="outline" size="icon" className="h-11 w-11" aria-label={`One less ${item.name}`}
      onClick={() => handleQuantityChange(item.id, item.quantity - 1)}>
      <Minus className="h-4 w-4" />
    </Button>
    <span className="w-8 text-center" aria-label="Quantity">{item.quantity}</span>
    <Button variant="outline" size="icon" className="h-11 w-11" aria-label={`One more ${item.name}`}
      onClick={() => handleQuantityChange(item.id, item.quantity + 1)}>
      <Plus className="h-4 w-4" />
    </Button>
    <Button variant="ghost" size="icon" className="h-11 w-11 text-red-500 hover:text-red-600" aria-label={`Remove ${item.name}`}
      onClick={() => handleRemoveItem(item.id)}>
      <Trash2 className="h-4 w-4" />
    </Button>
  </div>
</CardContent>
```

  f. Remove the outline "Clear Cart" button under Submit. Inside `<div className="space-y-6">`, above the items list, add:

```tsx
<div className="flex justify-end">
  <AlertDialog>
    <AlertDialogTrigger asChild>
      <Button variant="ghost" className="h-11 text-turbo-muted">Clear cart</Button>
    </AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Clear your cart?</AlertDialogTitle>
        <AlertDialogDescription>This removes everything you have added.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Keep items</AlertDialogCancel>
        <AlertDialogAction onClick={clearCart}>Yes, clear</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</div>
```

  g. Make the in-card Submit button `h-11`.

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/cartPage.dom.test.tsx`
Expected: PASS. If the jsdom AlertDialog needs pointer events, `fireEvent.click` is enough with Radix; do not add `userEvent`.

- [ ] **Step 5: Commit**

```bash
git add src/pages/Cart.tsx tests/cartPage.dom.test.tsx
git commit -m "feat(cart): back to the menu you came from; labelled 44px controls; wrap at large text; confirm Clear cart

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Footer says "1 item" and bumps on add

**Files:**
- Modify: `src/components/layout/OrderFooter.tsx`, `tailwind.config.ts`
- Test: `tests/orderFooterSaveMode.dom.test.tsx` (extend)

- [ ] **Step 1: Write the failing test.** Append to `tests/orderFooterSaveMode.dom.test.tsx`:

```tsx
describe('cart bar', () => {
  it('says "1 item" and bumps when the count goes up', async () => {
    const { act } = await import('@testing-library/react');
    let add: (() => void) | null = null;
    function Adder() {
      const { addItem } = useCart();
      add = () => addItem({ id: 'y', type: 'mix', name: 'Mix', price: 10, image: '', comboId: 'mix:y', table: '/table-1' });
      return null;
    }
    render(
      <MemoryRouter>
        <CartProvider>
          <Adder />
          <OrderFooter />
        </CartProvider>
      </MemoryRouter>,
    );
    act(() => add!());
    expect(screen.getByText('1 item')).toBeTruthy();
    const bar = screen.getByTestId('cart-bar');
    expect(bar.getAttribute('data-bump')).toBe('true');
    act(() => { bar.dispatchEvent(new Event('animationend', { bubbles: true })); });
    expect(bar.getAttribute('data-bump')).toBe('false');
  });
});
```

  If `describe` is not imported in that file yet, add it to the vitest import.

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/orderFooterSaveMode.dom.test.tsx`
Expected: FAIL. The text is "1 items", and there is no `cart-bar` test id.

- [ ] **Step 3: Implement**

  `tailwind.config.ts`:
  - Add to `keyframes`: `'cart-bump': { '0%,100%': { transform: 'scale(1)' }, '40%': { transform: 'scale(1.06)' } }`
  - Add to `animation`: `'cart-bump': 'cart-bump 0.3s ease-out'`

  `OrderFooter.tsx`:

```tsx
import React, { useEffect, useRef, useState } from 'react';
import { pluralItems } from '@/services/menuNav';
```

  Inside the component, after `const itemCount = getItemCount();`:

```tsx
// A short pulse when something is added: the confirmation the drinks page
// used to give with a toast, without covering the header.
const [bump, setBump] = useState(false);
const lastCount = useRef(itemCount);
useEffect(() => {
  if (itemCount > lastCount.current) setBump(true);
  lastCount.current = itemCount;
}, [itemCount]);
```

  Hooks must run before the early `return null`s, so place this block above them.

  In **both** cart-summary branches (the `primaryAction` branch and the final View Cart branch):
  - Replace `` {`${itemCount} items`} `` with `{pluralItems(itemCount)}`.
  - Change the outer `<div className="flex items-center justify-between gap-3">` to:

```tsx
<div
  data-testid="cart-bar"
  data-bump={bump ? 'true' : 'false'}
  onAnimationEnd={() => setBump(false)}
  className={`flex items-center justify-between gap-3 ${bump ? 'motion-safe:animate-cart-bump' : ''}`}
>
```

  - Make the action buttons in those two branches `h-11 px-5`.

- [ ] **Step 4: Run the test**

Run: `npx vitest run tests/orderFooterSaveMode.dom.test.tsx`
Expected: PASS, including the existing save-mode tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/layout/OrderFooter.tsx tailwind.config.ts tests/orderFooterSaveMode.dom.test.tsx
git commit -m "feat(footer): '1 item', 44px action, bump on add

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Drinks page: remember the menu, no add toast, accessible 44 px controls, AA contrast

**Files:**
- Modify: `src/pages/Drinks.tsx`, `src/pages/Index.tsx`, `src/components/drinks/DrinkQuantityControl.tsx`, `src/components/NavigationSidebar.tsx`
- Test: `tests/drinksPage.dom.test.tsx`

- [ ] **Step 1: Write the failing tests.** In `tests/drinksPage.dom.test.tsx`:
  - Find every existing assertion that `toast` was called with `title: "Added to cart"`, or the test about one toast per drink on double tap. Change those to assert that **no** "Added to cart" toast is shown (`expect(vi.mocked(toast).mock.calls.some(([t]) => t?.title === 'Added to cart')).toBe(false)`). Keep the "No table selected" toast test as it is.
  - Append:

```tsx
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
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `npx vitest run tests/drinksPage.dom.test.tsx`
Expected: FAIL in the new tests and in the changed toast tests.

- [ ] **Step 3: Implement**

  `src/pages/Drinks.tsx`:
  - Add `import { rememberMenu, pluralItems } from '@/services/menuNav';` and `useEffect(() => { rememberMenu('drinks'); }, []);` next to the QR effect.
  - Delete the `toasted` ref and its effect. In `addDrink`, delete the "Added to cart" toast block. Keep the error toast and `successHaptic()`.
  - Header cart button:

```tsx
<Button variant="ghost" size="icon" className="text-turbo-text relative h-11 w-11"
  aria-label={cartItemCount > 0 ? `Cart, ${pluralItems(cartItemCount)}` : 'Cart, empty'}
  onClick={() => navigate('/cart')}>
```

  - Add `aria-hidden="true"` to the badge span.
  - Chips: change `px-4 py-1.5` to `px-4 min-h-11 inline-flex items-center`.

  `src/pages/Index.tsx`: in the effect that writes `turbo-table` (around line 739), add `rememberMenu('hookah');` as the effect's first line, so the hookah page is remembered on every mount. Import it from `@/services/menuNav`.

  `src/components/drinks/DrinkQuantityControl.tsx`:
  - `const height = 'h-11';` for both sizes. Keep the `size` prop for API stability; `lg` now only changes the width.
  - Add button: `className={cn('w-full bg-amber-700 hover:bg-amber-800 text-white focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-background', height)}`
  - −/+ buttons: `cn('text-amber-300 hover:bg-amber-700/30 hover:text-amber-200 w-11 focus-visible:ring-2 focus-visible:ring-amber-300', height)`
  - Wrapper: `bg-amber-700/20`. Quantity text: `text-amber-300`.

  `src/components/NavigationSidebar.tsx`: find the trigger `Button` (the ☰ icon button) and add `h-11 w-11` to its className. Change nothing else.

- [ ] **Step 4: Run the tests**

Run: `npx vitest run tests/drinksPage.dom.test.tsx tests/menuNav.test.ts tests/cartPage.dom.test.tsx tests/orderPlacedOverlay.dom.test.tsx tests/orderFooterSaveMode.dom.test.tsx`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/pages/Drinks.tsx src/pages/Index.tsx src/components/drinks/DrinkQuantityControl.tsx src/components/NavigationSidebar.tsx tests/drinksPage.dom.test.tsx
git commit -m "feat(drinks): remember menu, drop add toast, 44px labelled controls, AA Add colour

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Full verification (controller runs this, not an implementer)

- [ ] Stop the harness emulators (ports 8085/9099), then run `PATH=/opt/homebrew/opt/openjdk/bin:$PATH npm test`. Expected: all pass.
- [ ] Run `npx tsc --noEmit -p tsconfig.app.json`. Expected: only the 4 known errors.
- [ ] Run `npx vite build`. Expected: OK.
- [ ] Restart the harness and seed. Extend `scratchpad/drinks-harness/pw/e2e.mjs` to check:
  - after ordering from `/drinks/table-5`, the overlay shows "Table 5", the ordered items, then lands on `/drinks/table-5`
  - no element with text "Added to cart" after Add
  - Add, the stepper buttons and the chips each have a `boundingBox` height ≥ 44
  - at 360×740 with 125% root font size, the cart's + and delete buttons are fully within the viewport width

  Run it at phone and desktop sizes, Christmas off and on.
- [ ] Re-run the 4 personas with the same briefs (`scratchpad/drinks-harness/personas/BRIEF.md`) and compare against the baseline table in the spec.
- [ ] Push the branch and open the PR, with the persona before/after in the body.
