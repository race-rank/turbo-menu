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
  // null until the first snapshot: calls already open when the page loads
  // are shown but never ring.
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
        <Card key={call.tableId} className="border-amber-400 bg-turbo-card text-turbo-text">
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
