import React from 'react';
import type { TobaccoBadge } from '@/services/tobaccoGuide';

/** The tobacco's strength (services/tobaccoGuide), on the Step 1 tiles and the hookah of the day. */
export const StrengthBadge: React.FC<{ badge: TobaccoBadge }> = ({ badge }) => (
  <span
    data-testid="strength-badge"
    className="inline-block rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-semibold text-turbo-text"
  >
    {badge}
  </span>
);
