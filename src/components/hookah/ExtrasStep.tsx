import React from 'react';
import { Check } from 'lucide-react';
import { ADDONS } from '@/services/addons';
import type { AddonSelection } from '@/services/hookahBuild';
import { StepPlaceholder } from './StepPlaceholder';

interface Props {
  enabled: boolean;
  selected: AddonSelection;
  onToggle: (key: keyof AddonSelection) => void;
}

const BY_PRICE = [...ADDONS].sort((a, b) => b.price - a.price);

/** The old "Customize Your Hookah" add-ons, now after the flavours. */
export const ExtrasStep: React.FC<Props> = ({ enabled, selected, onToggle }) => (
  <section aria-labelledby="step-extras">
    <h2 id="step-extras" className="text-xl font-semibold mb-4">Extras (optional)</h2>
    {enabled ? (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {BY_PRICE.map((addon) => {
          const on = selected[addon.key];
          return (
            <button
              key={addon.key}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(addon.key)}
              className={`overflow-hidden rounded-lg border bg-turbo-card text-left transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
                on ? 'border-primary ring-2 ring-primary' : 'border-border'
              }`}
            >
              <div className="relative aspect-square w-full overflow-hidden">
                <img
                  src={addon.image}
                  alt=""
                  width={400}
                  height={400}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
                {on && (
                  <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </div>
              <span className="flex flex-col items-center px-2 py-2 text-center">
                <span className="text-xs font-semibold text-turbo-text">{addon.label}</span>
                <span className="text-xs font-bold text-amber-400 whitespace-nowrap">{`+${addon.price} Lei`}</span>
              </span>
            </button>
          );
        })}
      </div>
    ) : (
      <StepPlaceholder />
    )}
  </section>
);
