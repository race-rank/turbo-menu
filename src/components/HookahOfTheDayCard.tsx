import React from 'react';
import { Star } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { ResolvedHookahOfTheDay } from '@/services/hookahOfTheDay';
import type { TobaccoBadge } from '@/services/tobaccoGuide';
import { StrengthBadge } from '@/components/hookah/StrengthBadge';

interface Props {
  resolved: ResolvedHookahOfTheDay;
  /** Adds the day's hookah to the cart, as ordering a recommended mix does. */
  onOrder: () => void;
  /** The tobacco's strength, as on the Step 1 tile; none when the type is unknown. */
  badge?: TobaccoBadge;
}

/**
 * Laid out for a 360 px phone at 125% text: the heading runs the full width on
 * one line, the name gets its own line (wrapping, never clipped), and the price
 * shares the bottom row with Order without ever splitting "85 / Lei".
 */
export const HookahOfTheDayCard: React.FC<Props> = ({ resolved, onOrder, badge }) => {
  const { hookah, promoText } = resolved;

  return (
    <Card data-testid="hookah-of-the-day" className="bg-turbo-card border-2 border-amber-400 overflow-hidden">
      <CardContent className="p-4 space-y-3">
        <p className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-amber-400">
          <Star className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
          <span className="whitespace-nowrap">Hookah of the day</span>
        </p>
        <div className="flex items-start gap-3">
          <img
            src={hookah.image}
            alt=""
            className="h-20 w-20 rounded object-cover flex-shrink-0"
            loading="lazy"
            decoding="async"
          />
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold leading-tight break-words">{hookah.name}</h3>
            {badge && <span className="mt-1 block"><StrengthBadge badge={badge} /></span>}
            {promoText && (
              <p className="mt-1 text-sm text-turbo-muted line-clamp-3">{promoText}</p>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-lg font-bold text-amber-400 whitespace-nowrap">{`${hookah.price} Lei`}</span>
          <Button
            className="h-11 px-6 flex-shrink-0 bg-amber-700 hover:bg-amber-800 text-white focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            onClick={onOrder}
          >
            Order
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
