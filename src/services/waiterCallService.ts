import {
  collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, serverTimestamp, setDoc,
  type DocumentSnapshot, type FirestoreError, type Unsubscribe,
} from 'firebase/firestore';
import { firestore } from '@/lib/firebase';

export interface WaiterCall { tableId: string; uid: string; createdAt: Date }

const callRef = (tableId: string) => doc(firestore, 'waiterCalls', tableId);

export const callWaiter = (tableId: string, uid: string): Promise<void> =>
  setDoc(callRef(tableId), { tableId, uid, createdAt: serverTimestamp() });

/** A table's open call: who made it and when. */
export interface TableCall { uid: string; createdAt: Date }

const toTableCall = (snap: DocumentSnapshot): TableCall | null => {
  if (!snap.exists()) return null;
  // A pending serverTimestamp reads as the local estimate, so "Called just
  // now" shows straight after the tap instead of waiting for the server.
  const data = snap.data({ serverTimestamps: 'estimate' });
  return { uid: data.uid, createdAt: data.createdAt?.toDate?.() ?? new Date() };
};

/** One read of the table's call, or null when there is none. */
export const getTableCall = async (tableId: string): Promise<TableCall | null> =>
  toTableCall(await getDoc(callRef(tableId)));

/** Fires with the table's call, or null when there is none. */
export const watchTableCall = (
  tableId: string, onChange: (call: TableCall | null) => void, onError: (e: FirestoreError) => void,
): Unsubscribe => onSnapshot(callRef(tableId), (snap) => onChange(toTableCall(snap)), onError);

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
