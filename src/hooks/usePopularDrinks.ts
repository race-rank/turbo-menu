import { useEffect, useState } from 'react';
import { firestore } from '@/lib/firebase';
import { readPopularDrinks } from '@/services/popularDrinksService';

/** The stored popular drink ids, read once; [] until then and on any error (the page works without them). */
export const usePopularDrinks = (): number[] => {
  const [ids, setIds] = useState<number[]>([]);
  useEffect(() => {
    let cancelled = false;
    readPopularDrinks(firestore)
      .then(({ productIds }) => { if (!cancelled) setIds(productIds); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  return ids;
};
