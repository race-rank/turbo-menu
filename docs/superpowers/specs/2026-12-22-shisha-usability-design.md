# Shisha (hookah) menu usability: design

Date: 2026-12-22. Status: approved in chat.

## Why

On 2026-12-22 we ran four persona tests on the hookah page (`/table-N`, `/bar`). Each persona drove a phone browser against local emulators that held a copy of the real menu. The page tested was the code on `feat/drinks-ux-3`.

| Persona | Task | Result |
|---|---|---|
| Radu: regular, one hand | Darkblend with mint and grape in under a minute, then call someone to change the coals | Ordered in ~45–60 s. Searching "menta" or "grape" found nothing and showed no message. Could not call staff |
| Sara: first time | something light and fruity for 3 | 4–6 min. Nothing explains the tobaccos. She would have called staff first |
| Tom: tourist, at the bar | hookah of the day, then a second, different hookah | Hookah of the day took 20 s but its contents were unknown. Most flavour names are in Romanian. The order card covered "View Cart" |
| Mihai: 58, 125% text, 360 px | mint hookah, then call for coals | 3–4 min. Flavour names cut to about 5 letters ("Cerea…"). Searching "mint" found nothing. The call button is hard to reach |

Found by all four personas:

1. The selection summary shows "Tobacco: undefined", and the footer repeats the name ("Darkblend · darkblend · Strong").
2. The strength slider contradicts itself. Its ends say Mild … Strong, but for Virginia (range 1–3) the thumb sits at the Strong end while the label reads "3 – Mild". Values 1 and 2 are both "Very Mild". The thumb is 25 px. The cart drops the strength.
3. The steps are out of order.
   - Before a hookah is picked: Step 1, then Step 3.
   - After: Step 1, then an unnumbered "Customize Your Hookah" add-ons block, then Step 2 and Step 3. The page jumps as these appear.
4. After Add to Cart the page scrolls to the top and a "Save this combo?" dialog opens.
5. The recommended-mix card shows placeholder "Category" / "Categorie" labels.
6. The "Call waiter" button sits only under the welcome block, about 1.5 screens before the builder, and is not sticky.
   - After a tap it only turns into a faint disabled "Waiter is on the way".
   - There is no cancel. A call stays open until staff dismiss it, so a forgotten call locks that table for everyone.
7. The order status card (z-50) covers the bottom cart bar (z-40). With two orders, the cards stack to about 30% of the screen.
8. The "Added to cart" toast lingers onto /cart and /order-placed and covers the cart's back arrow.
9. White text on amber-600 has 3.19:1 contrast. The status card's buttons are 40 px. The Hookah of the day card wraps its heading to 3 lines, splits "85 / Lei" and clips the name.
10. Flavour names are mostly Romanian and cut to one line. Search is literal.
11. Nothing explains the tobaccos. The `description` field just repeats the name.

## Decisions (user, 2026-12-22)

- **Scope:** all four groups: fixes and drinks carry-overs, Call the shisha master, finding flavours, guidance for beginners.
- **Call button:**
  - "Call the shisha master", on the shisha menu only. The drinks menu stays without one.
  - **The main use is getting help choosing what to order.** Coals come second.
- **Content:**
  - Editable in admin.
  - The app ships drafts as defaults, so nothing has to be written to production data.
  - Anything typed in admin overrides the draft.
- **Layout:** no horizontal-scroll UI (standing rule from the drinks work).

## PR A: fixes and drinks carry-overs

### Builder order and layout
- **Sections, in order:**
  1. **Step 1: Choose your hookah**
  2. **Step 2: Strength**
  3. **Step 3: Flavours (up to 3)**
  4. **Extras (optional)**: the old "Customize Your Hookah" add-ons.
- Steps 2, 3 and Extras always render. Until a hookah is picked they show a short disabled placeholder ("Pick a hookah first"), so picking one never inserts blocks above the flavours.
- Picking a hookah scrolls smoothly to Step 2, or jumps without animation under reduced motion. That is the only automatic scroll.

