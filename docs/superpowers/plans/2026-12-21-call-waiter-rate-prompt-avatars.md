# Call waiter, rate prompt, profile pictures Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a call-waiter button (customer + admin), a one-time "rate your session" popup, and uploadable profile pictures to the turbo-menu web app.

**Architecture:** Pure helpers (`src/services/*.ts`) hold every rule the iOS/Android apps must copy, pinned by `contract/vectors`. Thin Firebase services wrap Firestore/Storage. React components consume them. Security is in `firestore.rules` and `storage.rules`, each covered by emulator tests.

**Tech Stack:** React 18 + Vite + TypeScript, Tailwind + shadcn/ui, Firebase JS SDK v10 (Firestore, Storage, Auth), vitest + `@firebase/rules-unit-testing` + Testing Library (jsdom).

**Spec:** `docs/superpowers/specs/2026-12-21-call-waiter-rate-prompt-avatars-design.md`

---

## Ground rules for every task

- Run tests with the emulators: `PATH=/opt/homebrew/opt/openjdk/bin:$PATH npm test` (whole suite) or
  `PATH=/opt/homebrew/opt/openjdk/bin:$PATH npx firebase emulators:exec --only firestore,storage --project demo-turbo-menu "npx vitest run tests/<file>"` (one file).
- **Never** run `npm run dev` or `vite preview`: they talk to the production database.
- `npx tsc --noEmit -p tsconfig.app.json` has exactly 4 known errors, all in `src/services/firebaseService.ts`. Any other error is yours.
- DOM tests start with `// @vitest-environment jsdom`, `import './support/animationEvents';`, and the `MemoryStorage` block copied from `tests/seasonalTheme.dom.test.tsx` (Node 26 shadows `localStorage`).
- Commit after each task, message style `feat: …` / `test: …`, ending with
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## File map

| File | Responsibility |
|---|---|
| `src/services/waiterCalls.ts` (new) | pure: `waiterTableKey(raw)` |
| `src/services/waiterCallService.ts` (new) | Firestore: call, watch own table, watch all, dismiss |
| `src/components/CallWaiterButton.tsx` (new) | customer button |
| `src/components/admin/WaiterCallsPanel.tsx` (new) | admin cards + Done |
| `src/services/ratePrompt.ts` (new) | pure: `pickRatePromptOrder`, prompted-id list |
| `src/components/RatePromptDialog.tsx` (new) | popup on the menu |
| `src/services/avatarCrop.ts` (new) | pure: `squareCropRect` |
| `src/services/avatarService.ts` (new) | resize + upload + save + remove |
| `src/components/UserAvatar.tsx` (new) | picture or initial |
| `firestore.rules`, `storage.rules` | `waiterCalls`, `avatars` |
| `src/pages/Index.tsx`, `Admin.tsx`, `Account.tsx`, `Friends.tsx`, `FriendProfile.tsx` | wiring |
| `tests/contractVectors.test.ts`, `contract/vectors/webFeatures.json` | vectors |
| `docs/contract/data-model.md` | document `waiterCalls`, `avatars` |

Note on the table id: the menu stores the **pathname** in `localStorage['turbo-table']`
(e.g. `/table-4`, see `src/pages/Index.tsx` ~line 737, or the `?table=` value from
`src/contexts/TableContext.tsx`). `waiterTableKey` turns that into the document id
`table-4` / `bar`.

---

### Task 1: Pure helpers + contract vectors

**Files:**
- Create: `src/services/waiterCalls.ts`, `src/services/ratePrompt.ts`, `src/services/avatarCrop.ts`
- Create: `tests/webFeatureHelpers.test.ts`
- Modify: `tests/contractVectors.test.ts`
- Create (generated): `contract/vectors/webFeatures.json`

- [ ] **Step 1: Write the failing tests** — `tests/webFeatureHelpers.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { waiterTableKey } from '../src/services/waiterCalls';
import {
  RATE_PROMPT_WINDOW_MS, pickRatePromptOrder, rememberPrompted, MAX_PROMPTED_IDS,
} from '../src/services/ratePrompt';
import { squareCropRect } from '../src/services/avatarCrop';

describe('waiterTableKey', () => {
  it.each([
    ['/table-4', 'table-4'],
    ['table-12', 'table-12'],
    ['/table-4/extra', 'table-4'],
    ['/bar', 'bar'],
    ['bar', 'bar'],
    ['/table-1234', null],
    ['/table-', null],
    ['/menu', null],
    ['', null],
    [null, null],
  ])('%s -> %s', (raw, expected) => {
    expect(waiterTableKey(raw as string | null)).toBe(expected);
  });
});

const NOW = 1_800_000_000_000;
const order = (id: string, ageMs: number, extra: Record<string, unknown> = {}) => ({
  orderId: id, status: 'completed', createdAtMs: NOW - ageMs, ...extra,
});

describe('pickRatePromptOrder', () => {
  it('picks the newest completed, unrated order inside the window', () => {
    const orders = [order('old', 2 * 86_400_000), order('new', 3_600_000)];
    expect(pickRatePromptOrder(orders, [], NOW)).toBe('new');
  });
  it('skips rated, not-completed, prompted and too-old orders', () => {
    const orders = [
      order('rated', 1000, { rating: 4 }),
      order('pending', 1000, { status: 'pending' }),
      order('asked', 1000),
      order('stale', RATE_PROMPT_WINDOW_MS + 1),
    ];
    expect(pickRatePromptOrder(orders, ['asked'], NOW)).toBeNull();
  });
  it('accepts an order exactly at the window edge', () => {
    expect(pickRatePromptOrder([order('edge', RATE_PROMPT_WINDOW_MS)], [], NOW)).toBe('edge');
  });
  it('ignores orders without a time', () => {
    expect(pickRatePromptOrder([{ orderId: 'x', status: 'completed' }], [], NOW)).toBeNull();
  });
});

describe('rememberPrompted', () => {
  it('appends once and keeps only the newest ids', () => {
    const many = Array.from({ length: MAX_PROMPTED_IDS }, (_, i) => `o${i}`);
    const next = rememberPrompted(many, 'fresh');
    expect(next).toHaveLength(MAX_PROMPTED_IDS);
    expect(next[next.length - 1]).toBe('fresh');
    expect(next).not.toContain('o0');
    expect(rememberPrompted(['a'], 'a')).toEqual(['a']);
  });
});

describe('squareCropRect', () => {
  it('centres a landscape picture', () => {
    expect(squareCropRect(400, 200)).toEqual({ sx: 100, sy: 0, size: 200 });
  });
  it('centres a portrait picture', () => {
    expect(squareCropRect(200, 401)).toEqual({ sx: 0, sy: 100, size: 200 });
  });
  it('keeps a square picture whole', () => {
    expect(squareCropRect(300, 300)).toEqual({ sx: 0, sy: 0, size: 300 });
  });
});
```

