import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

const matches = (): boolean => {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.(QUERY).matches;
  } catch {
    return false;
  }
};

/** Follows the phone's "reduce motion" setting, live. */
export const usePrefersReducedMotion = (): boolean => {
  const [reduced, setReduced] = useState(matches);
  useEffect(() => {
    const list = window.matchMedia?.(QUERY);
    if (!list) return;
    const onChange = () => setReduced(list.matches);
    list.addEventListener?.('change', onChange);
    return () => list.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
};
