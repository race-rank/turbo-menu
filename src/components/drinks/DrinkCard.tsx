import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import type { Drink } from '@/services/drinksFeed';
import { formatLei } from '@/services/drinkCart';
import { DrinkPicture } from './DrinkPicture';
import { DrinkQuantityControl } from './DrinkQuantityControl';

interface DrinkCardProps {
  drink: Drink;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
  onOpen: () => void;
}

export const DrinkCard: React.FC<DrinkCardProps> = ({ drink, quantity, onAdd, onRemove, onOpen }) => (
  <Card
    role="article"
    aria-label={drink.name}
    className={`bg-turbo-card border-border overflow-hidden cursor-pointer flex flex-col transition-colors ${quantity > 0 ? 'border-amber-500/70' : ''}`}
    tabIndex={0}
    onClick={onOpen}
    onKeyDown={(e) => {
      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(); }
    }}
  >
    <DrinkPicture
      image={drink.image}
      alt={drink.name}
      sizes="(min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw"
    />
    <CardContent className="p-3 flex flex-1 flex-col gap-1">
      <h3 className="text-sm font-semibold text-turbo-text line-clamp-2">{drink.name}</h3>
      {drink.description && (
        <p className="text-xs text-turbo-muted line-clamp-2">{drink.description}</p>
      )}
      <div className="mt-auto pt-2 space-y-2">
        <p className="text-lg font-bold text-amber-400">{formatLei(drink.priceLei)}</p>
        <DrinkQuantityControl name={drink.name} quantity={quantity} onAdd={onAdd} onRemove={onRemove} />
      </div>
    </CardContent>
  </Card>
);
