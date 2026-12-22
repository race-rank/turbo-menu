# Drinks Menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A `/drinks` page styled like the hookah menu, fed live from the turbolife.ro WooCommerce Store API, whose drinks go into the same cart/order as hookahs.

**Architecture:** Pure parser (`drinksFeed.ts`) turns Store API JSON into `Drink`s (pinned by contract vectors). A small fetch+cache service and hook feed the page. Cart/order types gain `'drink'`. Places that assume hookahs (now-smoking, ratings, admin card) learn to skip or show drinks.

**Tech Stack:** React 18 + Vite + TS, Tailwind + shadcn/ui, vitest (+ jsdom, Testing Library; no jest-dom).

**Spec:** `docs/superpowers/specs/2026-12-21-drinks-menu-design.md` — read it first.

---

## Ground rules

- Worktree branch `feat/drinks-menu`, stacked on `feat/waiter-rate-avatars` (PR #29).
- Tests: `PATH=/opt/homebrew/opt/openjdk/bin:$PATH npm test` (full) or `npx vitest run tests/<file>` for non-emulator files.
- **Never** run `npm run dev` / `vite preview` (production database). Never deploy. Don't push.
- `npx tsc --noEmit -p tsconfig.app.json`: only the 4 known errors in `src/services/firebaseService.ts`.
- DOM tests: `// @vitest-environment jsdom`, `import './support/animationEvents';`, MemoryStorage block from `tests/callWaiterButton.dom.test.tsx`. No jest-dom matchers. Mocked `useAuth` returns new objects per render: key effects on `user?.uid`.
- Never render feed text as HTML (`dangerouslySetInnerHTML` is forbidden; see `tests/translateSafeText.guard.test.ts`).
- Commit per task, `feat:`/`fix:` prefix, ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Real API samples: `tests/fixtures/storeApiProducts.json` (4 real products: entity names, a no-image one, a no-category one) and `tests/fixtures/storeApiCategories.json`.

---

### Task 1: `drinksFeed.ts` parser + vectors

**Files:** Create `src/services/drinksFeed.ts`, `tests/drinksFeed.test.ts`; modify `tests/contractVectors.test.ts`; generated `contract/vectors/drinks.json`.

API (implement exactly; tests first):

```ts
export interface DrinkImage { src: string; srcSet: string }
export interface NutritionRow { name: string; value: string }
export interface Drink {
  productId: number;
  name: string;
  description: string;
  priceLei: number;
  image: DrinkImage | null;
  categoryId: number;      // 0 = no category
  categoryName: string;    // 'Other' when none
  nutrition: NutritionRow[];
}
export interface DrinkCategory { id: number; name: string; drinks: Drink[] }

export const OTHER_CATEGORY = { id: 0, name: 'Other' } as const;

/** Decode HTML entities (named: amp lt gt quot apos nbsp ndash mdash rsquo lsquo rdquo ldquo hellip; numeric &#NNN; &#xHH;) and strip tags; collapse whitespace; trim. Pure, no DOM. Unknown named entities are left as-is. */
export const cleanFeedText = (raw: string | null | undefined): string;

/** One Store API product → Drink, or null when it has no id, no name or no valid price. */
export const parseStoreProduct = (raw: unknown): Drink | null;

/** Category list from the categories endpoint: [{id, name}] with names cleaned. Bad entries skipped. */
export const parseStoreCategories = (raw: unknown): Array<{ id: number; name: string }>;

/** Groups drinks into categories that have drinks, sorted by name with localeCompare(…, 'ro'); drinks inside sorted by name; 'Other' (id 0, or an id missing from the list) last. */
export const groupDrinks = (drinks: Drink[], categories: Array<{ id: number; name: string }>): DrinkCategory[];
```

Rules:
- `priceLei = Number(prices.price) / 10 ** Number(prices.currency_minor_unit ?? 2)`; must be finite and > 0, else null (a 0 Lei product is dropped).
- `image`: first entry of `images` with a string `thumbnail` → `{ src: thumbnail, srcSet: srcset ?? '' }`; else null. Only `https://` URLs are accepted (else null).
- `categoryName` uses the product's own `categories[0].name` cleaned; `groupDrinks` prefers the categories-endpoint name for the id.
- `nutrition`: for each `attributes[]` with a non-empty `terms[0].name`: `{ name: cleanFeedText(name), value: cleanFeedText(terms[0].name) }`.

Tests (`tests/drinksFeed.test.ts`) must cover, using the fixture files: `Bailey&#8217;s Dream` → `Bailey’s Dream`; `&#8211;` → `–`; `Shots &amp; others` → `Shots & others`; `<p>…</p>` stripped; price `"3200"`/2 → 32; non-numeric price → null; no-image product → `image: null`; no-category product → `categoryId 0` / `'Other'`; nutrition rows present with values like `"0 g"`; `http://` image rejected; `groupDrinks` hides empty categories, puts Other last, sorts `Răcoritoare` correctly with `ro` collation.

Vectors: add `drinks.json` to `tests/contractVectors.test.ts` following the existing pattern (`build(...)`), functions `cleanFeedText` (8–10 strings), `parseStoreProduct` (the 4 fixture products + 2 invalid inputs), `groupDrinks` (small hand-made input). Generate with `UPDATE_VECTORS=1 npx vitest run tests/contractVectors.test.ts`, rerun without.

Commit: `feat: parse the turbolife.ro drinks feed`.

---

### Task 2: drinks service + hook (fetch, cache)

**Files:** Create `src/services/drinksService.ts`, `src/hooks/useDrinksMenu.ts`, `tests/drinksService.test.ts`.

```ts
export const DRINKS_API = 'https://turbolife.ro/wp-json/wc/store/v1';
export const DRINKS_CACHE_KEY = 'turbo-drinks-cache';
export interface DrinksMenu { fetchedAtMs: number; categories: DrinkCategory[] }

/** Fetches all product pages (per_page=100, page=1.. until a page returns < 100 items or X-WP-TotalPages is reached, max 10 pages) and the categories, in parallel where possible; parses + groups. Throws on non-OK HTTP or no drinks at all. `fetchImpl` injectable for tests. */
export const fetchDrinksMenu = (fetchImpl?: typeof fetch): Promise<DrinksMenu>;
export const readDrinksCache = (): DrinksMenu | null;   // validates shape, try/catch
export const writeDrinksCache = (menu: DrinksMenu): void; // try/catch (quota/private mode)
```

`useDrinksMenu()` returns `{ menu: DrinksMenu | null, status: 'loading' | 'ready' | 'error', refreshing: boolean, retry: () => void }`: initial `menu = readDrinksCache()`, status `ready` if cache else `loading`; on mount fetch; success → write cache, set menu, `ready`; failure → keep cached menu (stay `ready`) or `error` when none. `retry` refetches. Cancel-safe (ignore results after unmount).

Tests with a fake `fetchImpl` (no network): pagination stops correctly (100 + 41), categories merged, non-OK → throws, cache round-trip, corrupt cache → null. Hook tests in jsdom via `renderHook` from Testing Library: cache-then-refresh, error with no cache, error with cache stays ready, retry.

Commit: `feat: load and cache the drinks menu`.

---

### Task 3: cart + order types, exclusions

**Files:** Modify `src/contexts/CartContext.tsx` (type union + `productId?: number`), `src/types/database.ts` (`DatabaseOrderItem.type` + `productId?: number`), `src/services/orderItem.ts` (copy `productId`), `src/services/nowSmoking.ts` (skip `type === 'drink'`), create `src/services/drinkCart.ts`; modify `src/pages/MyOrders.tsx` and `src/components/RatePromptDialog.tsx` (rated item = first item whose `type !== 'drink'` and has `comboId`); tests.

```ts
// src/services/drinkCart.ts
export const drinkComboId = (productId: number) => `drink:${productId}`;
export const drinkCartItem = (drink: Drink, table: string): Omit<CartItem, 'quantity'> => ({
  id: drinkComboId(drink.productId), comboId: drinkComboId(drink.productId), type: 'drink',
  productId: drink.productId, name: drink.name, comboLabel: drink.name,
  price: drink.priceLei, image: drink.image?.src ?? '', table,
});
/** First item that can carry a rating: not a drink, has a comboId. */
export const ratedItemOf = <T extends { type?: string; comboId?: string }>(items: T[] | undefined): T | undefined =>
  items?.find((i) => i.type !== 'drink' && !!i.comboId);
```

Use `ratedItemOf` in MyOrders (`ratedItem`) and RatePromptDialog (candidate filter + label/comboId). Check every `switch`/`Record` on `CartItem['type']` still compiles (`grep -rn "'mix' | 'custom'" src`).

Tests: `drinkCartItem` shape; `convertCartItemToDbItem` keeps `productId` and has no `image`; `buildNowSmokingItems` ignores drinks (mixed cart keeps the hookah); `ratedItemOf` skips a leading drink, returns undefined for drinks-only; RatePromptDialog test: drinks-only newest order is skipped. Add `ratedItemOf` + `drinkCartItem` cases to `drinks.json` vectors.

Commit: `feat: drinks in the cart and on orders`.

---

### Task 4: show drinks in cart, admin, tracker, my orders

**Files:** `src/pages/Cart.tsx`, `src/pages/Admin.tsx` (~line 360), `src/components/OrderStatusTracker.tsx` (~143), `src/pages/MyOrders.tsx` (~118).

- Admin order card: print `• {quantity}x {name}` for **every** item (today hard-coded `1x`); drinks get a 🍹 prefix; no hookah details block for drinks. `order.items.length` summary → total quantity ("5 items").
- Cart: drink rows show picture (or a GlassWater icon placeholder when `image` is empty), name, price, existing quantity stepper; no hookah details.
- Tracker / My orders: drink names with `n×` when quantity > 1.
- DOM test for Admin item line formatting is optional; at minimum a unit test for a tiny exported formatter `formatOrderItemLine(item)` → `"2x Bailey’s Dream"` / `"🍹 2x …"` used by Admin and Tracker.

Commit: `feat: show drinks on cart and order screens`.

---

### Task 5: Drinks page, switch, route

**Files:** Create `src/pages/Drinks.tsx`, `src/components/drinks/DrinkCard.tsx`, `src/components/drinks/DrinkDetailsDialog.tsx`, `src/components/MenuSwitch.tsx`; modify `src/App.tsx` (route `/drinks` **before** the `*` catch-all), `src/pages/Index.tsx` (render `<MenuSwitch active="hookah" />` right under the `StickyHeader`, hidden in `saveMode`); tests `tests/drinksPage.dom.test.tsx`.

- Shell copies Index's: `StickyHeader` with `NavigationSidebar`, title "TURBO", cart button with `getItemCount()` badge → `/cart`; `{christmas && <Snowfall />}`; then `<MenuSwitch active="drinks" />`.
- `MenuSwitch`: two pill buttons "Hookah" (`/` — but keep the table: navigate to the stored table path `localStorage['turbo-table']` if it starts with `/`, else `/`) and "Drinks" (`/drinks`); active one uses `bg-primary text-primary-foreground`, other `bg-turbo-card`. `aria-pressed` on each.
- Category chips: horizontal scroll row, sticky under the header (`sticky top-[64px] z-20` — measure the header height in Index's markup and match), each scrolls to `#drinks-cat-{id}` (`scrollIntoView({ behavior: 'smooth', block: 'start' })`, with `scroll-mt` on sections).
- Sections: `<h2>` category name (same class as Index's section headings) + grid `grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4`.
- `DrinkCard`: `Card bg-turbo-card border-border overflow-hidden`; square picture `aspect-square object-cover` with `loading="lazy"`, `srcSet`, `sizes="(min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw"`, `referrerPolicy="no-referrer"`; placeholder `GlassWater` icon when no image or on error; name (`font-semibold`, 2-line clamp), description (`text-xs text-turbo-muted line-clamp-2`), price `text-amber-400 font-bold` "32 Lei" (whole numbers without decimals, else 2 decimals with comma); **Add** button → when quantity > 0 shows `−  n  +` (uses `updateQuantity`/`addItem` from `useCart`). Card body click opens details; the button area stops propagation.
- `DrinkDetailsDialog`: big picture, name, full description, price, the same Add/stepper, and a "Nutrition (per portion)" two-column table when `nutrition.length > 0`.
- Adding requires `isValidTableId(localStorage['turbo-table'])`; otherwise toast "No table selected" / "Please scan your table's QR code to place an order." (same text as Index) and do nothing. Success: `successHaptic()` like Index.
- States: `loading` → 6 skeleton cards; `error` → centred "Drinks menu unavailable — please ask the waiter." + Retry button calling `retry`.
- Tests (mock `useDrinksMenu`, `useCart` real provider or mocked, `useAuth`, toast): renders chips + sections from a 2-category menu; Add with table → stepper shows 1, + → 2; Add without table → toast and cart unchanged; error state → Retry calls retry; switch marks Drinks pressed.

Commit: `feat: drinks page with a Hookah | Drinks switch`.

---

### Task 6: docs + verification

- `docs/contract/data-model.md`: order item `type: 'drink'`, `productId`, `comboId = drink:{productId}`, drinks excluded from now-smoking and ratings; new "External: drinks feed" section (endpoints, parsing rules → `contract/vectors/drinks.json`, cache key).
- Full suite, tsc, `npm run build`. Commit `docs: drinks in the data model`.