### Strength
- The slider runs from the tobacco's `strengthRange.min` to `strengthRange.max`.
- One pure `strengthLabel(value, range)` names each value relative to its range:
  - the bottom third is "Light"
  - the middle is "Medium"
  - the top third is "Strong"
  - when the range is a single value, the label is "Medium"
- The ends of the slider show the labels of `min` and `max`.
- The default is the middle of the range, rounded down.
- The thumb is at least 44 px. The selected value is announced with `aria-valuetext`, e.g. "3, Strong".
- The strength travels with the cart line and shows in the cart ("Virginia · Strong").

### Summary, footer, price
- Fix "Tobacco: undefined". The summary reads the tobacco name.
- The footer shows each part once: hookah name · strength label · flavours.
- The selection summary and the footer show the running price before Add.

### After Add to Cart
- No scroll to the top. The builder resets in place, and focus moves to the footer's "View Cart".
- "Save this combo to your favourites?" becomes an inline line under the footer summary for 8 s: "Save as favourite?", with Save and ✕ buttons. It never opens a modal.

### Shared with drinks
- **Order status card:**
  - It sits above the bottom bar, never over it. The bar publishes `--order-footer-h` and the tracker offsets by it.
  - With several live orders it collapses to one card ("2 orders · latest: Pending") that expands on tap.
  - Its buttons are 44 px.
- **No "Added to cart" toast** on the hookah page; the cart bar bump from drinks PR 1 is used instead. Toasts are dismissed on route change, so none lingers.
- **Mix cards:** the `category` label is hidden when it is empty or equals "Category" / "Categorie".
- **Hookah of the day card:**
  - The heading stays on one line ("Hookah of the day").
  - The price never wraps (`whitespace-nowrap`), and the name gets at least its own line.
- **Buttons:** Add and Order use the same amber-700 + white (5:1) as drinks. All targets are at least 44 px.
- **Welcome block:** it shrinks to a short card of about 200 px (title, one line, background image). The full text moves behind a "More about Turbo" disclosure.

## PR B: Call the shisha master

### Copy
- **Button:** "Call the shisha master".
- **Help card:** "Not sure what to pick? The shisha master will help you choose."
- **After calling:** "The shisha master is coming to table 5", with "Called 2 min ago" and a Cancel button.
- **Admin:** the panel is renamed "Shisha master calls". Code identifiers (`waiterCalls`, `CallWaiterButton`) may stay, to keep the diff small. The Firestore collection name does not change.

### Placement
1. **Help card:** at the top of the builder, just above Step 1. It holds the full button. This is the main entry.
2. **Bottom bar:** a compact 44 px button with a bell icon and the label "Shisha master" sits at the left of the bottom bar on the hookah page, always visible. It replaces the old button under the welcome block.
3. **Order status card:** after an order is placed, the expanded card shows "Need coals or help? Call the shisha master".

### States
- **idle → calling:** the button shows a spinner and is disabled.
- **called:** a polite live region announces "The shisha master is coming to table 5". Every placement switches to the called state, which shows the time since the call (from `createdAt`) and a 44 px Cancel button.
- **Cancel:** deletes the call, which returns everything to idle.
- **Expiry:** a call older than 20 minutes counts as expired. The client shows idle and, on the next tap, deletes the stale doc before creating a new one.
- **Errors:** "Could not call the shisha master. Please try again." No table remembered: "Scan the QR code on your table to call the shisha master."

### Rules change (needs a rules deploy; ask the user before deploying)

```
match /waiterCalls/{tableId} {
  allow delete: if isAdmin()
    || (isSignedIn() && resource.data.uid == request.auth.uid)
    || (isSignedIn() && request.time > resource.data.createdAt + duration.value(20, 'm'));
}
```

`create` is unchanged; `update` stays false. Emulator rules tests cover:
- an owner can cancel
- another signed-in user cannot delete a fresh call but can delete one older than 20 minutes
- an admin can delete

