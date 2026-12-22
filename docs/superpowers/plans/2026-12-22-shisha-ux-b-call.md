# Shisha UX PR B: Call the shisha master

Spec: `docs/superpowers/specs/2026-12-22-shisha-usability-design.md`, section "PR B".
Branch `feat/shisha-ux-b`, stacked on PR A (`feat/shisha-ux-a`).

The main use is getting help choosing what to order; coals come second. The
help card above Step 1 is the primary entry. Shisha menu only: the drinks page
gets nothing.

## Design

- **One state source.** `ShishaMasterCallProvider` (in `App.tsx`, around the
  routes and the order tracker) owns the Firestore watch for the table's call,
  the `calling` flag and a 30 s clock. `useShishaMasterCall()` returns
  `{ active, state: idle|calling|called, calledAt, tableLabel, canCancel, call, cancel }`.
  It subscribes only while the hookah menu is mounted (`useShishaMenuPresence()`
  in `Index`), so the drinks page and the rest of the app do no reads.
- **Expiry.** `isCallExpired(createdAt, now)`: older than 20 min. An expired doc
  shows as idle; the next tap deletes it, then creates the new call.
- **Live region.** One polite `role="status"` in the provider announces
  "The shisha master is coming to table 5", so three placements do not announce
  three times.
- **Cancel** deletes the doc. Only the caller's own call shows Cancel (the rules
  refuse anyone else on a fresh call; a button that always fails is worse than none).
- **Errors.** Toast "Could not call the shisha master. Please try again."; no
  table: "Scan the QR code on your table to call the shisha master."
  A refused create while someone else at the table already called is success.

## Placements (`ShishaMasterCall` component, three variants)

1. `card`: above Step 1, "Not sure what to pick? The shisha master will help you choose."
   and the full button. Replaces the old button under the welcome card.
2. `compact`: left of the hookah page's bottom bar, 44 px, bell + "Shisha master".
   `OrderFooter` gets a `leading` slot, and the bar shows even with an empty cart
   when `leading` is given.
3. `inline`: in the expanded order card, "Need coals or help? Call the shisha master",
   only while the hookah menu is mounted.

Save mode (`/save-favourite`) shows none of them and does not subscribe.

## Rules

`waiterCalls` delete: admin, the owner, or any signed-in user once the call is
over 20 minutes old. Create unchanged, update false. **Deploy needs the user's
approval** (the coordinator handles it).

## Tasks (TDD, one commit each)

1. Pure helpers in `src/services/waiterCalls.ts`: `isCallExpired`, `calledAgo`,
   `shishaTableLabel`. Unit tests.
2. Rules change + emulator tests in `tests/waiterCallsRules.test.ts`.
3. Service: `watchTableCallDetails`, `getTableCall` (uid + createdAt).
4. Provider, hook and `ShishaMasterCall` component; DOM tests for every state
   (idle, calling, called, cancel, expiry, errors, no table, someone else's call).
5. Wire the placements into `Index`, `OrderFooter` and `OrderStatusTracker`;
   remove `CallWaiterButton`. DOM tests: card above Step 1, bar button, tracker
   line, save mode shows none, drinks page none.
6. Admin copy: "Shisha master calls".
7. Full `npm test`, tsc, build.