- [ ] **Step 2: Run, expect FAIL** (modules missing):
`npx vitest run tests/webFeatureHelpers.test.ts` (no emulator needed for this file).

- [ ] **Step 3: Implement**

`src/services/waiterCalls.ts`:
```ts
/**
 * The menu stores where the customer scanned as a pathname ("/table-4") or a
 * ?table= value. The waiterCalls document id is the bare table key, and the
 * security rule accepts only `table-<1..3 digits>` or `bar`, so this must
 * produce exactly that or null. The apps implement the same rule
 * (contract/vectors/webFeatures.json).
 */
export const waiterTableKey = (raw: string | null | undefined): string | null => {
  if (!raw) return null;
  const match = raw.match(/(?:^|\/)(table-\d{1,3}|bar)(?:\/|$)/);
  return match ? match[1] : null;
};
```

`src/services/ratePrompt.ts`:
```ts
export const RATE_PROMPT_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
export const RATE_PROMPTED_STORAGE_KEY = 'turbo-rate-prompted';
export const MAX_PROMPTED_IDS = 20;

export interface RatePromptCandidate {
  orderId: string;
  status: string;
  rating?: number;
  /** Order time, epoch ms. */
  createdAtMs?: number;
}

/** Newest completed, unrated order no older than the window and never prompted. */
export const pickRatePromptOrder = (
  orders: RatePromptCandidate[],
  promptedIds: string[],
  nowMs: number,
): string | null => {
  const eligible = orders.filter((o) =>
    o.status === 'completed'
    && o.rating == null
    && typeof o.createdAtMs === 'number'
    && nowMs - o.createdAtMs <= RATE_PROMPT_WINDOW_MS
    && !promptedIds.includes(o.orderId));
  eligible.sort((a, b) => (b.createdAtMs as number) - (a.createdAtMs as number));
  return eligible[0]?.orderId ?? null;
};

export const rememberPrompted = (ids: string[], orderId: string): string[] =>
  (ids.includes(orderId) ? ids : [...ids, orderId]).slice(-MAX_PROMPTED_IDS);

export const readPrompted = (): string[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(RATE_PROMPTED_STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

export const writePrompted = (ids: string[]): void => {
  try {
    localStorage.setItem(RATE_PROMPTED_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Private mode: the prompt may repeat next visit, which is harmless.
  }
};
```

`src/services/avatarCrop.ts`:
```ts
export const AVATAR_SIZE = 256;

/** The largest centred square inside a width×height picture, in whole pixels. */
export const squareCropRect = (width: number, height: number) => {
  const size = Math.min(width, height);
  return { sx: Math.floor((width - size) / 2), sy: Math.floor((height - size) / 2), size };
};
```

- [ ] **Step 4: Run, expect PASS:** `npx vitest run tests/webFeatureHelpers.test.ts`

- [ ] **Step 5: Add vectors.** In `tests/contractVectors.test.ts` add imports:
```ts
import { waiterTableKey } from '../src/services/waiterCalls';
import { RATE_PROMPT_WINDOW_MS, MAX_PROMPTED_IDS, pickRatePromptOrder, rememberPrompted } from '../src/services/ratePrompt';
import { squareCropRect, AVATAR_SIZE } from '../src/services/avatarCrop';
```
Then find how an existing file (e.g. `pokes.json`) is assembled and checked (search the file for `'pokes.json'` or `pokes:`), and add a `webFeatures.json` entry in the same structure with description
`"Call waiter table key, rate-prompt order choice, avatar crop. Constants: RATE_PROMPT_WINDOW_MS, MAX_PROMPTED_IDS, AVATAR_SIZE."` and functions:
```ts
{
  constants: build([{ name: 'values', input: null }], () => ({ RATE_PROMPT_WINDOW_MS, MAX_PROMPTED_IDS, AVATAR_SIZE })),
  waiterTableKey: build(
    ['/table-4', 'table-12', '/table-4/extra', '/bar', 'bar', '/table-1234', '/table-', '/menu', '', null]
      .map((raw) => ({ name: String(raw), input: raw })),
    (raw) => waiterTableKey(raw as string | null),
  ),
  pickRatePromptOrder: build([
    { name: 'newest wins', input: { orders: [
      { orderId: 'old', status: 'completed', createdAtMs: T0 - 172_800_000 },
      { orderId: 'new', status: 'completed', createdAtMs: T0 - 3_600_000 }], promptedIds: [], nowMs: T0 } },
    { name: 'rated, pending, prompted, stale skipped', input: { orders: [
      { orderId: 'rated', status: 'completed', rating: 4, createdAtMs: T0 - 1000 },
      { orderId: 'pending', status: 'pending', createdAtMs: T0 - 1000 },
      { orderId: 'asked', status: 'completed', createdAtMs: T0 - 1000 },
      { orderId: 'stale', status: 'completed', createdAtMs: T0 - RATE_PROMPT_WINDOW_MS - 1 }],
      promptedIds: ['asked'], nowMs: T0 } },
    { name: 'window edge included', input: { orders: [
      { orderId: 'edge', status: 'completed', createdAtMs: T0 - RATE_PROMPT_WINDOW_MS }], promptedIds: [], nowMs: T0 } },
  ], ({ orders, promptedIds, nowMs }) => pickRatePromptOrder(orders, promptedIds, nowMs)),
  rememberPrompted: build([
    { name: 'append', input: { ids: ['a'], orderId: 'b' } },
    { name: 'no duplicate', input: { ids: ['a'], orderId: 'a' } },
    { name: 'cap', input: { ids: Array.from({ length: 20 }, (_, i) => `o${i}`), orderId: 'fresh' } },
  ], ({ ids, orderId }) => rememberPrompted(ids, orderId)),
  squareCropRect: build([
    { name: 'landscape', input: { width: 400, height: 200 } },
    { name: 'portrait odd', input: { width: 200, height: 401 } },
    { name: 'square', input: { width: 300, height: 300 } },
  ], ({ width, height }) => squareCropRect(width, height)),
}
```
Generate: `UPDATE_VECTORS=1 npx vitest run tests/contractVectors.test.ts`, then run once more without the variable; expect PASS and a new `contract/vectors/webFeatures.json`.

