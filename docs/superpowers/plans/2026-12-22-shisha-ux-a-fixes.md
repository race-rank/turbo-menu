# Shisha UX PR A: fixes and drinks carry-overs (plan)

Spec: `docs/superpowers/specs/2026-12-22-shisha-usability-design.md`, section "PR A".
Branch `feat/shisha-ux-a`, stacked on `feat/drinks-ux-3`. TDD, one small commit per task.
PR B (call button) and PR C (flavour names, search, guides) are out of scope; the old
`CallWaiterButton` stays under the welcome card and the left of the hookah bottom bar is
left free for B's compact button.

## Task 1: pure helpers (unit tests first)
- `src/services/hookahStrength.ts`
  - `strengthLabel(value, {min,max})`: bottom third Light, top third Strong, else Medium;
    single-value range Medium. Integer maths (`3·(v−min)` vs `span`, `2·span`) so 1–4 gives
    Light, Medium, Medium, Strong with no float edge.
  - `strengthRangeFor(type, tobaccoTypes)`: the tobacco doc's `strengthRange`, fallback
    3–7 for mix and 1–5 otherwise (the old hard-coded values), min/max swapped if reversed.
  - `defaultStrength(range)`: `min + floor(span/2)`.
  - `strengthValueText(value, range)`: "3, Strong" for `aria-valuetext`.
- `src/services/hookahBuild.ts`: `buildPrice(hookahPrice, addons)` (the running price,
  same sum finalizeAddToCart used), `tobaccoDisplayName(type, tobaccoTypes)` (reads by
  `type`, not `id`: the cause of "Tobacco: undefined").
- `src/services/mixCard.ts`: `mixCategoryLabel(category)`: null for empty, "Category",
  "Categorie" (any case, trimmed).
- Tests: `tests/hookahStrength.test.ts`, `tests/hookahBuild.test.ts`.

## Task 2: builder order, strength step, summary, footer, cart line
- Extract `src/components/hookah/StrengthStep.tsx` and `src/components/hookah/ExtrasStep.tsx`.
- Order: Step 1 hookah, Step 2 strength, Step 3 flavours, Extras (optional). Steps 2, 3
  and Extras always render; before a hookah (or a tobacco) is known they show a disabled
  "Pick a hookah first" placeholder.
- Hookah tiles become `<button>`s (aria-pressed, focus ring). Picking one scrolls Step 2
  into view, smooth, or `auto` under `prefers-reduced-motion`; the unused effect that
  scrolled a never-attached ref goes.
- Slider gains optional `thumbClassName`, `thumbLabel`, `valueText` props; the strength
  thumb is 44 px with `aria-valuetext`. Ends show the labels of min and max. Default is the
  middle of the range.
- Summary: "Tobacco: Virginia", "Strength: 3 · Strong", running "Total: 95 Lei".
- Footer: hookah name · strength label (no repeated tobacco name), flavours, running price;
  Add button 44 px.
- `CartItem.strengthLabel?` (cart only, not persisted to Firestore: no rules change), set
  on custom builds; Cart shows "Tobacco: Virginia · Strong".
- DOM test `tests/hookahPage.dom.test.tsx` (mocks menuService, auth, favourites, carousel,
  call button, rate prompt): step order + placeholders, no "undefined", footer once, price.

## Task 3: after Add to Cart
- No `scrollTo` top (builder add, mix add). Builder resets in place (also add-ons and ice).
- No "Added to cart" toast for builder, mix and hookah of the day; the cart bar bump shows
  it. OrderFooter gets `focusCartToken` (focus View Cart when it changes) and `saveOffer`
  (inline "Save as favourite?" with Save and ✕, 44 px) rendered under the cart summary.
  Index clears the offer after 8 s. The floating "Save this combo?" card goes.
- `src/components/ToastRouteReset.tsx` inside the router dismisses toasts on pathname change.
- Tests: Index DOM (no scroll, focus on View Cart, inline offer, gone after 8 s, Save calls
  addFavorite), footer DOM, toast reset DOM.

## Task 4: order status card
- StickyFooter publishes `--order-footer-h` (ResizeObserver), removes it on unmount.
- Tracker sits at `bottom: var(--order-footer-h, 0px)`; page padding on hookah and drinks is
  `max(6rem, footer + tracker + 1rem)`.
- Several live orders: one summary card "2 orders · latest: Pending" (button, aria-expanded)
  that expands to the full list. All tracker buttons 44 px with labels.
- Tests: extend `tests/orderStatusTracker.dom.test.tsx`; footer publishes its height.

## Task 5: cards, contrast, welcome
- Mix card: drop the literal "Category" span; show `mixCategoryLabel`. Add buttons (mix,
  community, hookah of the day Order) amber-700 + white, h-11, focus-visible ring.
- Hookah of the day: one-line heading, name on its own line (wraps, no truncate), price
  `whitespace-nowrap`, Order on the price row.
- Welcome: short card (~200 px: title, one line, image), full text behind a
  "More about Turbo" disclosure (aria-expanded). Christmas line and Santa stay.
- Tests: mix category helper, HotD + welcome DOM bits in the page test.

## Verify
Per-file vitest for every touched test file, `npx tsc --noEmit -p tsconfig.app.json`
(only the 4 known firebaseService errors), `npx vite build`. No full `npm test`
(emulators belong to the coordinator).
