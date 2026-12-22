import React, { useEffect, useRef, useState } from 'react';
import { BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { FirestoreError } from 'firebase/firestore';
import { dismissCall, watchAllCalls, type WaiterCall } from '@/services/waiterCallService';

export const tableLabel = (tableId: string) =>
  tableId === 'bar' ? 'The bar' : `Table ${tableId.replace('table-', '')}`;

const minutesAgo = (date: Date) => {
  const minutes = Math.max(0, Math.round((Date.now() - date.getTime()) / 60000));
  return minutes === 0 ? 'just now' : `${minutes} min ago`;
};

interface WaiterCallsPanelProps {
  onNewCall: () => void;
  /** The listener is dead after this fires; the session banner offers a retry. */
  onError: (error: FirestoreError) => void;
  /** A new value resubscribes, like the orders listener on the admin page. */
  retryToken: number;
  /**
   * Call keys already announced in this tab. Owned by the caller at module
   * scope, like the order ids, so it survives a resubscribe and a remount:
   * calls made while the feed was down ring once when it recovers. null until
   * the first snapshot, so calls already open when the page loads stay quiet.
   */
  seen: { current: Set<string> | null };
}

export const WaiterCallsPanel: React.FC<WaiterCallsPanelProps> = ({ onNewCall, onError, retryToken, seen }) => {
  const [calls, setCalls] = useState<WaiterCall[]>([]);
  const onNewCallRef = useRef(onNewCall);
  onNewCallRef.current = onNewCall;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => watchAllCalls((next) => {
    const keys = new Set(next.map((c) => `${c.tableId}@${c.createdAt.getTime()}`));
    const known = seen.current;
    // One ring per snapshot however many are fresh.
    if (known && [...keys].some((key) => !known.has(key))) onNewCallRef.current();
    seen.current = keys;
    setCalls(next);
  }, (error) => {
    console.error('Shisha master calls subscription failed:', error);
    onErrorRef.current(error);
  }), [retryToken, seen]);

  if (calls.length === 0) return null;

  return (
    <section aria-labelledby="shisha-master-calls" className="space-y-2 p-4">
      <h2 id="shisha-master-calls" className="text-sm font-semibold uppercase tracking-wide text-amber-400">
        Shisha master calls
      </h2>
      {calls.map((call) => (
        <Card key={call.tableId} className="border-amber-400 bg-turbo-card text-turbo-text">
          <CardContent className="flex items-center gap-3 p-4">
            <BellRing className="h-5 w-5 shrink-0 text-amber-400" />
            <div className="flex-1">
              <p className="font-bold">{`${tableLabel(call.tableId)} is calling`}</p>
              <p className="text-xs text-turbo-muted">{minutesAgo(call.createdAt)}</p>
            </div>
            <Button size="sm" onClick={() => dismissCall(call.tableId).catch((error) =>
              console.error('Dismiss shisha master call failed:', error))}>
              Done
            </Button>
          </CardContent>
        </Card>
      ))}
    </section>
  );
};
