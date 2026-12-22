# Drinks page usability: design

Date: 2026-12-22. Status: approved in chat; written for review. Category navigation revised 2026-12-22 (tiles + sticky picker instead of chips).

## Why

On 2026-12-22 we ran four persona tests on the drinks page. Each one drove a 390×844 phone browser against a local copy of the app, with emulators and the live turbolife.ro feed.

| Persona | Task | Result before this work |
|---|---|---|
| Andrei: regular, knows his order, one hand free | Guinness, Negroni, double espresso, a lemonade with mint/ginger | ~70 s, 11 taps, 8 scrolls. Missed his under-a-minute goal |
| Ioana: first visit, round for 4, ~150 Lei budget | 2 popular cocktails, cheap beer, fun non-alcoholic, snack; then swap a cocktail for wine | ~3–4 min, 15 taps, 24 scrolls/swipes |
| Lena: German tourist, no alcohol, lactose-intolerant | oat-milk coffee and a non-soda cold drink, checked for sugar | ~4–5 min, 14 taps, 6 scrolls, 4 chip swipes |
| Mihai: 58, large text (360×740, 125% text) | a tea and a still water | ~3–4 min, 19 scrolls without chips. Would ask the waiter |

Problems every persona hit:

1. After ordering, they all landed on the **hookah** home page. The order overlay returns to `getTableHome()`, which is `/table-5`. It also shows the raw path "Table /table-5" and leaves after 3 s.
2. The "Added to cart" toast sits over the header and the category chips for about 5 s. Every add restarts it, and it follows the customer onto /cart.
3. The highlighted chip is wrong. Only a stuck `:hover` on touch makes any chip look active.
4. Finding a drink is slow. The page holds 140 drinks and is about 25,000 px tall, with 4 cards per screen. There is no search, and 9 of 13 chips are off screen with no list of them.

Further problems:

- Truncated names hide sizes: two "Cricova – Vin Spumant Brut…" cards cost 25 and 120 Lei.
- There is no "popular" signal.
- At large text the cart's +, delete and Submit controls are clipped.
- Targets are under 44 px: steppers 32, chips 34, dialog close 16×16.
- White on amber-600 is 3.19:1.
- The cart button and the cart row buttons have no accessible names.
- "1 items".
- "Clear Cart" sits under Submit with no confirmation.
- Everything is Romanian-only ("LV Ovaz", "Răcoritoare").
- Nothing marks drinks as alcohol-free or dairy-free.
- The nutrition table has 16 Romanian rows shown to 4 decimals, and some values are not plausible (Ginger Apple 0.94 kcal).

What worked and must stay:

- The bottom bar ("3 items · 69 Lei · View Cart").
- Add turning into − n + on the card, with an outlined card when the drink is in the cart.
- Large prices.
- The photos.

Research basis:

- Baymard Institute: add-to-cart that becomes a stepper, highlighting items already in the cart, and dietary info, which is missing across food apps.
- Nielsen Norman Group: sticky headers, the search icon, and bottom sheets.
- Duke field study: a "most popular" label lifted orders by 13%.
- Common practice in Wolt and Uber Eats store menus: list rows with a photo on the right, and scroll-spy category tabs.

## Decisions (user, 2026-12-22)

- Scope: all four groups below, shipped as 3 PRs.
- Popular: computed from **our own drink orders** over the last 30 days.
- Language: **fixed English text only**. That covers category names, tags, nutrition labels and plant-milk words. Drink names and descriptions stay as turbolife.ro writes them.

## PR 1: Fixes every persona hit

These changes touch shared code: the cart page, the order overlay and the footer. Apart from what's listed here, the hookah menu does not change.

### Return to the menu the customer came from
- New `src/services/menuNav.ts`:
  - `rememberMenu('drinks' | 'hookah')` writes `localStorage['turbo-last-menu']`.
  - `menuHome()` returns `/drinks/<table>` after the drinks menu, `/<table>` after the hookah menu (or none remembered), and `/drinks` or `/` when no table is stored. `<table>` is the stored value only if it is exactly `table-N` (1 to 3 digits) or `bar`, with or without a leading slash; anything else, such as `/foo/table-5`, counts as no table.
