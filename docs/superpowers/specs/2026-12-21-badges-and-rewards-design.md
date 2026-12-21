# Badges and rewards (birthday, referral)

Date: 2026-12-21. Status: approved in chat, spec under review.

Part 2 of the web features from the native-apps list. The prize wheel is
**not** included (business decision). Every outcome is decided by Cloud
Functions, so nothing can be won from the browser console. The same functions
serve the iOS and Android apps later.

Delivered as two PRs: **A** = functions base + badges, **B** = rewards.

## Server base (PR A)

- `functions/` beside the web app: Cloud Functions 2nd gen, TypeScript,
  Node 22, region `europe-west1`, Firebase Admin SDK.
- Its own `package.json`, `tsconfig`, vitest tests against the Firestore
  emulator. `firebase.json` gets `functions` and the functions emulator.
- Deploy only explicitly: `npx firebase deploy --only functions --project <id>`.
  Staging first.
- Main trigger `onOrderCompleted`: `onDocumentUpdated('orders/{orderId}')`,
  acts only when `status` changes to `completed` and the order has a
  `customerInfo.uid`. Idempotent: it records `processedAt` in
  `orderEffects/{orderId}` and skips orders already there.

## Badges (PR A)

Stored in `badges/{uid}`: `{ earned: { [badgeId]: timestamp }, updatedAt }`.
Rules: read if signed in and (own uid or friends); write never (server only).

On each completed order the function recomputes from that customer's completed
orders, ratings and friendships, and adds any newly earned badge (badges are
never taken away).

| id | Name | Earned when |
|---|---|---|
| `first-hookah` | First hookah | 1 completed order |
| `hookahs-10` | Regular | 10 completed orders |
| `hookahs-25` | Loyal | 25 completed orders |
| `hookahs-50` | Legend | 50 completed orders |
| `explorer` | Flavour explorer | 10 different combo ids across completed orders |
| `critic` | Critic | 10 ratings |
| `social` | Social | 5 accepted friendships |
| `christmas-2026` | Christmas 2026 | an order completed 20–31 Dec 2026 (Bucharest time) |

Badge definitions (id, name, icon, rule) live in one file in `functions/`,
with a copy of id/name/icon in `contract/badges.json` that the web reads for
display. Admins cannot edit badges in this version.

Shown on Account ("Your badges", earned in colour, rest greyed with the rule as
hint) and on FriendProfile (earned only).

## Rewards (PR B)

### Admin settings

Document `rewardSettings/current` (admin write, public read):

```
{
  birthday:          { enabled, kind, percent?, label },
  referralInviter:   { enabled, kind, percent?, label },
  referralNewcomer:  { enabled, kind, percent?, label },
  updatedAt
}
```

`kind` ∈ `free-hookah | free-drink | percent-off`; `percent` 1–100 only for
`percent-off`; `label` ≤ 60 chars is what the customer and staff see
("Free hookah on your birthday"). Edited in a "Rewards" card in Menu
Management. A reward that is created copies `kind`/`percent`/`label`, so
later settings changes do not alter rewards already given.

### Reward documents

`users/{uid}/rewards/{rewardId}`, written only by functions; owner can read.

| Field | Notes |
|---|---|
| `type` | `birthday` · `referral-inviter` · `referral-newcomer` |
| `kind`, `percent`, `label` | copied from settings |
| `status` | `available` · `reserved` · `used` · `expired` |
| `validFrom`, `validUntil` | timestamps |
| `orderId` | set while reserved/used |
| `createdAt` | |

Ids are deterministic so a retry never doubles a reward:
`birthday-{year}`, `referral-inviter-{newcomerUid}`, `referral-newcomer`.

### Birthday

- Account page: "Your birthday" (day + month, no year). Accounts only.
- Stored as `users/{uid}.birthday = "MM-DD"` plus
  `users/{uid}.birthdaySetAt = request.time`. Rule: both may be set together
  when `birthday` is absent, never changed by the customer. Mistakes are fixed
  by an admin in the Firebase console for now.
- Scheduled function `birthdayRewards`, daily 06:00 Europe/Bucharest: for
  users whose birthday is 7 days from today, create `birthday-{year}` valid
  from today until birthday + 7 days (end of day). Skipped when the setting is
  disabled. 29 Feb birthdays are treated as 28 Feb in non-leap years.
- Only a birthday set **before** that year's window starts counts for that
  year, which stops "set my birthday to today" abuse. The function compares
  `birthdaySetAt` with the window start; someone who enters it inside the
  window gets the reward from next year on.

### Referral

- When a signed-in, non-guest account opens an invite link and that account
  has **no orders**, the web writes `referrals/{uid}` =
  `{ inviterUid, code, createdAt }`.
- Rules: create only own uid, not anonymous, `inviterUid != uid`, document
  absent, `inviteCodes/{code}.uid == inviterUid`. No update; no delete.
- On `onOrderCompleted`: if this is the customer's **first** completed order and
  `referrals/{uid}` exists and was created before the order, and
  `referrals/{uid}.rewardedAt` is unset: create `referral-newcomer` for them and
  `referral-inviter-{uid}` for the inviter (each only if its setting is
  enabled), valid 60 days; set `rewardedAt`.
- The server also checks the newcomer's Auth account was created at most
  14 days before the referral document, so old accounts cannot be passed off
  as new.

### Using a reward

- Account shows "Your rewards" (available ones, with validity). The cart shows
  available rewards with a "Use on this order" toggle (one per order).
- The order is written with `rewardId`. The orders create rule gains:
  when `rewardId` is present, `users/{uid}/rewards/{rewardId}` exists, belongs
  to the caller, `status == 'available'`, and `request.time` is within its
  validity.
- Function `onOrderCreated`: marks the reward `reserved` with the `orderId`
  (transaction; if it is no longer available, it writes
  `rewardProblem: 'already-used'` on the order so staff see it).
- `onOrderCompleted`: reserved → `used`.
- `onOrderDeleted`: reserved → `available` again.
- Scheduled daily: `available` past `validUntil` → `expired`.
- The order total is unchanged. The cart says "Your reward is applied at the
  bar"; the admin order card shows "🎁 Free hookah on your birthday" and staff
  apply it on the bill.

## Tests

- functions: emulator tests for every trigger (badge thresholds, idempotency on
  repeated completion, birthday window edges incl. 29 Feb and set-inside-window,
  referral first-order only / old account / disabled setting, reserve → use →
  release on delete, expiry).
- Rules: badges read/write, rewards read own/write never, referrals create
  conditions, birthday set-once, orders create with rewardId (own, available,
  in validity; other's, used, expired refused), rewardSettings admin only.
- Web DOM: badges grid, rewards list + cart toggle, birthday field locked after
  save.
- Contract vectors for referrals, birthday and orders with `rewardId`.

## Rollout

Blaze is already on. Each PR: deploy functions + rules to **staging**, smoke
test there, then production after merge (explicit `--only` deploys). The
existing orders are not back-filled for referral; badges are back-filled once
by a script that runs the same recompute for every customer.
