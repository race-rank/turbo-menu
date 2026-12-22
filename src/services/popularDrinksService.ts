/**
 * menu/popularDrinks: written by the admin orders page at most once a day,
 * read once by the drinks page. Takes the Firestore instance so the emulator
 * test can drive it; the app passes its own. menu/* is public-read and
 * admin-write already, so this needs no rules change.
 */
import { Timestamp, collection, doc, getDoc, getDocs, query, setDoc, where, type Firestore } from 'firebase/firestore';
import {
  POPULAR_WINDOW_MS, isPopularStale, parsePopularDoc, rankPopularDrinks, type PopularOrder,
} from './popularDrinks';

const popularRef = (db: Firestore) => doc(db, 'menu', 'popularDrinks');

export const readPopularDrinks = async (db: Firestore) => {
  const snap = await getDoc(popularRef(db));
  return parsePopularDoc(snap.exists() ? snap.data() : undefined);
};

const createdAtMs = (v: unknown): number | null =>
  v instanceof Timestamp ? v.toMillis() : v instanceof Date ? v.getTime() : null;

/** Recounts and writes when the stored ranking is missing or over 24 h old. Admin only. True when it wrote. */
export const refreshPopularDrinksIfStale = async (db: Firestore, nowMs = Date.now()): Promise<boolean> => {
  const { updatedAtMs } = await readPopularDrinks(db);
  if (!isPopularStale(updatedAtMs, nowMs)) return false;

  const snap = await getDocs(query(
    collection(db, 'orders'),
    where('createdAt', '>=', Timestamp.fromMillis(nowMs - POPULAR_WINDOW_MS)),
  ));
  const orders: PopularOrder[] = snap.docs.map((d) => {
    const data = d.data();
    return { createdAtMs: createdAtMs(data.createdAt), items: Array.isArray(data.items) ? data.items : [] };
  });
  await setDoc(popularRef(db), {
    productIds: rankPopularDrinks(orders, nowMs),
    updatedAt: Timestamp.fromMillis(nowMs),
  });
  return true;
};
