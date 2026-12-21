import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  type FirestoreError
} from 'firebase/firestore';
import { firestore } from '@/lib/firebase'
import { DatabaseOrder, DatabaseNotification } from '@/types/database';

/**
 * Upper bound on the live admin order listener.
 *
 * The dashboard filters by status client-side, so this window has to hold every
 * order staff might still act on - a few days' worth at this venue's volume.
 * Without a bound the listener streamed the entire collection on every load and
 * grew forever. Older orders remain reachable through Statistics, which queries
 * by date range.
 *
 * Deliberately not applied to getOrdersByStatus: Statistics shares that helper
 * and a hidden limit there would silently under-report revenue.
 */
const ADMIN_ORDER_LIMIT = 200;

const COLLECTIONS = {
  ORDERS: 'orders',
  PRODUCTS: 'products',
  TABLES: 'tables',
  NOTIFICATIONS: 'notifications',
  SESSIONS: 'sessions'
} as const;

/**
 * Drops undefined values, which Firestore rejects. Recurses only into plain
 * objects and arrays: anything else - a serverTimestamp() sentinel, a
 * Timestamp, a Date - is passed through as is. Recursing into those used to
 * copy their fields into a plain map, so every menu document was stored with
 * createdAt: { _methodName: 'serverTimestamp' } instead of a time.
 */
const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

export const cleanObject = (obj: any): any => {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) return obj.map(cleanObject);
  if (isPlainObject(obj)) {
    const cleaned: any = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = cleanObject(value);
      }
    }
    return cleaned;
  }
  return obj;
};

/**
 * Always a valid Date. Anything unreadable - including the flattened
 * { _methodName: 'serverTimestamp' } maps older menu writes left behind -
 * falls back to now, the same as a missing value. An Invalid Date must never
 * escape: Firestore throws "RangeError: Invalid time value" when asked to
 * write one, which is what stopped the menu snapshot from publishing.
 */
export const safeConvertTimestamp = (timestamp: any): Date => {
  const valid = (date: Date) => (Number.isNaN(date.getTime()) ? new Date() : date);
  if (!timestamp) return new Date();
  if (timestamp instanceof Date) return valid(timestamp);
  if (timestamp.toDate && typeof timestamp.toDate === 'function') {
    return valid(timestamp.toDate());
  }
  if (typeof timestamp.seconds === 'number') {
    return valid(new Date(timestamp.seconds * 1000));
  }
  if (typeof timestamp === 'string' || typeof timestamp === 'number') {
    return valid(new Date(timestamp));
  }
  return new Date();
};

export const createOrderRecord = async (orderData: Omit<DatabaseOrder, 'orderId' | 'createdAt' | 'updatedAt' | 'timestamp'>) => {
  try {
    const cleanedOrderData = cleanObject(orderData);

    // One atomic write. The previous addDoc + updateDoc(orderId) sequence needed
    // an update, which security rules allow only for admins.
    const orderRef = doc(collection(firestore, COLLECTIONS.ORDERS));
    await setDoc(orderRef, {
      ...cleanedOrderData,
      orderId: orderRef.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return orderRef.id;
  } catch (error) {
    console.error('Error creating order:', error);
    throw error;
  }
};

export const updateOrderRecord = async (orderId: string, updates: Partial<DatabaseOrder>) => {
  try {
    const orderRef = doc(firestore, COLLECTIONS.ORDERS, orderId);
    await updateDoc(orderRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error updating order:', error);
    throw error;
  }
};

export const getOrderRecord = async (orderId: string): Promise<DatabaseOrder | null> => {
  try {
    const orderRef = doc(firestore, COLLECTIONS.ORDERS, orderId);
    const orderSnap = await getDoc(orderRef);
    
    if (orderSnap.exists()) {
      const data = orderSnap.data();
      return {
        ...data,
        timestamp: safeConvertTimestamp(data.timestamp),
        createdAt: safeConvertTimestamp(data.createdAt),
        updatedAt: safeConvertTimestamp(data.updatedAt)
      } as DatabaseOrder;
    }
    return null;
  } catch (error) {
    console.error('Error getting order:', error);
    throw error;
  }
};

export const getOrdersByStatus = async (status?: string): Promise<DatabaseOrder[]> => {
  try {
    let ordersQuery = query(
      collection(firestore, COLLECTIONS.ORDERS),
      orderBy('createdAt', 'desc')
    );
    
    if (status) {
      ordersQuery = query(
        collection(firestore, COLLECTIONS.ORDERS),
        where('status', '==', status),
        orderBy('createdAt', 'desc')
      );
    }
    
    const querySnapshot = await getDocs(ordersQuery);
    return querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        ...data,
        timestamp: safeConvertTimestamp(data.timestamp),
        createdAt: safeConvertTimestamp(data.createdAt),
        updatedAt: safeConvertTimestamp(data.updatedAt)
      } as DatabaseOrder;
    });
  } catch (error) {
    console.error('Error getting orders by status:', error);
    throw error;
  }
};

