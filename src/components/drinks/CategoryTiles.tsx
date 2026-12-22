import React from 'react';
import type { DrinkCategory } from '@/services/drinksFeed';
import { categoryLabel } from '@/services/categoryLabel';
import { DrinkPicture } from './DrinkPicture';

export const pluralDrinks = (n: number): string => `${n} ${n === 1 ? 'drink' : 'drinks'}`;

interface CategoryTilesProps {
  categories: DrinkCategory[];
  onPick: (categoryId: number) => void;
}

/** Every category as a photo tile in a 2/3/4-column grid; a tap jumps to its section. */
export const CategoryTiles = React.forwardRef<HTMLElement, CategoryTilesProps>(({ categories, onPick }, ref) => (
  <nav ref={ref} aria-label="Drink categories">
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {categories.map((category) => {
        const image = category.drinks.find((d) => d.image)?.image ?? null;
        return (
          <li key={category.id}>
            <button
              type="button"
              onClick={() => onPick(category.id)}
              className="group relative flex h-24 w-full items-end overflow-hidden rounded-lg border border-border bg-turbo-card text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [@media(hover:hover)]:hover:border-primary"
            >
              <DrinkPicture
                image={image}
                alt=""
                sizes="(min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw"
                className="absolute inset-0 h-full w-full aspect-auto"
              />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/15" />
              <span className="relative z-10 flex w-full flex-col p-2.5">
                <span className="text-base font-semibold leading-tight text-white line-clamp-2">{categoryLabel(category.name)}</span>
                <span className="text-xs text-white/80">{pluralDrinks(category.drinks.length)}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  </nav>
));
CategoryTiles.displayName = 'CategoryTiles';
