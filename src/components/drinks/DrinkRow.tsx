import React from 'react';
import type { Drink } from '@/services/drinksFeed';
import { formatLei } from '@/services/drinkCart';
import { splitDrinkSize } from '@/services/drinkName';
import { cn } from '@/lib/utils';
import { DrinkPicture } from './DrinkPicture';
import { DrinkQuantityControl } from './DrinkQuantityControl';
import { DrinkTags } from './DrinkTags';
import { drinkTags } from '@/services/drinkTags';

interface DrinkRowProps {
  drink: Drink;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
  onOpen: () => void;
  /** A small category label above the name (search results). */
  label?: string;
  /** Adds the Popular tag. */
  popular?: boolean;
}

/**
 * One drink as a compact list row: the full name (up to 2 lines) with the size
 * on its own muted line, one line of description and the price on the left;
 * an 88 px photo with Add / − n + below it on the right. Tapping the row opens
 * the details; the Add/stepper buttons do not.
 */
export const DrinkRow: React.FC<DrinkRowProps> = ({ drink, quantity, onAdd, onRemove, onOpen, label, popular = false }) => {
  const { title, size } = splitDrinkSize(drink.name);
  return (
    <article
      aria-label={drink.name}
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(); }
      }}
      className={cn(
        'flex gap-3 rounded-lg border bg-turbo-card p-3 cursor-pointer transition-colors',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        quantity > 0 ? 'border-amber-500/70 ring-1 ring-amber-500/40' : 'border-border [@media(hover:hover)]:hover:border-primary/40',
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        {label && <p className="text-xs font-medium uppercase tracking-wide text-primary/90">{label}</p>}
        <h3 className="text-base font-semibold leading-snug text-turbo-text line-clamp-2 break-words">{title}</h3>
        {size && <p className="text-sm text-turbo-muted">{size}</p>}
        {drink.description && <p className="mt-0.5 text-sm text-turbo-muted line-clamp-1">{drink.description}</p>}
        <DrinkTags tags={drinkTags(drink, { popular })} className="mt-1.5" />
        <p className="mt-auto pt-1 text-lg font-bold text-amber-400">{formatLei(drink.priceLei)}</p>
      </div>
      <div className="flex w-[104px] shrink-0 flex-col items-center gap-2">
        <DrinkPicture
          image={drink.image}
          alt=""
          sizes="88px"
          className="h-[88px] w-[88px] rounded-md"
        />
        <DrinkQuantityControl name={drink.name} quantity={quantity} onAdd={onAdd} onRemove={onRemove} />
      </div>
    </article>
  );
};
