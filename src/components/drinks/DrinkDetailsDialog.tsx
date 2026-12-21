import React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Drink } from '@/services/drinksFeed';
import { formatLei } from '@/services/drinkCart';
import { DrinkPicture } from './DrinkPicture';
import { DrinkQuantityControl } from './DrinkQuantityControl';

interface DrinkDetailsDialogProps {
  drink: Drink | null;
  quantity: number;
  onAdd: () => void;
  onRemove: () => void;
  onClose: () => void;
}

export const DrinkDetailsDialog: React.FC<DrinkDetailsDialogProps> = ({ drink, quantity, onAdd, onRemove, onClose }) => (
  <Dialog open={drink !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="sm:max-w-md bg-turbo-card border-border max-h-[90vh] overflow-y-auto">
      {drink && (
        <>
          <DrinkPicture
            image={drink.image}
            alt={drink.name}
            sizes="(min-width:640px) 448px, 100vw"
            className="rounded-md max-h-[45vh] object-contain bg-black/20"
            eager
          />
          <DialogHeader>
            <DialogTitle className="text-left">{drink.name}</DialogTitle>
            <DialogDescription className="text-left whitespace-pre-line">
              {drink.description || drink.categoryName}
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between gap-4">
            <p className="text-2xl font-bold text-amber-400">{formatLei(drink.priceLei)}</p>
            <div className="w-40">
              <DrinkQuantityControl name={drink.name} quantity={quantity} onAdd={onAdd} onRemove={onRemove} size="lg" />
            </div>
          </div>
          {drink.nutrition.length > 0 && (
            <div>
              <h4 className="text-sm font-medium mb-2 text-turbo-text">Nutrition (per portion)</h4>
              <table className="w-full text-sm">
                <tbody>
                  {drink.nutrition.map((row) => (
                    <tr key={row.name} className="border-b border-border last:border-0">
                      <td className="py-1.5 text-turbo-muted">{row.name}</td>
                      <td className="py-1.5 text-right text-turbo-text">{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </DialogContent>
  </Dialog>
);
