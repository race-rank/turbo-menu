# Drinks UX PR 3: Popular, tags and English labels

Spec: `docs/superpowers/specs/2026-12-22-drinks-usability-design.md`, section "PR 3".
Branch `feat/drinks-ux-3`, stacked on `feat/drinks-ux-2`. No rules change, no deploy.

## Tasks (TDD, one commit each)

1. **English labels.** `categoryLabel(name)` maps the 13 feed names in the spec
   (compared after normalising dashes and diacritics, so "Racoritoare" and
   "Coffee – Lapte vegetal" also match); an unknown name shows itself with the
   old en-dash formatting. `searchDrinks` already indexes both the feed name and
   the label; add tests for English queries ("soft drinks", "wine", "plant milk").
   Update the page DOM tests that expected Romanian headings.

2. **Nutrition formatter** `src/services/nutrition.ts`: `formatNutrition(rows)`
   → `[{label, value}]`. Label map per spec, kJ row dropped, numbers rounded
   ("5.7092 g" → "6 g", "0.0951 g" → "<1 g", "98.268" → "98"), rows whose value
   is 0 dropped, non-numeric values kept as given. In `DrinkDetailsSheet` the
   table goes in a collapsed `<details>` "Nutrition, from turbolife.ro" (summary
   ≥ 44 px); hidden when no rows survive.

3. **Tags** `src/services/drinkTags.ts`: `drinkTags(drink, {popular})` →
   ordered list of `{kind, label}`: Popular, Alcohol-free, Plant milk
   (oat/coconut/almond/soy). Alcohol-free whitelist and "0%" beer rule, plant
   milk by category or "LV <type>" in the name. `DrinkTags` component renders
   small, non-interactive pills (text ≥ 4.5:1 on the card in both themes) on
   `DrinkRow` and in the details sheet.

4. **Popular ranking** `src/services/popularDrinks.ts`: pure
   `rankPopularDrinks(orders, nowMs)` over `{createdAtMs, items}`: last 30 days,
   only `type: 'drink'` lines with a numeric `productId`, summing `quantity`
   (missing → 1), keep ≥ 3, sort by count desc then id, top 8. Also
   `isPopularStale(updatedAtMs, nowMs)` (> 24 h or missing) and
   `parsePopularDoc(data)` (ints only).

5. **Refresh + read** `src/services/popularDrinksService.ts`:
   `refreshPopularDrinksIfStale(db, nowMs)` reads `menu/popularDrinks`, and when
   stale queries orders with `createdAt >= now − 30 d`, ranks, and writes
   `{productIds, updatedAt: Timestamp}`. Takes the Firestore instance so the
   emulator test (`tests/popularDrinksService.test.ts`, rules on, admin context)
   can drive it. `usePopularDrinks()` reads the doc once, `[]` on error.
   `Admin.tsx` calls the refresh once after the orders listener first delivers.

6. **Popular on the page.** Map stored ids to live drinks (missing ids
   ignored); when ≥ 5 remain, a pseudo category `{id: -1, name: 'Popular'}`
   goes first in the tiles, the sections (normal vertical DrinkRows) and the
   picker sheet, and so takes part in the scroll-spy. Popular drinks get the
   tag everywhere. DOM tests: hidden at 4 live ids, shown at 5, tile and sheet
   row present, stale ids ignored.

## Verify
`npx vitest run` per file, `npx tsc --noEmit -p tsconfig.app.json` (only the 4
known firebaseService errors), `npx vite build`, then full `npm test` with the
emulators.
