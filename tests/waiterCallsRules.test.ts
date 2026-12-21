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
