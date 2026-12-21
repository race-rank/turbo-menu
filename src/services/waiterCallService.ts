import {
  collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, serverTimestamp, setDoc,
  type FirestoreError, type Unsubscribe,
} from 'firebase/firestore';
import { firestore } from '@/lib/firebase';

export interface WaiterCall { tableId: string; uid: string; createdAt: Date }

const callRef = (tableId: string) => doc(firestore, 'waiterCalls', tableId);

export const callWaiter = (tableId: string, uid: string): Promise<void> =>
  setDoc(callRef(tableId), { tableId, uid, createdAt: serverTimestamp() });

/** One read: does the table have an open call right now? */
export const isTableCallOpen = async (tableId: string): Promise<boolean> =>
  (await getDoc(callRef(tableId))).exists();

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