- [ ] **Step 6: Commit** `feat: pure helpers for call waiter, rate prompt and avatars` (add the 3 services, both tests, the JSON).

---

### Task 2: `waiterCalls` Firestore rules

**Files:**
- Modify: `firestore.rules` (add after the `notifications` block, ~line 478)
- Create: `tests/waiterCallsRules.test.ts`

- [ ] **Step 1: Failing test** — `tests/waiterCallsRules.test.ts`

```ts
import { readFileSync } from 'fs';
import {
  initializeTestEnvironment, assertSucceeds, assertFails, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest';

let env: RulesTestEnvironment;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-turbo-menu-waiter',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const alice = () => env.authenticatedContext('alice').firestore();
const staff = () => env.authenticatedContext('staff', { admin: true }).firestore();
const call = (tableId: string, uid = 'alice') => ({ tableId, uid, createdAt: serverTimestamp() });
const seed = (tableId: string) => env.withSecurityRulesDisabled((ctx) =>
  setDoc(doc(ctx.firestore(), 'waiterCalls', tableId), { tableId, uid: 'bob', createdAt: new Date() }));

describe('waiterCalls', () => {
  test('a signed-in customer (guest or account) can call for a real table or the bar', async () => {
    await assertSucceeds(setDoc(doc(alice(), 'waiterCalls/table-4'), call('table-4')));
    await assertSucceeds(setDoc(doc(alice(), 'waiterCalls/bar'), call('bar')));
  });
  test('signed-out callers are refused', async () => {
    await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), 'waiterCalls/table-4'), call('table-4')));
  });
  test('a second call for an open table is refused', async () => {
    await seed('table-4');
    await assertFails(setDoc(doc(alice(), 'waiterCalls/table-4'), call('table-4')));
  });
  test('bad ids, mismatched fields, someone else\'s uid, client time and extra keys are refused', async () => {
    await assertFails(setDoc(doc(alice(), 'waiterCalls/kitchen'), call('kitchen')));
    await assertFails(setDoc(doc(alice(), 'waiterCalls/table-1234'), call('table-1234')));
    await assertFails(setDoc(doc(alice(), 'waiterCalls/table-4'), call('table-5')));
    await assertFails(setDoc(doc(alice(), 'waiterCalls/table-4'), call('table-4', 'bob')));
    await assertFails(setDoc(doc(alice(), 'waiterCalls/table-4'), { tableId: 'table-4', uid: 'alice', createdAt: new Date() }));
    await assertFails(setDoc(doc(alice(), 'waiterCalls/table-4'), { ...call('table-4'), note: 'hi' }));
  });
  test('a customer can read one call but not list them all', async () => {
    await seed('table-4');
    await assertSucceeds(getDoc(doc(alice(), 'waiterCalls/table-4')));
    await assertFails(getDocs(collection(alice(), 'waiterCalls')));
  });
  test('only staff list and delete; nobody updates', async () => {
    await seed('table-4');
    await assertSucceeds(getDocs(collection(staff(), 'waiterCalls')));
    await assertFails(deleteDoc(doc(alice(), 'waiterCalls/table-4')));
    await assertFails(updateDoc(doc(staff(), 'waiterCalls/table-4'), { uid: 'x' }));
    await assertSucceeds(deleteDoc(doc(staff(), 'waiterCalls/table-4')));
  });
});
```

- [ ] **Step 2: Run, expect FAIL** (no rule → everything denied, so the `assertSucceeds` tests fail).

- [ ] **Step 3: Add the rule** to `firestore.rules`:
```
    // Call waiter. One document per table, so a second tap on an open call is
    // an update and refused: nothing to rate-limit. Guests can call (they are
    // signed in anonymously). Customers may read one document - their own
    // table's - but only staff may list them all.
    match /waiterCalls/{tableId} {
      allow get: if isSignedIn();
      allow list: if isAdmin();
      allow create: if isSignedIn()
        && tableId.matches('table-[0-9]{1,3}|bar')
        && request.resource.data.keys().hasOnly(['tableId', 'uid', 'createdAt'])
        && request.resource.data.tableId == tableId
        && request.resource.data.uid == request.auth.uid
        && request.resource.data.createdAt == request.time;
      allow delete: if isAdmin();
      allow update: if false;
    }
```
(`matches` in rules is a full match, so no anchors are needed.)

- [ ] **Step 4: Run, expect PASS**; then run `tests/rules.test.ts` too, to confirm nothing else moved.

- [ ] **Step 5: Mutation check:** temporarily delete the `request.resource.data.uid == request.auth.uid` line, confirm the "someone else's uid" test fails, restore it. Commit `feat: waiterCalls security rules`.

---

### Task 3: `avatars` Storage rules

