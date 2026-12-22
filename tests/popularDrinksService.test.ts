/**
 * refreshPopularDrinksIfStale against the Firestore emulator, with the real
 * rules: the admin's client reads the orders and writes menu/popularDrinks.
 */
import { readFileSync } from 'fs';
import { initializeTestEnvironment, assertFails, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { Timestamp, doc, getDoc, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { readPopularDrinks, refreshPopularDrinksIfStale } from '../src/services/popularDrinksService';

let testEnv: RulesTestEnvironment;
const NOW = Date.UTC(2026, 11, 22, 20);
const DAY = 24 * 3600 * 1000;

const admin = () => testEnv.authenticatedContext('admin-uid', { admin: true }).firestore();
const customer = () => testEnv.authenticatedContext('alice-uid').firestore();
const anyone = () => testEnv.unauthenticatedContext().firestore();

const seedOrder = (id: string, daysAgo: number, items: unknown[]) =>
  testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'orders', id), {
      orderId: id, items, total: 1, status: 'completed', customerInfo: { uid: 'alice-uid' },
      createdAt: Timestamp.fromMillis(NOW - daysAgo * DAY),
    });
  });

beforeAll(async () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
  if (!rules.trim()) throw new Error('firestore.rules is empty');
  testEnv = await initializeTestEnvironment({ projectId: 'demo-turbo-menu-popular', firestore: { rules } });
});

afterAll(async () => { await testEnv?.cleanup(); });

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedOrder('o1', 1, [
    { id: 'drink:11', type: 'drink', productId: 11, name: 'Cola', price: 12, quantity: 2 },
    { id: 'mix', type: 'hookah', name: 'Mix', price: 80, quantity: 5 },
  ]);
  await seedOrder('o2', 3, [{ id: 'drink:11', type: 'drink', productId: 11, name: 'Cola', price: 12, quantity: 1 }]);
  await seedOrder('o3', 5, [{ id: 'drink:22', type: 'drink', productId: 22, name: 'Fanta', price: 12, quantity: 4 }]);
  await seedOrder('old', 40, [{ id: 'drink:33', type: 'drink', productId: 33, name: 'Old', price: 12, quantity: 9 }]);
});

it('writes the ranking when there is no document yet', async () => {
  expect(await refreshPopularDrinksIfStale(admin(), NOW)).toBe(true);
  const snap = await getDoc(doc(admin(), 'menu/popularDrinks'));
  expect(snap.data()).toEqual({ productIds: [22, 11], updatedAt: Timestamp.fromMillis(NOW) });
});

it('does nothing when the document is under 24 h old', async () => {
  await refreshPopularDrinksIfStale(admin(), NOW - 2 * 3600 * 1000);
  await seedOrder('o4', 0.01, [{ id: 'drink:44', type: 'drink', productId: 44, name: 'New', price: 12, quantity: 9 }]);
  expect(await refreshPopularDrinksIfStale(admin(), NOW)).toBe(false);
  expect((await readPopularDrinks(anyone())).productIds).toEqual([22, 11]);
});

it('recounts once the document is over 24 h old', async () => {
  await refreshPopularDrinksIfStale(admin(), NOW - DAY - 1000);
  await seedOrder('o4', 0.01, [{ id: 'drink:44', type: 'drink', productId: 44, name: 'New', price: 12, quantity: 9 }]);
  expect(await refreshPopularDrinksIfStale(admin(), NOW)).toBe(true);
  expect((await readPopularDrinks(anyone())).productIds).toEqual([44, 22, 11]);
});

it('anyone can read it, signed in or not; a missing document reads as empty', async () => {
  expect(await readPopularDrinks(anyone())).toEqual({ productIds: [], updatedAtMs: null });
  await refreshPopularDrinksIfStale(admin(), NOW);
  expect((await readPopularDrinks(customer())).productIds).toEqual([22, 11]);
});

it('a customer cannot refresh it (orders are not theirs to read)', async () => {
  await assertFails(refreshPopularDrinksIfStale(customer(), NOW));
});
