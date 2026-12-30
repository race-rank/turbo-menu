import React, { useEffect, useState } from 'react';
import { newYearBanner } from '@/services/newYearCountdown';

/**
 * The gold line above "Welcome to Turbo": "3 h 12 min to 2027" on New Year's
 * Eve, "Happy 2027!" from midnight. Ticks every second so the last minute
 * counts down live. Not a live region: a screen reader hears it once, not
 * every second.
 */
export const NewYearCountdown: React.FC<{ now?: () => number }> = ({ now = Date.now }) => {
  const [banner, setBanner] = useState(() => newYearBanner(now()));
  useEffect(() => {
    const id = window.setInterval(() => setBanner(newYearBanner(now())), 1000);
    return () => window.clearInterval(id);
  }, [now]);
  return (
    <p
      className="mb-2 text-sm font-semibold uppercase tracking-[0.25em] text-[hsl(var(--nye-gold))] drop-shadow-md tabular-nums"
      data-testid="nye-countdown"
      data-kind={banner.kind}
    >
      {banner.text}
    </p>
  );
};
