import React, { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useTable } from '@/contexts/TableContext';
import { toast } from '@/hooks/use-toast';
import { waiterTableKey } from '@/services/waiterCalls';
import { TURBO_TABLE_STORAGE_KEY } from '@/services/tableValidation';
import { callWaiter, isTableCallOpen, watchTableCall } from '@/services/waiterCallService';

/**
 * Two phones at one table can tap at once: the second create is refused by
 * the rules because the call already exists. That is success, not an error.
 */
const alreadyCalled = async (error: unknown, tableId: string) => {
  if ((error as { code?: unknown } | null)?.code !== 'permission-denied') return false;
  try { return await isTableCallOpen(tableId); } catch { return false; }
};

const readTable = () => {
  try { return waiterTableKey(localStorage.getItem(TURBO_TABLE_STORAGE_KEY)); } catch { return null; }
};

export const CallWaiterButton: React.FC = () => {
  const { user } = useAuth();
  // The table context follows ?table= / storage; Index's scan effect writes
  // storage after mount, so fall back to reading it on every render.
  const { table } = useTable();
  const tableId = waiterTableKey(table) ?? readTable();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);

  const uid = user?.uid;

  useEffect(() => {
    if (!tableId || !uid) return;
    setOpen(false);
    return watchTableCall(tableId, setOpen, (error) => console.error('Waiter call watch failed:', error));
  }, [tableId, uid]);

  if (!tableId || !user) return null;

  const handleClick = async () => {
    setSending(true);
    try {
      await callWaiter(tableId, user.uid);
      setOpen(true);
    } catch (error) {
      if (await alreadyCalled(error, tableId)) { setOpen(true); return; }
      console.error('Call waiter failed:', error);
      toast({ title: 'Could not call the waiter. Please try again.', variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-4 flex justify-center">
      <Button onClick={handleClick} disabled={open || sending} variant={open ? 'secondary' : 'default'}>
        <BellRing className="mr-2 h-4 w-4" />
        {open ? 'Waiter is on the way' : 'Call waiter'}
      </Button>
    </div>
  );
};
