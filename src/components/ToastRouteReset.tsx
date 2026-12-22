import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { dismissToastsOlderThan } from '@/hooks/use-toast';

/** Toasts belong to the screen that raised them: a route change dismisses them. */
export const ToastRouteReset = () => {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    dismissToastsOlderThan(300);
  }, [pathname]);
  return null;
};
