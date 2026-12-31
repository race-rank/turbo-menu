import { readFileSync } from 'fs';
import {
  initializeTestEnvironment, assertSucceeds, assertFails, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-turbo-menu-theme',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const theme = { christmas: true, updatedAt: serverTimestamp() };

describe('menu/theme', () => {
  test('anyone, signed in or not, can read it', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'menu/theme'), { christmas: true }));
    await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), 'menu/theme')));
    await assertSucceeds(getDoc(doc(env.authenticatedContext('alice').firestore(), 'menu/theme')));
  });

  test('only an admin can switch it', async () => {
    await assertSucceeds(setDoc(doc(env.authenticatedContext('staff', { admin: true }).firestore(), 'menu/theme'), theme));
    await assertFails(setDoc(doc(env.authenticatedContext('alice').firestore(), 'menu/theme'), theme));
    await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), 'menu/theme'), theme));
  });

  test('the New Year\'s Eve document is admin-only too', async () => {
    const newYear = { theme: 'newyear', christmas: false, updatedAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(env.authenticatedContext('staff', { admin: true }).firestore(), 'menu/theme'), newYear));
    await assertFails(setDoc(doc(env.authenticatedContext('alice').firestore(), 'menu/theme'), newYear));
  });
});
