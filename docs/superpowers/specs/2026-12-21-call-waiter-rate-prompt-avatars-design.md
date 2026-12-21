# Call waiter, rate-your-session prompt, profile pictures (web)

Date: 2026-12-21. Status: approved in chat, spec under review.

Part 1 of the web features taken from the native-apps list
(`2026-11-24-native-apps-roadmap-and-foundation-design.md`). None of it needs
server code. Everything is written so the iOS and Android apps can reuse the
same documents later. Rewards (badges, birthday, referral) are a separate spec:
`2026-12-21-badges-and-rewards-design.md`.

Out of scope: push notifications (web push barely works on iPhone, left to the
apps), spin wheel (not wanted yet), contests and mini-games.

## 1. Call waiter

### Customer

- Shown on the customer menu (`Index.tsx`) only when a valid table is stored
  (`isValidTableId(localStorage['turbo-table'])`). Guests can use it.
- Button "Call waiter" with a bell icon, placed under the welcome header.
- Tap → writes `waiterCalls/{tableId}`. While that document exists the button
  reads "Waiter is on the way" and is disabled. The page listens to the
  document, so the button resets when staff tap Done.
- One document per table: tapping again cannot create a second call, so there
  is nothing to rate-limit.
- If the write fails: toast "Could not call the waiter. Please try again."

### Document `waiterCalls/{tableId}`

| Field | Type | Notes |
|---|---|---|
| `tableId` | string | equals the document id |
| `uid` | string | caller, guest or account |
| `createdAt` | timestamp | `request.time` |

### Rules

```
match /waiterCalls/{tableId} {
  allow get: if isSignedIn();          // the customer watches their own table
  allow list: if isAdmin();            // only staff see all calls
  allow create: if isSignedIn()
    && tableId.matches('(table-[0-9]{1,3}|bar)')
    && request.resource.data.keys().hasOnly(['tableId', 'uid', 'createdAt'])
    && request.resource.data.tableId == tableId
    && request.resource.data.uid == request.auth.uid
    && request.resource.data.createdAt == request.time;
  allow delete: if isAdmin();
  allow update: if false;
}
```

`create` on an existing document is an update and so refused: a second tap on
the same table fails harmlessly, and the UI already shows the call as open.

### Staff

- `Admin.tsx` subscribes to `waiterCalls` (onSnapshot, ordered by `createdAt`).
- Each call is a card at the top: "Table 4 is calling · 2 min ago" with a
  **Done** button that deletes the document.
- A new call plays the existing new-order sound (`playNewOrderSound`), with a
  different pitch pattern so staff can tell it apart from an order.

## 2. Rate-your-session prompt

- Who: anyone with orders (guest or account), on the customer menu page.
- When: on load, take the customer's orders (existing query used by
  `MyOrders`), pick the newest with `status == 'completed'`, no `rating`, and an
  order time in the last 3 days.
- Each order is prompted at most once: its id is stored in localStorage key
  `turbo-rate-prompted` (list, last 20 ids) the moment the dialog opens,
  whether the customer rates or dismisses it.
- Dialog: "How was your {combo label}?" with the existing `StarRating`. Rating
  calls the existing `rateOrder(...)` (same combo rule as `MyOrders`: first
  item). Toast "Thanks for rating". "Not now" closes it.
- Shown once per page load at most, on load, before the customer can open
  any other dialog. The Santa flyover is not a dialog and does not block it.
- No rules change: the order rating path already exists.

## 3. Profile pictures

### Upload

- Account page, next to the name: avatar (the picture, or initials) and a
  "Change picture" button (file input, `accept="image/*"`). Accounts only, not
  guests (guests have no profile).
- In the browser: decode, centre-crop to a square, resize to 256×256, encode
  at quality 0.85 (canvas): webp, or jpeg where the browser cannot encode webp
  (Safari/iOS). Reject files that fail to decode: toast "That
  picture could not be read."
- Upload to Storage `avatars/{uid}/{random}.webp` (`.jpg` for jpeg), then `getDownloadURL`, then
  write the URL to `profiles/{uid}.photoURL` and to Auth `updateProfile`.
  The previous file is deleted after the new URL is saved (failure to delete is
  logged, not shown).
- "Remove picture" sets `photoURL` back to the Google photo if the account has
  one, else `null`.

### Storage rules

```
match /avatars/{uid}/{file} {
  allow read: if request.auth != null;
  allow create: if request.auth != null && request.auth.uid == uid
    && request.auth.token.firebase.sign_in_provider != 'anonymous'
    && request.resource.size < 500 * 1024
    && request.resource.contentType in ['image/webp', 'image/jpeg'];
  allow delete: if request.auth != null && request.auth.uid == uid;
}
```

The `profiles` Firestore rule already accepts an https `photoURL` up to 500
characters; no Firestore rules change.

### Where it shows

A shared `<Avatar>` component (picture, else initials on the theme colour),
used in: Account, Friends list rows, friend requests, FriendProfile header.
(Pokes arrive as toasts, which stay text-only.)

## Tests

- Rules (emulator): waiterCalls create/duplicate/invalid table/other uid/
  delete by admin only/list by admin only; avatars create own/other uid/too
  big/wrong type/delete own only.
- Unit: rate-prompt picker (newest completed unrated within 3 days, skips
  prompted ids), avatar crop maths.
- DOM: call-waiter button states (hidden without table, open call disabled,
  resets on delete); rate dialog opens once and records the id.
- Contract vectors for `waiterCalls` added to `contract/vectors/`, so the
  apps write the same shape.

## Rollout

One PR. Vercel deploys the web on merge, so the rules go first: with the
user's OK, deploy `--only firestore:rules` and `--only storage` to production
from the PR branch right before merging (both changes only add access, so the
live site is unaffected).