**Files:**
- Modify: `storage.rules` (new match block after `/menu/{allPaths=**}`)
- Modify: `tests/storageRules.test.ts` (new `describe`)

- [ ] **Step 1: Failing tests** — append to `tests/storageRules.test.ts`:
```ts
describe('storage.rules: profile pictures', () => {
  const alice = () => testEnv.authenticatedContext('alice-uid').storage();
  const bob = () => testEnv.authenticatedContext('bob-uid').storage();

  test('an account can upload its own small webp', async () => {
    await assertSucceeds(uploadBytes(ref(alice(), 'avatars/alice-uid/a1.webp'), bytes(), webp));
  });
  test('not into someone else\'s folder, not when signed out', async () => {
    await assertFails(uploadBytes(ref(bob(), 'avatars/alice-uid/b1.webp'), bytes(), webp));
    await assertFails(uploadBytes(ref(guest(), 'avatars/alice-uid/g1.webp'), bytes(), webp));
  });
  test('500KB or more, or not webp, is refused', async () => {
    await assertFails(uploadBytes(ref(alice(), 'avatars/alice-uid/big.webp'), bytes(500 * 1024), webp));
    await assertFails(uploadBytes(ref(alice(), 'avatars/alice-uid/p.png'), bytes(), { contentType: 'image/png' }));
  });
  test('any signed-in user can read; signed out cannot', async () => {
    await seed('avatars/alice-uid/r1.webp');
    await assertSucceeds(getBytes(ref(bob(), 'avatars/alice-uid/r1.webp')));
    await assertFails(getBytes(ref(guest(), 'avatars/alice-uid/r1.webp')));
  });
  test('only the owner deletes', async () => {
    await seed('avatars/alice-uid/d1.webp');
    await assertFails(deleteObject(ref(bob(), 'avatars/alice-uid/d1.webp')));
    await assertSucceeds(deleteObject(ref(alice(), 'avatars/alice-uid/d1.webp')));
  });
});
```

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Rule** in `storage.rules`:
```
    // Profile pictures. Resized to 256px webp in the browser, so 500KB is a
    // generous ceiling. Readable by any signed-in user: friends' lists show
    // them, and the random file name keeps URLs unguessable anyway.
    match /avatars/{uid}/{file} {
      allow read: if request.auth != null;
      allow create: if request.auth != null && request.auth.uid == uid
        && request.resource.size < 500 * 1024
        && request.resource.contentType == 'image/webp';
      allow delete: if request.auth != null && request.auth.uid == uid;
    }
```

- [ ] **Step 4: Run, expect PASS.** Mutation check: remove `request.auth.uid == uid` from create, confirm the bob test fails, restore. Commit `feat: storage rules for profile pictures`.

---

### Task 4: Call waiter — service + customer button

**Files:**
- Create: `src/services/waiterCallService.ts`, `src/components/CallWaiterButton.tsx`
- Modify: `src/pages/Index.tsx` (render under `<WelcomeHeader />`, ~line 809)
- Create: `tests/callWaiterButton.dom.test.tsx`

- [ ] **Step 1: Service** `src/services/waiterCallService.ts`:
```ts
import {
  collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc,
  type FirestoreError, type Unsubscribe,
} from 'firebase/firestore';
import { firestore } from '@/lib/firebase';

export interface WaiterCall { tableId: string; uid: string; createdAt: Date }

const callRef = (tableId: string) => doc(firestore, 'waiterCalls', tableId);

export const callWaiter = (tableId: string, uid: string): Promise<void> =>
  setDoc(callRef(tableId), { tableId, uid, createdAt: serverTimestamp() });

/** Fires with true while the table has an open call. */
export const watchTableCall = (
  tableId: string, onChange: (open: boolean) => void, onError: (e: FirestoreError) => void,
): Unsubscribe => onSnapshot(callRef(tableId), (snap) => onChange(snap.exists()), onError);

export const watchAllCalls = (
  onChange: (calls: WaiterCall[]) => void, onError: (e: FirestoreError) => void,
): Unsubscribe => onSnapshot(
  query(collection(firestore, 'waiterCalls'), orderBy('createdAt', 'asc')),
  (snapshot) => onChange(snapshot.docs.map((d) => {
    const data = d.data({ serverTimestamps: 'estimate' });
    return { tableId: d.id, uid: data.uid, createdAt: data.createdAt?.toDate?.() ?? new Date() };
  })),
  onError,
);

export const dismissCall = (tableId: string): Promise<void> => deleteDoc(callRef(tableId));
```

- [ ] **Step 2: Failing DOM test** `tests/callWaiterButton.dom.test.tsx` (add the MemoryStorage block first, as in Ground rules):
```tsx
const callWaiter = vi.fn();
let emit: (open: boolean) => void = () => {};
vi.mock('../src/services/waiterCallService', () => ({
  callWaiter: (...a: unknown[]) => callWaiter(...a),
  watchTableCall: (_t: string, onChange: (open: boolean) => void) => { emit = onChange; return () => {}; },
}));
vi.mock('../src/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'alice' } }) }));
vi.mock('../src/hooks/use-toast', () => ({ toast: vi.fn() }));
const { CallWaiterButton } = await import('../src/components/CallWaiterButton');

afterEach(() => { cleanup(); localStorage.clear(); callWaiter.mockReset(); });

it('is hidden without a scanned table', () => {
  render(<CallWaiterButton />);
  expect(screen.queryByRole('button', { name: /call waiter/i })).toBeNull();
});

it('calls for the stored table and shows the open state until staff clear it', async () => {
  localStorage.setItem('turbo-table', '/table-4');
  callWaiter.mockResolvedValue(undefined);
  render(<CallWaiterButton />);
  fireEvent.click(screen.getByRole('button', { name: /call waiter/i }));
  await waitFor(() => expect(callWaiter).toHaveBeenCalledWith('table-4', 'alice'));
  act(() => emit(true));
  expect(screen.getByRole('button', { name: /waiter is on the way/i })).toBeDisabled();
  act(() => emit(false));
  expect(screen.getByRole('button', { name: /call waiter/i })).toBeEnabled();
});

it('shows an error toast and stays usable when the call fails', async () => {
  localStorage.setItem('turbo-table', '/bar');
  callWaiter.mockRejectedValue(new Error('offline'));
  const { toast } = await import('../src/hooks/use-toast');
  render(<CallWaiterButton />);
  fireEvent.click(screen.getByRole('button', { name: /call waiter/i }));
  await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({
    title: 'Could not call the waiter. Please try again.' })));
  expect(screen.getByRole('button', { name: /call waiter/i })).toBeEnabled();
});
```
Imports at top: `import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'; import React from 'react'; import { afterEach, expect, it, vi } from 'vitest';`

