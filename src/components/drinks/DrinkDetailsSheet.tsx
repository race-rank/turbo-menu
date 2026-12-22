import React from 'react';
import { ChevronDown, X } from 'lucide-react';
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer';
import type { Drink } from '@/services/drinksFeed';
import { formatLei } from '@/services/drinkCart';
import { splitDrinkSize } from '@/services/drinkName';
import { formatNutrition } from '@/services/nutrition';
import { DrinkPicture } from './DrinkPicture';
import { DrinkQuantityControl } from './DrinkQuantityControl';
import { DrinkTags } from './DrinkTags';
import { drinkTags } from '@/services/drinkTags';

interface DrinkDetailsSheetProps {
  drink: Drink | null;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
  /** Swipe down, overlay tap, Escape or Close. */
  onClose: () => void;
  /** Adds the Popular tag. */
  popular?: boolean;
}

/**
 * The drink's details as a bottom sheet, capped at 90vh and scrolling inside.
 * The page owns the open state and its history entry (see Drinks.tsx).
 */
export const DrinkDetailsSheet: React.FC<DrinkDetailsSheetProps> = ({ drink, quantity, onAdd, onRemove, onClose, popular = false }) => {
  const parts = drink ? splitDrinkSize(drink.name) : null;
  const nutrition = drink ? formatNutrition(drink.nutrition) : [];
  return (
    <Drawer
      open={drink !== null}
      onOpenChange={(open) => { if (!open) onClose(); }}
      shouldScaleBackground={false}
      // vaul's Safari body pinning restores the scroll position on close; the
      // page keeps its place on its own, and pinning fights the history back.
      noBodyStyles
    >
      <DrawerContent className="mx-auto max-h-[90vh] max-w-lg border-border bg-turbo-card">
        <DrawerClose
          aria-label="Close"
          className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/20 [@media(hover:hover)]:hover:bg-black/85 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="h-5 w-5" />
        </DrawerClose>
        {drink && parts && (
          <div className="overflow-y-auto overscroll-contain px-4 pb-6 pt-3 space-y-4">
            <DrinkPicture
              image={drink.image}
              alt={drink.name}
              sizes="(min-width:512px) 480px, 100vw"
              className="mx-auto max-h-[40vh] rounded-md bg-black/20 object-contain"
              eager
            />
            <div>
              <DrawerTitle className="text-xl leading-snug">{parts.title}</DrawerTitle>
              {parts.size && <p className="mt-1 text-sm text-turbo-muted">{parts.size}</p>}
              <DrinkTags tags={drinkTags(drink, { popular })} className="mt-2" />
            </div>
            <DrawerDescription className="whitespace-pre-line text-base text-turbo-muted">
              {drink.description || drink.categoryName}
            </DrawerDescription>
            <div className="flex items-center justify-between gap-4">
              <p className="text-2xl font-bold text-amber-400">{formatLei(drink.priceLei)}</p>
              <div className="w-44">
                <DrinkQuantityControl name={drink.name} quantity={quantity} onAdd={onAdd} onRemove={onRemove} size="lg" />
              </div>
            </div>
            {nutrition.length > 0 && (
              <details className="group rounded-md border border-border">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-md px-3 text-sm font-medium text-turbo-text focus:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  <span>Nutrition, from turbolife.ro</span>
                  <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-turbo-muted group-open:rotate-180 motion-safe:transition-transform" />
                </summary>
                <table className="w-full text-sm">
                  <tbody>
                    {nutrition.map((row) => (
                      <tr key={row.label} className="border-t border-border">
                        <td className="px-3 py-1.5 text-turbo-muted">{row.label}</td>
                        <td className="px-3 py-1.5 text-right text-turbo-text">{row.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
};
