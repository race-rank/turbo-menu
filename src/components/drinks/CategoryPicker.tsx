import React from 'react';
import { ArrowUp, Check, ChevronDown, Search } from 'lucide-react';
import { Drawer, DrawerContent, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import type { DrinkCategory } from '@/services/drinksFeed';
import { categoryLabel } from '@/services/categoryLabel';
import { cn } from '@/lib/utils';
import { pluralDrinks } from './CategoryTiles';

interface CategoryPickerBarProps {
  current: DrinkCategory;
  /** What hangs below the sticky header, so the bar can clear it. */
  headerDecoration?: 'garland' | 'strip' | null;
  onOpen: () => void;
  onSearch: () => void;
}

/**
 * Fixed right under the sticky header once the tiles have scrolled away:
 * the current section ("Cocktails ▾", opens the categories sheet) and a search
 * button. Fixed, not sticky, so showing it never moves the page.
 */
export const CategoryPickerBar: React.FC<CategoryPickerBarProps> = ({ current, headerDecoration = null, onOpen, onSearch }) => (
  <div
    data-testid="category-picker-bar"
    // Extra top padding clears the Christmas garland (13 px) or the New Year's
    // sparkle strip (7 px) hanging below the header.
    className={cn(
      'fixed inset-x-0 top-[var(--sticky-header-h,105px)] z-20 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 motion-safe:animate-in motion-safe:fade-in',
      headerDecoration === 'garland' ? 'pt-4' : headerDecoration === 'strip' ? 'pt-3' : 'pt-2',
      'pb-2',
    )}
  >
    <div className="container mx-auto flex items-center gap-2 px-4">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={`${categoryLabel(current.name)}, change category`}
        onClick={onOpen}
        className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-full border border-border bg-turbo-card px-4 text-left text-base font-semibold text-turbo-text focus:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:border-primary"
      >
        <span className="truncate">{categoryLabel(current.name)}</span>
        <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
      </button>
      <button
        type="button"
        aria-label="Go to search"
        onClick={onSearch}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-turbo-card text-turbo-text focus:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:border-primary"
      >
        <Search aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  </div>
);

interface CategorySheetProps {
  open: boolean;
  categories: DrinkCategory[];
  currentId: number | null;
  onOpenChange: (open: boolean) => void;
  onPick: (categoryId: number) => void;
  onTop: () => void;
}

const rowClass = 'flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:bg-muted/50';

/** Bottom sheet with every category; "All categories ↑" goes back to the tiles. */
export const CategorySheet: React.FC<CategorySheetProps> = ({ open, categories, currentId, onOpenChange, onPick, onTop }) => (
  <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false} noBodyStyles>
    <DrawerContent className="mx-auto max-h-[85vh] max-w-lg border-border bg-turbo-card">
      <DrawerTitle className="px-4 pt-3 text-lg">Categories</DrawerTitle>
      <DrawerDescription className="sr-only">Jump to a drinks category</DrawerDescription>
      <ul className="overflow-y-auto overscroll-contain px-2 pb-6 pt-2">
        <li>
          <button type="button" className={cn(rowClass, 'font-medium text-primary')} onClick={onTop}>
            <ArrowUp aria-hidden="true" className="h-5 w-5" />
            <span>All categories</span>
          </button>
        </li>
        {categories.map((category) => {
          const isCurrent = category.id === currentId;
          return (
            <li key={category.id}>
              <button
                type="button"
                aria-current={isCurrent ? 'true' : undefined}
                className={cn(rowClass, isCurrent ? 'font-semibold text-primary' : 'text-turbo-text')}
                onClick={() => onPick(category.id)}
              >
                <span className="flex-1">{categoryLabel(category.name)}</span>
                <span className="text-sm text-turbo-muted">{pluralDrinks(category.drinks.length)}</span>
                <Check aria-hidden="true" className={cn('h-5 w-5 shrink-0', isCurrent ? 'text-primary' : 'invisible')} />
              </button>
            </li>
          );
        })}
      </ul>
    </DrawerContent>
  </Drawer>
);
