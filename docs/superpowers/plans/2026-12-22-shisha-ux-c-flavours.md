# Shisha UX PR C: finding flavours and guidance (plan)

Spec: `docs/superpowers/specs/2026-12-22-shisha-usability-design.md`, section "PR C".
Branch `feat/shisha-ux-c`, stacked on PR B. TDD, small commits. No rules change
(`menu/*`, `flavors`, `tobaccoTypes`, `recommendedMixes` are admin-write with no field whitelist).

## Tasks

1. **Types.** `DatabaseFlavor.nameEn?: string`, `DatabaseRecommendedMix.contents?: string`.
2. **`src/services/flavorNames.ts`** (test first: `tests/flavorNames.test.ts`).
   - `FLAVOR_NAMES_EN`: normalised Romanian name → English, all 121 current flavours
     (+ `menta` → Mint). Keys via `normalizeSearch` (trim, collapse spaces, lowercase, no diacritics).
   - `flavorNameEn(flavor)`: admin `nameEn` (trimmed) > draft > undefined.
   - `flavorLabels(flavor)`: `{ primary, secondary? }`; primary = English or the name,
     secondary = the Romanian name when it differs (normalised).
   - Test: every one of the 121 names resolves; precedence; secondary hidden when equal.
3. **`src/services/tobaccoGuide.ts`** (test first).
   - `TOBACCO_GUIDE[type] = { description, badge }` with the spec's exact copy.
   - `tobaccoGuide(type, tobaccoTypes)`: admin description wins unless blank or equal to the
     name (case/space-insensitive); badge always from the guide.
4. **`src/services/flavorSearch.ts`** `searchFlavors(flavors, query)` (test first).
   - `normalizeSearch` from drinkSearch; all words must match; blank query returns all.
   - Haystack: Romanian name + English name (admin or draft). Each word matches as a
     substring, or through a synonym group (alternatives matched at a word start).
5. **Menu snapshot.** Test that `publishMenuSnapshot` carries `nameEn` and `contents`
   (the collection reads spread `doc.data()`, so no code change expected).
6. **Hookah page** (DOM tests first in `tests/hookahPage.dom.test.tsx`).
   - Flavour cards: photo on top, label below; English `line-clamp-2`, Romanian muted
     below when different; no single-line truncation; card padding cut so 2 lines fit at
     360 px / 125 %.
   - Search via `searchFlavors`; empty state `No flavour found for "…"` with Clear and
     "Ask the shisha master" (calls `useShishaMasterCall().call`; shows the coming line
     once called; hidden in save mode).
   - Step 1 tiles: one-line tobacco description + strength badge.
   - Mix cards: `contents` ("What's in it") when set, else `promoText`.
   - On-page selected list uses the English label; order payloads keep the Romanian name.
7. **Admin** (`MenuManagement.tsx`): flavour "English name" input (placeholder = draft),
   mix "What's in it" input, tobacco description hint. Forms reset/edit include the fields.
8. Verify: full `npm test` with emulators, `tsc`, `vite build`.
