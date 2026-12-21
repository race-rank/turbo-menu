import React, { useState } from 'react';
import { SantaSleighArt } from '@/components/christmas/SantaSleighArt';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { SANTA_FLOWN_KEY } from '@/services/seasonalTheme';

const alreadyFlown = (): boolean => {
  try {
    return window.sessionStorage.getItem(SANTA_FLOWN_KEY) === '1';
  } catch {
    return false;
  }
};

const rememberFlown = () => {
  try {
    window.sessionStorage.setItem(SANTA_FLOWN_KEY, '1');
  } catch {
    // Decoration only.
  }
};

/**
 * Lives inside the welcome banner (which clips it), in the empty band above
 * the text. Flies across once per
 * visit, then parks small in the top-right corner. With "reduce motion" on it
 * is parked from the start.
 */
export const SantaFlyover: React.FC = () => {
  const reducedMotion = usePrefersReducedMotion();
  const [flying, setFlying] = useState(() => !alreadyFlown());

  if (flying && !reducedMotion) {
    return (
      <div className="pointer-events-none absolute inset-x-0 top-1 z-20 h-14" data-testid="santa-flying">
        <SantaSleighArt
          className="xmas-sleigh-fly absolute left-0 top-0 h-14 w-auto drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]"
          onAnimationEnd={() => { rememberFlown(); setFlying(false); }}
        />
      </div>
    );
  }

  return (
    <SantaSleighArt
      className="pointer-events-none absolute right-2 top-2 z-20 h-10 w-auto opacity-90"
      data-testid="santa-parked"
    />
  );
};