## PR C: finding flavours and guidance

### Data (all optional, additive)
- **`DatabaseFlavor.nameEn?: string`:** the English name.
- **`DatabaseTobaccoType.description`:** already exists. It counts as empty when it equals the name.
- **`DatabaseRecommendedMix.contents?: string`:** a "What's in it" line. Turbo Mix leaves it empty, because guessing the flavours is the game.
- The admin editor (`MenuManagement.tsx`) gains inputs for these fields. The published `menu/current` snapshot carries them. No rules change, since `menu/*`, `flavors`, `tobaccoTypes` and `recommendedMixes` are admin-write already.

### Drafts shipped in code
- **`src/services/flavorNames.ts`:** a map from normalised Romanian flavour name to English, covering all 121 current flavours. Names already in English, or brand names ("Love66", "Lady Killer", "Code Red", "Pinkman", "Rocketman", "Skittles", "Kinder Bueno", "Jager"), map to themselves.
- **`src/services/tobaccoGuide.ts`:** a default description and strength badge per tobacco `type`:
  - virginia: "Light and sweet, the easiest start for first-timers." Badge: **Light**.
  - mix: "A balanced blend, medium strength." Badge: **Medium**.
  - darkblend: "Dark-leaf tobacco: strong, rich and long-lasting." Badge: **Strong**.
  - cigarleaf: "Cigar-leaf tobacco: very strong and dry, for experienced smokers." Badge: **Very strong**.
- **Precedence:** a value typed in admin (`nameEn`, or a description that isn't just the name) wins over the draft. The draft wins over nothing.
- The drafts are listed in the PR description for the user to review.

### Flavour cards
- The English name shows on up to 2 lines. Below it, the Romanian name shows in muted text when it differs.
- No truncation to one line. The card keeps its photo.

### Search
- Pure `searchFlavors(flavors, query)`:
  - It ignores case, diacritics and dash style, using the same normalisation as `drinkSearch`.
  - It matches substrings of the Romanian name, the English name and a small synonym list: mint↔menta, grape↔struguri, strawberry↔capsuni, watermelon↔pepene rosu, peach↔piersica, apple↔mere/mar, lemon↔lamaie, orange↔portocala, cherry↔cirese, blueberry↔afine, raspberry↔zmeura, pear↔pere, vanilla↔vanilie, chocolate↔ciocolata, cinnamon↔scortisoara, coconut↔cocos, pineapple↔ananas, melon↔pepene galben, ice/cool↔ice/menta.
  - All query words must match.
- When nothing matches, it shows "No flavour found for "…"", with a Clear button and the help-card link "Ask the shisha master".

### Tobacco tiles and mixes
- Each Step 1 tile shows its one-line description and the strength badge.
- Mix cards show `contents` when set. When it is not set, they show the `promoText` as today.

## Testing
- **Unit:**
  - `strengthLabel`
  - `searchFlavors` (diacritics, synonyms, AND, both languages)
  - flavour name and tobacco guide precedence
  - waiter-call expiry logic
- **Emulator rules tests:** the `waiterCalls` delete cases.
- **DOM tests:**
  - step order and placeholders before a hookah is picked
  - no scroll to the top after Add, and the inline save offer
  - the summary has no "undefined"
  - running price
  - every call placement and state, including Cancel
  - the tracker offset by the footer
  - flavour cards with both names
  - the search empty state
  - tobacco tiles with descriptions
- **Browser checks:**
  - sizes: 390 px, 360 px with 125% text, and desktop, with Christmas on and off
  - the full order flow
  - calling, cancelling and expiry, by seeding an old call in the emulator
- **Personas:** Radu, Sara, Tom and Mihai re-run on the final build.

## Out of scope
- A call button on the drinks menu.
- Translating the tobacco or mix names themselves.
- Machine translation.
- Admin push notifications for calls.