- `Drinks.tsx` calls `rememberMenu('drinks')` on mount. `Index.tsx` calls `rememberMenu('hookah')`.
- `Cart.tsx`'s two `navigate(getTableHome())` calls, the overlay's done action and the cart's back arrow use `menuHome()`.

### Order overlay
- `tableLabel('/table-5')` returns "Table 5". `tableLabel('/bar')` returns "Bar". Anything else returns "".
- The overlay lists the ordered lines as quantity × name, for example "2 × Negroni", with at most 6 lines and then "+N more". It shows no item count.
- The ticking "Returning to the menu in N…" line is `aria-hidden`, so screen readers don't re-read it every second.
- `RETURN_AFTER_SECONDS` goes from 3 to 6. "Back to menu now" stays.

### Add feedback
- The drinks page no longer shows the "Added to cart" toast, which also retires the `toasted` ref. The "No table selected" error toast stays.
- `OrderFooter`'s cart summary (icon, count, total) plays a 300 ms scale "bump" when the item count goes up while the cart bar is the footer on screen (not the build footer, not save mode). It does not bump on mount or when the count goes down. A 350 ms timer ends it, so under `prefers-reduced-motion` (no animation plays) the state still clears. A fast second add restarts it. The action button is never remounted.
- The toast still appears on the hookah page (out of scope).

### Cart page
- Each row is a wrapping flex row: picture, name and price, then the −, quantity, + and delete controls. The controls stay on the same line when they fit and wrap below, right-aligned, only when they don't (narrow screens, large text).
- The quantity reads "Quantity N" to screen readers through visually hidden text.
- Every −, + and delete button is 44×44 and has an `aria-label` ("One less <name>", "One more <name>", "Remove <name>").
- "Clear cart" becomes a ghost text button at the top of the list, away from Submit. It asks for confirmation through an AlertDialog with 44 px "Keep items" and "Yes, clear" buttons. After clearing, focus moves to the empty state's "Start Shopping".
- `pluralItems(n)` gives "1 item" / "N items" in the cart bar / footer and the header cart button's label.

