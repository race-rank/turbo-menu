# Drinks UX PR 2: Finding drinks (plan)

Spec: `docs/superpowers/specs/2026-12-22-drinks-usability-design.md`, section "PR 2: Finding drinks".
Branch `feat/drinks-ux-2`, stacked on `feat/drinks-ux` (PR #32). No horizontal scrolling anywhere.

Each task: failing test first, then code, then `npx vitest run <tests>` + `npx tsc --noEmit -p tsconfig.app.json` (4 known errors in firebaseService.ts only), then commit.

## Task 1: pure helpers
- `src/services/drinkName.ts`: `splitDrinkSize(name) → { title, size }`. Trailing "(330 ml)", "330 ml", "0,5 l", "75cl" go to `size`; dangling "–"/"-" trimmed from the title.
- `src/services/categoryLabel.ts`: `categoryLabel(name)`; for now the name with " - " normalised to " – ". PR 3 swaps in English.
- `src/services/drinkSearch.ts`: `normalizeSearch(s)` (lowercase, NFD minus marks, dashes unified) and `searchDrinks(menu, query) → Drink[]`: AND of words, substring match over name, description, raw category name and `categoryLabel`. Blank query → [].
- Tests: `tests/drinkName.test.ts`, `tests/drinkSearch.test.ts` (incl. categoryLabel).

## Task 2: `DrinkRow`
- `src/components/drinks/DrinkRow.tsx`: `article` named by the drink; left: title (line-clamp-2), muted size line, 1-line description, optional category label (search), price; right: 88×88 `DrinkPicture` + `DrinkQuantityControl` below. Amber outline when in cart. Row click/Enter opens details; stepper clicks don't.
- Drinks page grid: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`. `DrinkCard` deleted.
- Tests: `tests/drinksPage.dom.test.tsx` (size split line, open on row click, not on Add).

## Task 3: `DrinkDetailsSheet`
- `src/components/drinks/DrinkDetailsSheet.tsx`: vaul `Drawer` (`noBodyStyles`, `shouldScaleBackground={false}`), content `max-h-[90vh]` with inner scroll, photo `max-h-[40vh] object-contain`, title, size line, full description, price, large stepper, nutrition table unchanged, own 44 px Close.
- History: opening pushes `#drink-<id>` (state merged with the router's), `popstate` closes the sheet; closing any other way calls `history.back()` when our entry is on top.
- `DrinkDetailsDialog` deleted.
- Tests in `tests/drinksPage.dom.test.tsx`: opens with nutrition, one 44 px Close, hash pushed, back closes it, Close pops the entry.

## Task 4: tiles, sticky picker, scroll-spy
- `src/components/drinks/CategoryTiles.tsx`: 2/3/4-column grid of ≥88 px tile buttons (photo of first drink with one, dark gradient, label + count; glass icon fallback).
- `src/components/drinks/CategoryPicker.tsx`: fixed bar under the header (`top: var(--sticky-header-h)`; extra top padding at Christmas for the garland), "<current> ▾" button (`aria-haspopup="dialog"`, ≥44 px) + 44 px search button; categories sheet (vaul Drawer) with "All categories ↑" then one row per category (label, count, ✓ + `aria-current="true"` on the current).
- `src/hooks/useCategoryScrollSpy.ts`: IntersectionObserver over sections (top margin = header + bar), topmost intersecting wins; `useInView` on the tile grid shows the bar once the tiles leave the top.
- Jumps: `scrollIntoView({ behavior: reduced-motion ? 'auto' : 'smooth' })`, sections keep `scroll-mt` for the header + bar. Hover styles only under `@media (hover:hover)` (`[@media(hover:hover)]:hover:`).
- Chip row removed.
- Tests: tiles list + jump; bar hidden until tiles leave view; scroll-spy sets the button text and `aria-current`; sheet row jumps and closes; "All categories ↑" scrolls to top. IntersectionObserver mocked.

## Task 5: search UI
- Search field above the tiles, always visible (`type="search"`, label "Search drinks"), 44 px ✕ clears and refocuses. A query hides tiles, sections and the bar and shows a flat list of `DrinkRow`s with category labels; none → `No drinks match "…"` + Clear search. Picker 🔍 scrolls to top and focuses the field.
- Tests: search flow, empty state, clear.

## Task 6: extras from persona re-runs
- Order tracker clearance: `OrderStatusTracker` publishes its height as `--order-tracker-h` (ResizeObserver, removed on unmount). Drinks page bottom padding = `calc(6rem + var(--order-tracker-h, 0px))`; same on the hookah page (Index) since it is a one-line change. Test: `tests/orderStatusTracker.dom.test.tsx`.
- Cart line totals: drink/hookah rows with quantity > 1 show "2 × 17 Lei = 34 Lei" under the price. Test in `tests/cartPage.dom.test.tsx`.
- Footer: count and total `whitespace-nowrap`; the summary may shrink (`min-w-0`), the button keeps its text on one line. Test in `tests/orderFooterSaveMode.dom.test.tsx` (class check).

## Verify
`npx vitest run` on all touched tests and the non-emulator suite, tsc, `npx vite build`.