- [ ] **Step 3: Run, expect FAIL** (component missing).

- [ ] **Step 4: Component** `src/components/CallWaiterButton.tsx`:
```tsx
import React, { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { waiterTableKey } from '@/services/waiterCalls';
import { TURBO_TABLE_STORAGE_KEY } from '@/services/tableValidation';
import { callWaiter, watchTableCall } from '@/services/waiterCallService';

const readTable = () => {
  try { return waiterTableKey(localStorage.getItem(TURBO_TABLE_STORAGE_KEY)); } catch { return null; }
};

export const CallWaiterButton: React.FC = () => {
  const { user } = useAuth();
  const [tableId] = useState(readTable);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!tableId || !user) return;
    return watchTableCall(tableId, setOpen, (error) => console.error('Waiter call watch failed:', error));
  }, [tableId, user]);

  if (!tableId || !user) return null;

  const handleClick = async () => {
    setSending(true);
    try {
      await callWaiter(tableId, user.uid);
      setOpen(true);
    } catch (error) {
      console.error('Call waiter failed:', error);
      toast({ title: 'Could not call the waiter. Please try again.', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-4 flex justify-center">
      <Button onClick={handleClick} disabled={open || sending} variant={open ? 'secondary' : 'default'}>
        <BellRing className="mr-2 h-4 w-4" />
        {open ? 'Waiter is on the way' : 'Call waiter'}
      </Button>
    </div>
  );
};
```
Check `useAuth()` returns `{ user }` where `user` is a Firebase `User | null` (see `src/contexts/AuthContext.tsx`). Note the scan effect in Index writes `turbo-table` on mount; the button reads it once at its own mount, which runs after Index's effect only on a re-render. To be safe, make `tableId` reactive: replace `useState(readTable)` with `const { table } = useTable(); const tableId = waiterTableKey(table) ?? readTable();` using `useTable` from `@/contexts/TableContext` — then add `vi.mock('../src/contexts/TableContext', () => ({ useTable: () => ({ table: null }) }))` to the test.

- [ ] **Step 5: Run, expect PASS.**

- [ ] **Step 6: Wire** in `src/pages/Index.tsx`: import `CallWaiterButton` and render `<CallWaiterButton />` directly after `<WelcomeHeader />`.

- [ ] **Step 7: Full suite + tsc** (Ground rules). Commit `feat: call waiter button on the menu`.

---

### Task 5: Call waiter — admin panel

**Files:**
- Create: `src/components/admin/WaiterCallsPanel.tsx`
- Modify: `src/pages/Admin.tsx`
- Create: `tests/waiterCallsPanel.dom.test.tsx`

- [ ] **Step 1: Failing DOM test:**
```tsx
const dismissCall = vi.fn().mockResolvedValue(undefined);
let emit: (calls: unknown[]) => void = () => {};
vi.mock('../src/services/waiterCallService', () => ({
  watchAllCalls: (onChange: (c: unknown[]) => void) => { emit = onChange; return () => {}; },
  dismissCall: (...a: unknown[]) => dismissCall(...a),
}));
const { WaiterCallsPanel } = await import('../src/components/admin/WaiterCallsPanel');

it('renders nothing with no calls, a card per call, and Done dismisses it', async () => {
  const onNewCall = vi.fn();
  const { container } = render(<WaiterCallsPanel onNewCall={onNewCall} />);
  act(() => emit([]));
  expect(container.textContent).toBe('');
  act(() => emit([{ tableId: 'table-4', uid: 'a', createdAt: new Date() }]));
  expect(screen.getByText('Table 4 is calling')).toBeTruthy();
  expect(onNewCall).toHaveBeenCalledTimes(1);
  act(() => emit([
    { tableId: 'table-4', uid: 'a', createdAt: new Date() },
    { tableId: 'bar', uid: 'b', createdAt: new Date() },
  ]));
  expect(screen.getByText('The bar is calling')).toBeTruthy();
  expect(onNewCall).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getAllByRole('button', { name: /done/i })[0]);
  await waitFor(() => expect(dismissCall).toHaveBeenCalledWith('table-4'));
});

it('does not ring for calls already open when the page loads', () => {
  const onNewCall = vi.fn();
  render(<WaiterCallsPanel onNewCall={onNewCall} />);
  act(() => emit([{ tableId: 'table-2', uid: 'a', createdAt: new Date() }]));
  expect(onNewCall).toHaveBeenCalledTimes(0);
});
```
(The first emit is treated as the initial load: it never rings. In the first test the initial emit is `[]`, so the later calls ring.)

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Component** `src/components/admin/WaiterCallsPanel.tsx`:
```tsx
import React, { useEffect, useRef, useState } from 'react';
import { BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { dismissCall, watchAllCalls, type WaiterCall } from '@/services/waiterCallService';

export const tableLabel = (tableId: string) =>
  tableId === 'bar' ? 'The bar' : `Table ${tableId.replace('table-', '')}`;

const minutesAgo = (date: Date) => {
  const minutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
  return minutes === 0 ? 'just now' : `${minutes} min ago`;
};

export const WaiterCallsPanel: React.FC<{ onNewCall: () => void }> = ({ onNewCall }) => {
  const [calls, setCalls] = useState<WaiterCall[]>([]);
  const seen = useRef<Set<string> | null>(null);
  const onNewCallRef = useRef(onNewCall);
  onNewCallRef.current = onNewCall;

  useEffect(() => watchAllCalls((next) => {
    const keys = new Set(next.map((c) => `${c.tableId}@${c.createdAt.getTime()}`));
    if (seen.current) {
      for (const key of keys) if (!seen.current.has(key)) { onNewCallRef.current(); break; }
    }
    seen.current = keys;
    setCalls(next);
  }, (error) => console.error('Waiter calls subscription failed:', error)), []);

  if (calls.length === 0) return null;

  return (
    <div className="space-y-2 p-4">
      {calls.map((call) => (
        <Card key={call.tableId} className="border-amber-400 bg-turbo-card">
          <CardContent className="flex items-center gap-3 p-4">
            <BellRing className="h-5 w-5 shrink-0 text-amber-400" />
            <div className="flex-1">
              <p className="font-bold">{`${tableLabel(call.tableId)} is calling`}</p>
              <p className="text-xs text-turbo-muted">{minutesAgo(call.createdAt)}</p>
            </div>
            <Button size="sm" onClick={() => dismissCall(call.tableId).catch((error) =>
              console.error('Dismiss waiter call failed:', error))}>
              Done
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
```
The `onNewCall` test counts "a new key appeared" once per emit, which is what the test expects (2 calls after the second emit that adds `bar`).

