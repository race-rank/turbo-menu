import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DrinkQuantityControlProps {
  name: string;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
  size?: 'sm' | 'lg';
}

/** "Add", then "− n +" once the drink is in the cart. Clicks never reach the card behind it. */
export const DrinkQuantityControl: React.FC<DrinkQuantityControlProps> = ({ name, quantity, onAdd, onRemove, size = 'sm' }) => {
  const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };
  const height = size === 'lg' ? 'h-10' : 'h-8';

  if (quantity <= 0) {
    return (
      <Button
        size="sm"
        aria-label={`Add ${name}`}
        className={cn('w-full bg-amber-600 hover:bg-amber-700 text-white', height)}
        onClick={stop(onAdd)}
      >
        Add
      </Button>
    );
  }

  return (
    <div className={cn('flex w-full items-center justify-between rounded-md bg-amber-600/15', height)} onClick={(e) => e.stopPropagation()}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`One less ${name}`}
        className={cn('text-amber-400 hover:bg-amber-600/20 hover:text-amber-300', height, size === 'lg' ? 'w-10' : 'w-8')}
        onClick={stop(onRemove)}
      >
        <Minus className="h-4 w-4" />
      </Button>
      <span aria-label="Quantity" aria-live="polite" className="font-bold text-amber-400">{String(quantity)}</span>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`One more ${name}`}
        className={cn('text-amber-400 hover:bg-amber-600/20 hover:text-amber-300', height, size === 'lg' ? 'w-10' : 'w-8')}
        onClick={stop(onAdd)}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
};
