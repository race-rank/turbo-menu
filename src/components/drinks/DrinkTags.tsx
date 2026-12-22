import React from 'react';
import type { DrinkTag, DrinkTagKind } from '@/services/drinkTags';
import { cn } from '@/lib/utils';

// Light text on a faint tint of the card: well above 4.5:1 on the dark card in
// both the normal and the Christmas theme.
const STYLE: Record<DrinkTagKind, string> = {
  popular: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  'alcohol-free': 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
  'plant-milk': 'border-border bg-muted text-turbo-text',
};

/** Small pills, information only: not buttons, not links. */
export const DrinkTags: React.FC<{ tags: DrinkTag[]; className?: string }> = ({ tags, className }) =>
  tags.length === 0 ? null : (
    <ul aria-label="Tags" className={cn('flex flex-wrap gap-1', className)}>
      {tags.map((tag) => (
        <li
          key={tag.kind}
          className={cn('rounded-full border px-2 py-0.5 text-xs font-medium leading-tight', STYLE[tag.kind])}
        >
          {tag.label}
        </li>
      ))}
    </ul>
  );
