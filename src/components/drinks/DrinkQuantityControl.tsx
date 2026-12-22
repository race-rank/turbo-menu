import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DrinkQuantityControlProps {
  name: string;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
  /** Kept for callers; both sizes now use the same 44 px controls. */
  size?: 'sm' | 'lg';
}

/** "Add", then "− n +" once the drink is in the cart. Clicks never reach the card behind it. */
export const DrinkQuantityControl: React.FC<DrinkQuantityControlProps> = ({ name, quantity, onAdd, onRemove }) => {
  const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };
  // 44 px tap targets at both sizes.
  const height = 'h-11';

  if (quantity <= 0) {
    return (
      <Button
        size="sm"
        aria-label={`Add ${name}`}
        className={cn('w-full bg-amber-700 hover:bg-amber-800 text-white focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-background', height)}
        onClick={stop(onAdd)}
      >
        Add
      </Button>
    );
  }

  return (
    <div className={cn('flex w-full items-center justify-between rounded-md bg-amber-700/20', height)} onClick={(e) => e.stopPropagation()}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`One less ${name}`}
        className={cn('text-amber-300 hover:bg-amber-700/30 hover:text-amber-200 w-11 focus-visible:ring-2 focus-visible:ring-amber-300', height)}
        onClick={stop(onRemove)}
      >
        <Minus className="h-4 w-4" />
      </Button>
      <span aria-live="polite" className="font-bold text-amber-300"><span className="sr-only">Quantity </span>{String(quantity)}</span>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`One more ${name}`}
        className={cn('text-amber-300 hover:bg-amber-700/30 hover:text-amber-200 w-11 focus-visible:ring-2 focus-visible:ring-amber-300', height)}
        onClick={stop(onAdd)}
      >
        <Plus className="h-4 w-4" />
      </Button>
    </div>
  );
};
