import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchDrinksMenu, readDrinksCache, writeDrinksCache, type DrinksMenu } from '@/services/drinksService';

export type DrinksMenuStatus = 'loading' | 'ready' | 'error';

/**
 * The drinks menu: the cache at once (however old), refreshed in the
 * background on mount. A failed refresh keeps the cached menu; with no cache
 * it is an error until `retry` succeeds.
 */
export const useDrinksMenu = () => {
  const [menu, setMenu] = useState<DrinksMenu | null>(() => readDrinksCache());
  const [status, setStatus] = useState<DrinksMenuStatus>(() => (menu ? 'ready' : 'loading'));
  const [refreshing, setRefreshing] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const hasMenu = useRef(menu !== null);

  useEffect(() => {
    let cancelled = false;
    setRefreshing(true);
    if (!hasMenu.current) setStatus('loading');
    fetchDrinksMenu()
      .then((fresh) => {
        if (cancelled) return;
        writeDrinksCache(fresh);
        hasMenu.current = true;
        setMenu(fresh);
        setStatus('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setStatus(hasMenu.current ? 'ready' : 'error');
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => { cancelled = true; };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { menu, status, refreshing, retry };
};