- [ ] **Step 4: Run, expect PASS.**

- [ ] **Step 5: Wire into `src/pages/Admin.tsx`:**
  - Add a second sound next to `playNewOrderSound` (~line 58), same body but a three-note bell `[1320, 990, 1320]` with `0.14` spacing, named `playWaiterCallSound`.
  - Render `{uid && isAdmin && <WaiterCallsPanel onNewCall={playWaiterCallSound} />}` directly after the `</header>` of the main return (~line 230). Use the same `uid`/`isAdmin` values the orders subscription effect uses (~line 63), so it only subscribes once staff are signed in.

- [ ] **Step 6: Full suite + tsc.** Commit `feat: waiter calls on the admin page`.

---

### Task 6: Rate-your-session popup

**Files:**
- Create: `src/components/RatePromptDialog.tsx`
- Modify: `src/pages/Index.tsx`
- Create: `tests/ratePromptDialog.dom.test.tsx`

- [ ] **Step 1: Failing DOM test** (MemoryStorage block first):
```tsx
const NOW = Date.now();
const getOrdersForUser = vi.fn();
const rateOrder = vi.fn().mockResolvedValue(undefined);
vi.mock('../src/services/orderService', () => ({ getOrdersForUser: (...a: unknown[]) => getOrdersForUser(...a) }));
vi.mock('../src/services/ratingsService', () => ({ rateOrder: (...a: unknown[]) => rateOrder(...a) }));
vi.mock('../src/contexts/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'alice' }, loading: false }) }));
vi.mock('../src/hooks/use-toast', () => ({ toast: vi.fn() }));
const { RatePromptDialog } = await import('../src/components/RatePromptDialog');
const { RATE_PROMPTED_STORAGE_KEY } = await import('../src/services/ratePrompt');

const completed = {
  orderId: 'o1', status: 'completed', createdAt: new Date(NOW - 3_600_000),
  items: [{ comboId: 'c1', comboLabel: 'Darkblend · Mint' }],
};

afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

it('asks about the newest completed order once, and rating it calls rateOrder', async () => {
  getOrdersForUser.mockResolvedValue([completed]);
  render(<RatePromptDialog />);
  expect(await screen.findByText('How was your Darkblend · Mint?')).toBeTruthy();
  expect(JSON.parse(localStorage.getItem(RATE_PROMPTED_STORAGE_KEY)!)).toEqual(['o1']);
  fireEvent.click(screen.getByRole('button', { name: /4 star/i }));
  await waitFor(() => expect(rateOrder).toHaveBeenCalledWith('alice', 'o1', 'c1', 'Darkblend · Mint', 4));
});

it('stays closed for an order already prompted', async () => {
  localStorage.setItem(RATE_PROMPTED_STORAGE_KEY, JSON.stringify(['o1']));
  getOrdersForUser.mockResolvedValue([completed]);
  render(<RatePromptDialog />);
  await waitFor(() => expect(getOrdersForUser).toHaveBeenCalled());
  expect(screen.queryByText(/How was your/)).toBeNull();
});

it('stays closed when loading orders fails', async () => {
  getOrdersForUser.mockRejectedValue(new Error('offline'));
  render(<RatePromptDialog />);
  await waitFor(() => expect(getOrdersForUser).toHaveBeenCalled());
  expect(screen.queryByText(/How was your/)).toBeNull();
});
```
Before writing the star assertion, open `src/components/StarRating.tsx` and use the accessible name its buttons actually have (adjust `/4 star/i` to match, e.g. `'Rate 4 out of 5'`).

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Component** `src/components/RatePromptDialog.tsx`:
```tsx
import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { StarRating } from '@/components/StarRating';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { getOrdersForUser, type OrderDetails } from '@/services/orderService';
import { rateOrder } from '@/services/ratingsService';
import { pickRatePromptOrder, readPrompted, rememberPrompted, writePrompted } from '@/services/ratePrompt';

// Same rule as MyOrders: one rating per order, filed under the first item.
const labelFor = (order: OrderDetails) =>
  order.items?.[0]?.comboLabel ?? order.items?.[0]?.name ?? 'last session';

export const RatePromptDialog: React.FC = () => {
  const { user, loading } = useAuth();
  const [order, setOrder] = useState<OrderDetails | null>(null);

  useEffect(() => {
    if (loading || !user) return;
    let cancelled = false;
    getOrdersForUser(user.uid).then((orders) => {
      if (cancelled) return;
      const prompted = readPrompted();
      const id = pickRatePromptOrder(
        orders.map((o) => ({ orderId: o.orderId, status: o.status, rating: o.rating,
          createdAtMs: o.createdAt instanceof Date ? o.createdAt.getTime() : undefined })),
        prompted, Date.now());
      const picked = orders.find((o) => o.orderId === id);
      if (!picked?.items?.[0]?.comboId) return;
      writePrompted(rememberPrompted(prompted, picked.orderId));
      setOrder(picked);
    }).catch((error) => console.warn('Rate prompt skipped:', error));
    return () => { cancelled = true; };
  }, [user, loading]);

  if (!order || !user) return null;
  const label = labelFor(order);

  const handleRate = async (score: number) => {
    const comboId = order.items[0].comboId as string;
    setOrder(null);
    try {
      await rateOrder(user.uid, order.orderId, comboId, label, score);
      toast({ title: 'Thanks for rating' });
    } catch (error) {
      console.error('Rating failed:', error);
      toast({ title: 'Could not save your rating', variant: 'destructive' });
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) setOrder(null); }}>
      <DialogContent className="bg-turbo-card">
        <DialogHeader><DialogTitle>{`How was your ${label}?`}</DialogTitle></DialogHeader>
        <div className="flex flex-col items-center gap-4 py-2">
          <StarRating value={0} onChange={handleRate} />
          <Button variant="ghost" onClick={() => setOrder(null)}>Not now</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
```
Match `StarRating`'s real props (open the file; if it is `onRate`/`score`, use those). If `CartItem` has no `comboLabel`/`comboId`, copy whatever `MyOrders.tsx` (~lines 36–50) reads.