export const subscribeToOrders = (
  callback: (orders: DatabaseOrder[]) => void,
  status?: string,
  // Without this onSnapshot swallows the failure and the dashboard sits on its
  // loading spinner forever - the exact symptom when an admin's token lacks the
  // claim the security rules require.
  onError?: (error: FirestoreError) => void,
) => {
  let ordersQuery = query(
    collection(firestore, COLLECTIONS.ORDERS),
    orderBy('createdAt', 'desc'),
    limit(ADMIN_ORDER_LIMIT)
  );

  if (status) {
    ordersQuery = query(
      collection(firestore, COLLECTIONS.ORDERS),
      where('status', '==', status),
      orderBy('createdAt', 'desc'),
      limit(ADMIN_ORDER_LIMIT)
    );
  }
  
  return onSnapshot(
    ordersQuery,
    (querySnapshot) => {
      const orders = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          ...data,
          timestamp: safeConvertTimestamp(data.timestamp),
          createdAt: safeConvertTimestamp(data.createdAt),
          updatedAt: safeConvertTimestamp(data.updatedAt)
        } as DatabaseOrder;
      });
      callback(orders);
    },
    (error) => {
      console.error('Orders subscription failed:', error);
      onError?.(error);
    },
  );
};

export const updateTableStatus = async (tableId: string, isOccupied: boolean) => {
  try {
    const tableRef = doc(firestore, COLLECTIONS.TABLES, tableId);
    await updateDoc(tableRef, {
      isOccupied,
      lastUpdated: serverTimestamp()
    });
  } catch (error) {
    console.error('Error updating table status:', error);
    throw error;
  }
};

export const createNotificationRecord = async (notification: Omit<DatabaseNotification, 'id' | 'createdAt'>) => {
  try {
    await addDoc(collection(firestore, COLLECTIONS.NOTIFICATIONS), {
      ...notification,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
};

export const getUnreadNotifications = async (): Promise<DatabaseNotification[]> => {
  try {
    let notificationsQuery;
    
    try {
      notificationsQuery = query(
        collection(firestore, COLLECTIONS.NOTIFICATIONS),
        where('isRead', '==', false),
        orderBy('createdAt', 'desc')
      );
      
      const querySnapshot = await getDocs(notificationsQuery);
      return querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: safeConvertTimestamp(data.createdAt)
        } as DatabaseNotification;
      });
    } catch (indexError) {
      console.warn('Composite index not available, using simple query');
      
      // Fallback to simple query without orderBy
      notificationsQuery = query(
        collection(firestore, COLLECTIONS.NOTIFICATIONS),
        where('isRead', '==', false)
      );
      
      const querySnapshot = await getDocs(notificationsQuery);
      const notifications = querySnapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: safeConvertTimestamp(data.createdAt)
        } as DatabaseNotification;
      });
      
      // Sort manually by createdAt descending
      return notifications.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }
  } catch (error) {
    console.error('Error getting notifications:', error);
    throw error;
  }
};

export const generateOrderId = (): string => {
  return `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`.toUpperCase();
};

export const convertTimestampToDate = (timestamp: Timestamp | Date): Date => {
  if (timestamp instanceof Date) return timestamp;
  return timestamp.toDate();
};

export const getOrdersByDateRange = async (start: Date, end: Date): Promise<DatabaseOrder[]> => {
  try {
    const ordersQuery = query(
      collection(firestore, 'orders'),
      where('createdAt', '>=', start),
      where('createdAt', '<=', end),
      orderBy('createdAt', 'asc')
    );
    const querySnapshot = await getDocs(ordersQuery);
    return querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        ...data,
        timestamp: safeConvertTimestamp(data.timestamp),
        createdAt: safeConvertTimestamp(data.createdAt),
        updatedAt: safeConvertTimestamp(data.updatedAt)
      } as DatabaseOrder;
    });
  } catch (error) {
    console.error('Error getting orders by date range:', error);
    throw error;
  }
};

/**
 * Watch a single order. Guests must use this rather than subscribeToOrders,
 * which reads the whole collection and is rejected by security rules.
 */
export const subscribeToOrder = (
  orderId: string,
  callback: (order: DatabaseOrder | null) => void,
  // Without an error callback onSnapshot swallows the failure: a uid change
  // makes a persisted order unreadable, and it stays pinned as "in progress"
  // forever. The caller decides what to do - normally stop tracking it.
  onError?: (error: FirestoreError) => void,
) => {
  return onSnapshot(
    doc(firestore, COLLECTIONS.ORDERS, orderId),
    (snapshot) => {
      if (!snapshot.exists()) {
        callback(null);
        return;
      }
      const data = snapshot.data();
      callback({
        ...data,
        timestamp: safeConvertTimestamp(data.timestamp),
        createdAt: safeConvertTimestamp(data.createdAt),
        updatedAt: safeConvertTimestamp(data.updatedAt),
      } as DatabaseOrder);
    },
    (error) => {
      console.error(`Order subscription failed for ${orderId}:`, error);
      onError?.(error);
    },
  );
};
