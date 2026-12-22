import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTable } from '@/contexts/TableContext';
import { toast } from '@/hooks/use-toast';
import { TURBO_TABLE_STORAGE_KEY } from '@/services/tableValidation';
import { isCallExpired, shishaTableLabel, waiterTableKey } from '@/services/waiterCalls';
import {
  callWaiter, dismissCall, getTableCall, watchTableCall, type TableCall,
} from '@/services/waiterCallService';

export type ShishaMasterCallState = 'idle' | 'calling' | 'called';

export interface ShishaMasterCallValue {
  /** True while the shisha menu is on screen: only then is the call offered. */
  active: boolean;
  state: ShishaMasterCallState;
  /** When the open call was made; null unless called. */
  calledAt: Date | null;
  /** The clock "Called N min ago" is measured against; moves every 30 s. */
  now: number;
  /** "table 5" or "the bar"; null with no table remembered. */
  tableLabel: string | null;
  /** Only the customer who called can cancel (the rules refuse anyone else). */
  canCancel: boolean;
  cancelling: boolean;
  call: () => Promise<void>;
  cancel: () => Promise<void>;
  /** Marks the shisha menu as mounted; returns the unmount. */
  register: () => () => void;
}

export const CALL_ERROR = 'Could not call the shisha master. Please try again.';
export const NO_TABLE = 'Scan the QR code on your table to call the shisha master.';
export const CANCEL_ERROR = 'Could not cancel the call. Please try again.';
export const comingTo = (label: string) => `The shisha master is coming to ${label}`;

const inert: ShishaMasterCallValue = {
  active: false, state: 'idle', calledAt: null, now: 0, tableLabel: null, canCancel: false, cancelling: false,
  call: async () => {}, cancel: async () => {}, register: () => () => {},
};

const ShishaMasterCallContext = createContext<ShishaMasterCallValue>(inert);

const readTable = () => {
  try { return waiterTableKey(localStorage.getItem(TURBO_TABLE_STORAGE_KEY)); } catch { return null; }
};

const isPermissionDenied = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === 'permission-denied';

/**
 * The one source of truth for "Call the shisha master": the help card, the
 * bottom-bar button and the order card line all read this, so they always agree.
 * The Firestore watch runs only while the shisha menu is mounted.
 */
export const ShishaMasterCallProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const uid = user?.uid;
  // The table context follows ?table= / storage; Index's scan effect writes
  // storage after mount, so fall back to reading it on every render.
  const { table } = useTable();
  const tableId = waiterTableKey(table) ?? readTable();

  const [menus, setMenus] = useState(0);
  const active = menus > 0;
  const [tableCall, setTableCall] = useState<TableCall | null>(null);
  const [sending, setSending] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const sendingRef = useRef(false);
  // Re-renders every 30 s while a call exists: "Called N min ago" counts up and
  // a call past 20 minutes turns back into the button.
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setTableCall(null);
    if (!active || !tableId || !uid) return;
    return watchTableCall(tableId, setTableCall, (error) => console.error('Shisha master call watch failed:', error));
  }, [active, tableId, uid]);

  useEffect(() => {
    if (!tableCall) return;
    const timer = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(timer);
  }, [tableCall]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- tick is the clock
  const now = useMemo(() => Date.now(), [tick, tableCall, sending]);
  const open = !!tableCall && !isCallExpired(tableCall.createdAt, now);
  const state: ShishaMasterCallState = sending ? 'calling' : open ? 'called' : 'idle';
  const tableLabel = tableId ? shishaTableLabel(tableId) : null;

  const register = useCallback(() => {
    setMenus((n) => n + 1);
    return () => setMenus((n) => n - 1);
  }, []);

  const call = useCallback(async () => {
    if (!tableId) { toast({ title: NO_TABLE }); return; }
    if (!uid) { toast({ title: CALL_ERROR, variant: 'destructive' }); return; }
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      // A finished call still holds the table's one document: clear it first.
      // If someone else already did, the delete is refused; carry on.
      if (tableCall && isCallExpired(tableCall.createdAt, Date.now())) {
        await dismissCall(tableId).catch(() => undefined);
      }
      await callWaiter(tableId, uid);
      setTableCall((current) => (current && !isCallExpired(current.createdAt, Date.now())
        ? current
        : { uid, createdAt: new Date() }));
    } catch (error) {
      // Two phones at one table can tap at once: the second create is refused
      // because the call already exists. That is success, not an error.
      let existing: TableCall | null = null;
      if (isPermissionDenied(error)) {
        try { existing = await getTableCall(tableId); } catch { existing = null; }
      }
      if (existing && !isCallExpired(existing.createdAt, Date.now())) {
        setTableCall(existing);
      } else {
        console.error('Call the shisha master failed:', error);
        toast({ title: CALL_ERROR, variant: 'destructive' });
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }, [tableId, uid, tableCall]);

  const cancel = useCallback(async () => {
    if (!tableId) return;
    setCancelling(true);
    try {
      await dismissCall(tableId);
      setTableCall(null);
    } catch (error) {
      console.error('Cancel the shisha master call failed:', error);
      toast({ title: CANCEL_ERROR, variant: 'destructive' });
    } finally {
      setCancelling(false);
    }
  }, [tableId]);

  const value = useMemo<ShishaMasterCallValue>(() => ({
    active,
    state,
    calledAt: open && tableCall ? tableCall.createdAt : null,
    now,
    tableLabel,
    canCancel: open && !!tableCall && tableCall.uid === uid,
    cancelling,
    call,
    cancel,
    register,
  }), [active, state, now, open, tableCall, tableLabel, uid, cancelling, call, cancel, register]);

  return (
    <ShishaMasterCallContext.Provider value={value}>
      {children}
      {/* One polite announcement for all three placements. */}
      <div role="status" aria-live="polite" className="sr-only">
        {active && state === 'called' && tableLabel ? comingTo(tableLabel) : ''}
      </div>
    </ShishaMasterCallContext.Provider>
  );
};

export const useShishaMasterCall = () => useContext(ShishaMasterCallContext);

/** The shisha menu calls this while mounted; save mode passes false. */
export const useShishaMenuPresence = (enabled = true) => {
  const { register } = useShishaMasterCall();
  useEffect(() => (enabled ? register() : undefined), [register, enabled]);
};
