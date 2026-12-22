import React from 'react';
import { Search, X } from 'lucide-react';

interface DrinkSearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
}

/** Always-visible search field above the category tiles, with a 44 px ✕. */
export const DrinkSearchField = React.forwardRef<HTMLInputElement, DrinkSearchFieldProps>(({ value, onChange, onClear }, ref) => (
  <form role="search" className="relative" onSubmit={(e) => {
    e.preventDefault();
    // Enter puts the keyboard away so the results can be seen.
    (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.blur();
  }}>
    <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-turbo-muted" />
    <input
      ref={ref}
      type="search"
      aria-label="Search drinks"
      placeholder="Search drinks, e.g. latte, mint, Guinness"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onClear(); } }}
      // 16 px text so iOS does not zoom in on focus.
      className="h-12 w-full rounded-full border border-border bg-turbo-card pl-10 pr-12 text-base text-turbo-text placeholder:text-turbo-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:appearance-none"
    />
    {value && (
      <button
        type="button"
        aria-label="Clear search"
        onClick={onClear}
        className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-turbo-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:hover:text-turbo-text"
      >
        <X aria-hidden="true" className="h-5 w-5" />
      </button>
    )}
  </form>
));
DrinkSearchField.displayName = 'DrinkSearchField';
