import { useEffect, useState, type RefObject } from 'react';

/** The sticky header's height, published by StickyHeader as --sticky-header-h. */
export const stickyHeaderHeight = (): number => {
  if (typeof window === 'undefined') return 0;
  const value = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-header-h'));
  return Number.isFinite(value) ? value : 105;
};

/**
 * Whether `ref` is on screen below the sticky header plus `extraTop` px (the
 * picker bar's space). Starts true, so anything that waits for it to leave
 * stays hidden until the observer says so. Counting the bar's space matters:
 * a jump to the first section leaves the tiles' last row in exactly that band,
 * and the bar must still appear there.
 */
export const useOnScreen = (ref: RefObject<Element>, enabled: boolean, extraTop = 0): boolean => {
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof IntersectionObserver === 'undefined') {
      setOnScreen(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry) setOnScreen(entry.isIntersecting); },
      { rootMargin: `-${Math.round(stickyHeaderHeight() + extraTop)}px 0px 0px 0px` },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, enabled, extraTop]);
  return onScreen;
};

/**
 * Scroll-spy: the id of the topmost section that crosses a band just below
 * the sticky header + picker bar (`topOffset` px) and above the middle of the
 * screen. Keeps the last answer while no section is in the band. `ids` is in
 * page order; `null` until the first one is seen (callers fall back to ids[0]).
 */
export const useCategoryScrollSpy = (ids: string[], topOffset: number, enabled: boolean): string | null => {
  const [current, setCurrent] = useState<string | null>(null);
  const key = ids.join('|');
  useEffect(() => {
    if (!enabled || ids.length === 0 || typeof IntersectionObserver === 'undefined') return;
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        }
        const top = ids.find((id) => visible.has(id));
        if (top) setCurrent(top);
      },
      { rootMargin: `-${Math.round(topOffset)}px 0px -55% 0px` },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
    // `key` stands for `ids`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, topOffset, enabled]);
  return current;
};