- [ ] **Step 4: Run, expect PASS.**

- [ ] **Step 5: Wire:** render `<RatePromptDialog />` in `src/pages/Index.tsx` once, just before the existing mix `<Dialog>` (~line 1299). It is a separate Radix dialog that only opens on load, before the customer can open the mix dialog.

- [ ] **Step 6: Full suite + tsc.** Commit `feat: ask to rate the last session on the next visit`.

---

### Task 7: Profile pictures

**Files:**
- Create: `src/services/avatarService.ts`, `src/components/UserAvatar.tsx`
- Modify: `src/pages/Account.tsx` (~lines 155–158), `src/pages/Friends.tsx` (row types ~line 30, `resolveName` ~line 126, rows ~596 and ~646), `src/pages/FriendProfile.tsx` (header ~line 168)
- Create: `tests/userAvatar.dom.test.tsx`

- [ ] **Step 1: Failing DOM test** `tests/userAvatar.dom.test.tsx`:
```tsx
const { UserAvatar } = await import('../src/components/UserAvatar');
afterEach(cleanup);

it('shows the picture when there is one', () => {
  render(<UserAvatar name="Alex" photoURL="https://example.com/a.webp" />);
  expect(screen.getByRole('img', { name: 'Alex' }).getAttribute('src')).toBe('https://example.com/a.webp');
});
it('falls back to the first letter, and to ? without a name', () => {
  render(<UserAvatar name="maria" photoURL={null} />);
  expect(screen.getByText('M')).toBeTruthy();
  cleanup();
  render(<UserAvatar name={null} photoURL={null} />);
  expect(screen.getByText('?')).toBeTruthy();
});
it('falls back to the letter when the picture fails to load', () => {
  render(<UserAvatar name="Alex" photoURL="https://example.com/broken.webp" />);
  fireEvent.error(screen.getByRole('img', { name: 'Alex' }));
  expect(screen.getByText('A')).toBeTruthy();
});
it('ignores non-https URLs', () => {
  render(<UserAvatar name="Alex" photoURL="javascript:alert(1)" />);
  expect(screen.queryByRole('img')).toBeNull();
});
```

- [ ] **Step 2: Run, expect FAIL.**

- [ ] **Step 3: Component** `src/components/UserAvatar.tsx`:
```tsx
import React, { useState } from 'react';
import { cn } from '@/lib/utils';

const SIZES = { sm: 'h-8 w-8 text-sm', md: 'h-10 w-10 text-base', lg: 'h-14 w-14 text-xl' } as const;

export const UserAvatar: React.FC<{
  name: string | null | undefined;
  photoURL: string | null | undefined;
  size?: keyof typeof SIZES;
  className?: string;
}> = ({ name, photoURL, size = 'md', className }) => {
  const [failed, setFailed] = useState<string | null>(null);
  const usable = photoURL && photoURL.startsWith('https://') && failed !== photoURL;
  const base = cn('shrink-0 rounded-full', SIZES[size], className);
  if (usable) {
    return <img src={photoURL} alt={name ?? 'Profile picture'} className={cn(base, 'object-cover')}
      referrerPolicy="no-referrer" onError={() => setFailed(photoURL)} />;
  }
  return (
    <div className={cn(base, 'flex items-center justify-center bg-primary font-bold text-primary-foreground')}>
      {(name?.trim() || '?').charAt(0).toUpperCase()}
    </div>
  );
};
```
(`referrerPolicy="no-referrer"` lets Google profile photos load.)

- [ ] **Step 4: Run, expect PASS.**