### Accessibility
- Every interactive control on the drinks page, the details sheet and the cart is at least 44×44 CSS px: steppers, chips, header buttons, close button. The details dialog hides the shared 16 px close (`[&>button.absolute]:hidden`, so `ui/dialog.tsx` is unchanged) and shows its own 44 px "Close".
- The Add button is **white on amber-700** (#b45309, about 5.0:1). The stepper is **amber-300 text on an amber-700/20 tint**, AA on the dark card. The price colour stays.
- The stepper's count reads "Quantity N" through visually hidden text.
- The header cart button gets `aria-label="Cart, N items"` (or "Cart, empty").
- Add buttons get a visible `focus-visible` ring.

## PR 2: Finding drinks

### Compact rows
`DrinkRow` replaces `DrinkCard` on the drinks page. It is a single-column list inside `bg-turbo-card` rounded cards, matching the hookah page's colours.

Each row:
- Left side:
  - The name, up to 2 lines and never cut mid-size. If the name ends in a size such as "(330 ml)" or "150 ml", the size is split out and always shown as a muted suffix line.
  - One line of description.
  - The price.
- Right side: an 88×88 photo, or the glass icon, with Add / − n + below it.
- A row whose drink is in the cart keeps the amber outline.
- Tapping a row opens the details sheet. The Add/stepper buttons do not.

Target: about 7 rows per 844 px screen.

From 640 px wide upward the list becomes 2 columns, and from 1024 px 3 columns.

### Category navigation (replaces the chip row)
The horizontal chip row is removed. The user judged that customers won't discover horizontal scrolling (2026-12-22). In its place:

**Category tiles at the top of the page.**
- Every category is a tile in a 2-column grid: 12 categories plus "Other" when it is non-empty. From 640 px wide the grid has 3 columns, and from 1024 px it has 4.
- Each tile shows the photo of the category's first drink that has one, behind a dark gradient. Over the photo sit the category label and its item count, e.g. "Cocktails · 18". With no photo, a tile shows the glass icon.
- Tiles are at least 88 px tall, so a 390 px phone shows all 12 tiles in about 2 screen heights.
- Tapping a tile scrolls smoothly to that section, with an offset for the sticky bar. Smooth scrolling is skipped under reduced motion.
- The search field sits above the tiles and is always visible there, not hidden behind an icon.

**Sticky category picker.**
- A bar appears once the tiles have scrolled out of view. An `IntersectionObserver` on the tile grid controls this.
- The bar holds:
  - a button with the current section's name and ▾, e.g. "Cocktails ▾". It is at least 44 px tall and has `aria-haspopup="dialog"`.
  - a 44 px 🔍 button. It scrolls back to the top and focuses the search field.
- A scroll-spy built on `IntersectionObserver` sets the current section.
- Tapping the picker opens a bottom sheet (the vaul `Drawer`) with one row per category: label, count, and a ✓ with `aria-current="true"` on the current one. A first row, "All categories ↑", goes back to the tiles.
- Tapping a row closes the sheet and jumps to that section.
- Hover styling applies only under `@media (hover: hover)`.

### Search
- The field opens focused with the keyboard up. A 44 px ✕ closes it and clears the query.
- Matching is case- and diacritic-insensitive, on substrings of all query words (AND). It covers the name, the description, the Romanian category name and the English category name.
- Results show as one flat list of rows, each with its category as a small label. The sections are hidden while a query is active.
- With no results it shows "No drinks match "…"" and a Clear search button.
- Logic lives in a pure `searchDrinks(menu, query)` in `src/services/drinkSearch.ts`.

### Details sheet
- `DrinkDetailsSheet` replaces the dialog. It uses the existing vaul `Drawer`, a bottom sheet capped at 90 vh that scrolls inside.
- It contains:
  - The photo, up to 40 vh, `object-contain`.
  - The name, the size line, the full description, the price and a large stepper.
  - The tags.
  - A collapsed Nutrition section (PR 3).
- It has a visible 44 px close button.
- Opening the sheet pushes a history entry (`#drink-<id>`). The browser back gesture closes the sheet and leaves the page where it was. Closing the sheet another way pops that entry.

## PR 3: Popular, tags and English labels

### Popular drinks
- **Who computes it:** customers cannot read `orders` (rules: admin or the order's owner). The admin orders page already runs during every shift. Once it has loaded, it calls `refreshPopularDrinks()` if `menu/popularDrinks.updatedAt` is older than 24 h.
- **How it computes:**
  1. Query orders from the last 30 days.
  2. Sum quantities of `type: 'drink'` lines, keyed by `productId`. Orders have no cancelled status (`pending | confirmed | preparing | ready | completed`), so every order counts.
  3. Keep drinks ordered 3 or more times.
  4. Write `menu/popularDrinks = { productIds: [...top 8], updatedAt }`.
- **Rules:** none needed. `menu/*` is already publicly readable and admin-writable, so there is no rules deploy.
- **Customer side:** `usePopularDrinks()` reads the document once.
  - When at least 5 of the ids are still in the live menu, the drinks page shows a "Popular" section of normal rows above the first category. It also adds a "Popular" tile as the first category tile and a "Popular" row in the picker sheet. There is no horizontal row, for the same reason the chips were removed.
  - Those drinks get a small "Popular" tag wherever they appear.
  - Ids no longer in the feed are ignored.
- **Cold start:** the row stays hidden until there is enough data. The page works without it.
- **Counting logic:** a pure `rankPopularDrinks(orders, nowMs)` in `src/services/popularDrinks.ts`.

### Tags (pure `drinkTags(drink)`)
- **Alcohol-free**
  - Given only when the drink's category is one of: Coffee, Coffee - Lapte vegetal, Infuzie ceai, Limonada, Mocktails, Răcoritoare, Smoothies & Milkshakes. Category names are compared after normalising dashes and diacritics.
  - Bere is the one exception: a beer qualifies when its name contains "0%".
  - Cocktails, Shots & others, Vin, Snacks, Other and unknown or new categories never get it. Being conservative is deliberate: this tag is a safety claim.
  - Checked against the live feed on 2026-12-22. No drink in those categories contains alcohol. Two only look like they might: "bere de ghimbir" is ginger beer and "sirop blue curacao" is a syrup.
- **Plant milk (oat / coconut / almond / soy)**
  - Given when the category is Coffee - Lapte vegetal, or the name contains "LV <type>".
  - The type comes from: Ovaz/Ovăz → oat, Cocos → coconut, Migdale → almond, Soia → soy.
  - The plain tag "Plant milk" is used when no type is found.
- **Popular:** as above.
- Tags show as small pills on rows and in the details sheet.

### English labels
- `categoryLabel(name)` covers the category tiles, the sticky picker, section headings, the categories sheet and search labels:

  | Romanian | English |
  |---|---|
  | Bere | Beer |
  | Cocktails | Cocktails |
  | Coffee | Coffee |
  | Coffee - Lapte vegetal | Coffee · plant milk |
  | Infuzie ceai | Tea |
  | Limonada | Lemonade |
  | Mocktails | Mocktails |
  | Răcoritoare | Soft drinks |
  | Shots & others | Shots & more |
  | Smoothies & Milkshakes | Smoothies & milkshakes |
  | Snacks | Snacks |
  | Vin | Wine |
  | Other | Other |

  An unknown category shows its own name.
- Search matches both names.

### Nutrition
- Labels are translated: Valoare energetică kcal → Energy (kcal); Valoare energetică kj is hidden, Grăsimi → Fat, Acizi grași saturați → Saturated fat, Acizi grași mononesaturați → Monounsaturated fat, Acizi grași polinesaturați → Polyunsaturated fat, Amidon → Starch, Polioli → Polyols, Acizi organici → Organic acids, Glucide → Carbohydrates, Zaharuri → Sugars, Proteine → Protein, Sare → Salt, Fibre → Fibre, Alcool etilic → Alcohol. Salatrim keeps its name, as does any label not in this list.
- Values are rounded to whole numbers; values under 1 show as "<1".
- Rows that are 0 are hidden.
- The section starts collapsed ("Nutrition, from turbolife.ro").
- There is no kcal summary at the top, because some feed values are implausible.

## Testing
- **Unit tests** for:
  - `menuNav`: `rememberMenu`/`menuHome`, `tableLabel`, `pluralItems`
  - `searchDrinks`, including diacritics, multi-word queries and English category names
  - `rankPopularDrinks`: 30-day window, non-drink lines ignored, threshold, top 8
  - `drinkTags`: every category, "0%" beer, LV types, unknown category
  - `categoryLabel`, the nutrition formatter
- **DOM tests:**
  - The post-order return goes to /drinks/table-N.
  - No add toast.
  - Footer bump class.
  - Scroll-spy sets `aria-current`, with IntersectionObserver mocked.
  - The search flow.
  - The sheet closes on history back.
  - The Popular row is hidden below the threshold and shown above it.
- **Browser e2e:** `scratchpad/drinks-harness/pw/e2e.mjs` is extended for search, the tiles, the sticky picker and its current section, back gesture, return after order and 44 px targets. It runs at phone and desktop sizes with Christmas on and off.
- **Persona re-runs:** the same four persona briefs after each PR. Compare against the table above. Target: Andrei under 45 s and Mihai without help.

## Out of scope
- Order notes field.
- Machine-translating drink descriptions.
- The hookah page layout and its toast.
- A Cloud Function for popularity. The admin-page refresh is enough for now; it can move into the badges/rewards Functions work later.
