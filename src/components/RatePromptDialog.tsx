import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { StarRating } from '@/components/StarRating';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { getRecentOrdersForUser, type OrderDetails } from '@/services/orderService';
import { rateOrder } from '@/services/ratingsService';
import { comboLabelEn } from '@/services/flavorNames';
import { ratedItemOf } from '@/services/drinkCart';
import { pickRatePromptOrder, readPrompted, rememberPrompted, writePrompted } from '@/services/ratePrompt';

// Same rule as MyOrders: one rating per order, filed under the first hookah
// (drinks are never rated).
const labelFor = (order: OrderDetails) => {
  const item = ratedItemOf(order.items);
  return item?.comboLabel ?? item?.name ?? 'last session';
};

/**
 * On load, asks once about the newest completed, unrated order from the last
 * few days. The order id is remembered the moment the dialog opens, so a
 * dismissal counts as an answer.
 */
export const RatePromptDialog: React.FC = () => {
  const { user, loading } = useAuth();
  const uid = user?.uid;
  const [order, setOrder] = useState<OrderDetails | null>(null);
  // At most one prompt per page load, even if the user signs in afterwards.
  const shown = useRef(false);

  // Keyed on uid, not user: the auth object can be a new reference each render.
  useEffect(() => {
    if (loading || !uid || shown.current) return;
    let cancelled = false;
    getRecentOrdersForUser(uid).then((orders) => {
      if (cancelled || shown.current) return;
      // Only orders that can be rated (filed under the first hookah's combo),
      // so an unrateable newest order (old, or drinks only) does not hide an
      // older rateable one.
      const rateable = orders.filter((o) => ratedItemOf(o.items));
      const prompted = readPrompted();
      const id = pickRatePromptOrder(
        rateable.map((o) => ({
          orderId: o.orderId,
          status: o.status,
          rating: o.rating,
          createdAtMs: o.createdAt instanceof Date ? o.createdAt.getTime() : undefined,
        })),
        prompted,
        Date.now(),
      );
      const picked = rateable.find((o) => o.orderId === id);
      if (!picked) return;
      shown.current = true;
      writePrompted(rememberPrompted(prompted, picked.orderId));
      setOrder(picked);
    }).catch((error) => console.warn('Rate prompt skipped:', error));
    return () => { cancelled = true; };
  }, [uid, loading]);

  if (!order || !uid) return null;
  const label = labelFor(order);

  const handleRate = async (score: number) => {
    const comboId = ratedItemOf(order.items)?.comboId;
    if (!comboId) return;
    setOrder(null);
    try {
      await rateOrder(uid, order.orderId, comboId, label, score);
      toast({ title: 'Thanks for rating' });
    } catch (error) {
      console.error('Rating failed:', error);
      toast({ title: 'Could not save your rating', variant: 'destructive' });
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) setOrder(null); }}>
      <DialogContent className="bg-turbo-card" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{`How was your ${comboLabelEn(label)}?`}</DialogTitle></DialogHeader>
        <div className="flex flex-col items-center gap-4 py-2">
          <StarRating value={0} onChange={(score) => { void handleRate(score); }} />
          <Button variant="ghost" onClick={() => setOrder(null)}>Not now</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