- [ ] **Step 5: Service** `src/services/avatarService.ts` (browser-only; covered by the Storage rules tests and a manual check, not unit tests):
```ts
import { updateProfile, type User } from 'firebase/auth';
import { deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { app } from '@/lib/firebase';
import { upsertPublicProfile } from '@/services/profileService';
import { AVATAR_SIZE, squareCropRect } from '@/services/avatarCrop';

const storage = () => getStorage(app);

/** Centre-crop to a square, scale to 256px, encode webp. Throws if the file is not a readable picture. */
export const toAvatarWebp = async (file: File): Promise<Blob> => {
  const bitmap = await createImageBitmap(file);
  const { sx, sy, size } = squareCropRect(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.85));
  if (!blob || blob.type !== 'image/webp') throw new Error('This browser cannot make webp pictures');
  return blob;
};

/** True only for a file we uploaded into this user's own avatars folder. */
const isOwnAvatarUrl = (url: string | null, uid: string) =>
  !!url && url.includes(`/o/avatars%2F${encodeURIComponent(uid)}%2F`);

const deleteOldAvatar = async (oldUrl: string | null, uid: string) => {
  if (!isOwnAvatarUrl(oldUrl, uid)) return;
  await deleteObject(ref(storage(), oldUrl as string)).catch((error) =>
    console.error('Old profile picture not deleted:', error));
};

const savePhotoURL = async (user: User, photoURL: string | null) => {
  await updateProfile(user, { photoURL });
  await upsertPublicProfile(user);
};

export const uploadAvatar = async (user: User, file: File): Promise<string> => {
  const blob = await toAvatarWebp(file);
  const oldUrl = user.photoURL;
  const fileRef = ref(storage(), `avatars/${user.uid}/${crypto.randomUUID()}.webp`);
  await uploadBytes(fileRef, blob, { contentType: 'image/webp', cacheControl: 'public, max-age=31536000' });
  const url = await getDownloadURL(fileRef);
  await savePhotoURL(user, url);
  await deleteOldAvatar(oldUrl, user.uid);
  return url;
};

/** Back to the Google photo when the account has one, else no picture. */
export const removeAvatar = async (user: User): Promise<void> => {
  const oldUrl = user.photoURL;
  const google = user.providerData.find((p) => p.providerId === 'google.com')?.photoURL ?? null;
  await savePhotoURL(user, google);
  await deleteOldAvatar(oldUrl, user.uid);
};

export const hasCustomAvatar = (user: User) => isOwnAvatarUrl(user.photoURL, user.uid);
```
Note: `upsertUserProfile` also copies `user.photoURL` into `users/{uid}` on sign-in, so that copy catches up on the next sign-in; nothing else needs to change.

- [ ] **Step 6: Account page.** In `src/pages/Account.tsx` replace the initial circle (~lines 155–158) with:
```tsx
<div className="flex shrink-0 flex-col items-center gap-1">
  <UserAvatar name={user.displayName || user.email} photoURL={user.photoURL} size="lg" />
  <label className="cursor-pointer text-xs text-primary underline">
    {uploading ? 'Saving…' : 'Change picture'}
    <input type="file" accept="image/*" className="sr-only" disabled={uploading}
      onChange={handlePicture} />
  </label>
  {hasCustomAvatar(user) && (
    <button type="button" className="text-xs text-turbo-muted underline" disabled={uploading}
      onClick={handleRemovePicture}>Remove</button>
  )}
</div>
```
and add in the component:
```tsx
const [uploading, setUploading] = useState(false);
const [, forceRender] = useState(0);
const handlePicture = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file || !user) return;
  setUploading(true);
  try {
    await uploadAvatar(user, file);
    forceRender((n) => n + 1); // user object is mutated in place by updateProfile
  } catch (error) {
    console.error('Picture upload failed:', error);
    toast({ title: 'That picture could not be read.', variant: 'destructive' });
  } finally {
    setUploading(false);
  }
};
const handleRemovePicture = async () => {
  if (!user) return;
  setUploading(true);
  try { await removeAvatar(user); forceRender((n) => n + 1); }
  catch (error) { console.error(error); toast({ title: 'Could not remove the picture', variant: 'destructive' }); }
  finally { setUploading(false); }
};
```
Check how `saveName` in the same file refreshes after `updateProfile` and reuse that mechanism instead of `forceRender` if one exists. Use the toast import Account already has.

- [ ] **Step 7: Friends + FriendProfile.**
  - `src/pages/Friends.tsx`: add `photoURL: string | null` to the row type next to `displayName` (~line 30). Where `resolveName` reads `getPublicProfile` (~line 126), keep the profile's `photoURL` too and set it on the row (~line 144) alongside `displayName`. Render `<UserAvatar name={row.displayName} photoURL={row.photoURL} size="sm" />` as the first child of each incoming-request row (~line 597) and accepted-friend row (~line 647). Outgoing rows stay text.
  - `src/pages/FriendProfile.tsx`: in the header (~line 168) wrap the `<h1>` in `<div className="flex min-w-0 items-center gap-2">` with `<UserAvatar name={profile?.displayName} photoURL={profile?.photoURL} size="md" />` before it.
  - Run the existing Friends/FriendProfile DOM tests (`tests/favoritesListActions.dom.test.tsx` and any test importing these pages) and fix fixtures that lack `photoURL` by adding `photoURL: null`.

- [ ] **Step 8: Full suite + tsc + `npm run build`.** Commit `feat: profile pictures on Account, Friends and friend profiles`.

---

### Task 8: Docs + final verification

**Files:** `docs/contract/data-model.md`

- [ ] **Step 1:** Add a `### waiterCalls/{tableId}` section (fields table and rules exactly as in Task 2, plus "web: `src/services/waiterCallService.ts`; id from `waiterTableKey`, see `contract/vectors/webFeatures.json`"), and a `### Storage: avatars/{uid}/{file}` section (256px webp ≤ 500KB, random file name, URL stored in `profiles/{uid}.photoURL` and Auth `photoURL`, old file deleted after the new URL is saved). Add the rate prompt under the ratings section: "client-only; ids prompted kept in localStorage `turbo-rate-prompted`; choice rule in `pickRatePromptOrder`".
- [ ] **Step 2:** `PATH=/opt/homebrew/opt/openjdk/bin:$PATH npm test` → all pass; `npx tsc --noEmit -p tsconfig.app.json` → only the 4 known errors; `npm run build` → succeeds.
- [ ] **Step 3:** Commit `docs: data model for waiter calls and profile pictures`.

## Rollout (controller, not an implementer)

Vercel deploys the web on merge, so rules go first. With the user's OK, from the
PR branch right before merging:
`npx firebase deploy --only firestore:rules --project turbo-menu-30079` and
`npx firebase deploy --only storage --project turbo-menu-30079`.
Both changes only add access, so the live site is unaffected until the merge.
