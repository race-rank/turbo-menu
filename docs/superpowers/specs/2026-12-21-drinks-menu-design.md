# Drinks menu (web)

Date: 2026-12-21. Status: approved in chat.

## Goal

A drinks page that looks like the hookah menu, fed live from the turbolife.ro
WooCommerce shop, where customers add drinks to the same cart as hookahs and
send them as one order.

## Decisions

- **Source of truth stays turbolife.ro.** Staff keep managing drinks and prices
  in WordPress. We read the public WooCommerce Store API (no key, CORS open):
  - `GET https://turbolife.ro/wp-json/wc/store/v1/products?per_page=100&page=N`
    (141 products today, all `type: simple`, all in stock)
  - `GET https://turbolife.ro/wp-json/wc/store/v1/products/categories`
- **Browse + order.** Drinks join the existing cart and order.
- Out of scope: drinks as favourites, drinks as rewards, stock handling,
  managing drinks in our admin.

## Data

`Drink` (parsed in `src/services/drinksFeed.ts`, pure):

| Field | From |
|---|---|
| `productId` | `id` |
| `name` | `name`, HTML entities decoded, tags stripped |
| `description` | `short_description`, same cleaning |
| `priceLei` | `prices.price / 10^currency_minor_unit` (e.g. `"3200"`, 2 → 32); must be > 0, else the product is dropped |
| `image` | `images[0]` → `{ src: thumbnail, srcSet: srcset }` or null |
| `categoryId`, `categoryName` | `categories[0]`; none → `0`, `"Other"` |
| `nutrition` | `attributes[]` → `{ name, value: terms[0].name }`, skipping empty |

Categories come from the categories endpoint, ordered by `name` (Romanian
collation); only those with at least one drink are shown; "Other" last.
Text is only ever rendered as text, never as HTML.

Cache: `localStorage['turbo-drinks-cache'] = { fetchedAtMs, drinks, categories }`.
The page renders the cache at once and refreshes in the background; a cache
older than 7 days is still shown while refreshing. If the fetch fails and there
is no cache: "Drinks menu unavailable — please ask the waiter." with Retry.

## Cart and order

- `CartItem.type` gains `'drink'`; new optional `productId: number`.
- Drink cart item: `id = comboId = "drink:{productId}"`, `name`, `price`
  (lei, at add time), `image` (thumbnail, cart only, never saved), `table`.
  Adding the same drink again bumps quantity (existing reducer behaviour).
- `DatabaseOrderItem` gains `'drink'` and `productId`; `convertCartItemToDbItem`
  copies `productId`.
- Adding requires a scanned table, same check and toast as hookahs
  (`isValidTableId`).
- Drinks are **excluded** from: "now smoking" sharing (`buildNowSmokingItems`),
  ratings (MyOrders and the rate prompt use the first non-drink item; an
  order with only drinks is not rateable).
- Statistics: unchanged code. Drinks have no hookah/flavour fields so hookah
  charts ignore them; they appear in revenue and top products, which is right.

## UI

- **Switch** "Hookah | Drinks" (two pill buttons) under the sticky header on
  the menu page (`Index`) and on `/drinks`; hidden in save-favourite mode.
- **`/drinks` page** (`src/pages/Drinks.tsx`), same shell as Index: sticky
  header with menu button, title TURBO, cart button with count; Christmas
  snow when on.
  - Category chips (horizontal scroll), sticky under the header; tapping one
    scrolls to its section.
  - Sections per category: 2-column grid on phones (3–4 on wider screens) of
    cards: picture (or a drink icon placeholder), name, 2-line description,
    price "32 Lei", and **Add** → becomes `− n +` once in the cart (reads the
    cart quantity for `drink:{id}`).
  - Tap a card → dialog with large picture, full description, price, Add/
    stepper, and a "Nutrition (per portion)" table when present.
  - Loading: skeleton cards. Error state as above.
- **Cart, admin order card, order tracker, My orders:** drinks shown as
  "2× Bailey's Dream"; the admin card prints the real quantity for every item
  (today it always prints "1x").

## Tests

- `drinksFeed` unit tests on a real-response fixture (entity decoding incl.
  `&#8217;` `&#8211;` `&amp;`, price conversion, no image, no category,
  nutrition, grouping/ordering) + contract vectors `contract/vectors/drinks.json`.
- `drinkCartItem` builder, `convertCartItemToDbItem` keeps `productId`,
  `buildNowSmokingItems` skips drinks, rated-item picker skips drinks.
- DOM: Drinks page renders categories from mocked service, Add → stepper,
  error + retry, no-table toast.
- No Firestore rules change (orders accept these items today).
