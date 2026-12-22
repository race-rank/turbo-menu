import React from 'react';
import { flavorLabels } from '@/services/flavorNames';
import { cn } from '@/lib/utils';

interface FlavourCardProps {
  flavor: { name: string; nameEn?: string; image: string };
  /** 0-based pick order, or -1 when not picked. */
  position: number;
  /** Mix hookahs only: which tobacco this variant of the flavour goes with ("on Virginia"). */
  variant?: { type: 'virginia' | 'darkblend' | 'cigarleaf'; label: string };
  onToggle: () => void;
}

/**
 * The name sits under the photo, not on it: overlaid on a 2-column phone grid
 * it had about 76 px and showed "Cerea…" at 125% text. Under the photo it has
 * the card's full width, and wraps to 2 lines before it clamps.
 */
export const FlavourCard: React.FC<FlavourCardProps> = ({ flavor, position, variant, onToggle }) => {
  const { primary, secondary } = flavorLabels(flavor);
  const isSelected = position >= 0;
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      className={cn(
        'flex h-full flex-col overflow-hidden rounded-lg border border-border bg-turbo-card text-center transition-shadow',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        isSelected && 'ring-2 ring-primary',
      )}
      onClick={onToggle}
    >
      <span className="relative block aspect-[4/3] w-full bg-muted">
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center"
          style={flavor.image ? { backgroundImage: `url(${flavor.image})` } : undefined}
        />
        {isSelected && (
          <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary shadow-lg">
            <span className="text-sm font-bold text-primary-foreground">{position + 1}</span>
          </span>
        )}
      </span>
      <span className="flex w-full flex-1 flex-col items-center gap-0.5 px-2 py-2">
        <span className="block w-full break-words text-sm font-semibold leading-tight text-turbo-text line-clamp-2">{primary}</span>
        {secondary && (
          <span className="block w-full break-words text-xs leading-tight text-turbo-muted line-clamp-2">{secondary}</span>
        )}
        {variant && (
          <span data-testid="variant-tag" className={cn(
            'mt-1 rounded px-1.5 py-0.5 text-xs font-semibold text-white',
            variant.type === 'virginia' ? 'bg-amber-700' : 'bg-purple-700',
          )}>
            {variant.label}
          </span>
        )}
      </span>
    </button>
  );
};
