import React from 'react';
import { Flame, GlassWater } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { TURBO_TABLE_STORAGE_KEY } from '@/services/tableValidation';

/** The hookah menu lives at the scanned table's path; going back there keeps the table. */
const hookahMenuPath = (): string => {
  try {
    const stored = localStorage.getItem(TURBO_TABLE_STORAGE_KEY);
    return stored && stored.startsWith('/') ? stored : '/';
  } catch {
    return '/';
  }
};

interface MenuSwitchProps {
  active: 'hookah' | 'drinks';
}

/** "Hookah | Drinks" pills under the sticky header of both menus. */
export const MenuSwitch: React.FC<MenuSwitchProps> = ({ active }) => {
  const navigate = useNavigate();
  const pill = (on: boolean) => cn(
    'flex flex-1 items-center justify-center gap-2 rounded-full py-2 text-sm font-semibold transition-colors',
    on ? 'bg-primary text-primary-foreground shadow' : 'bg-turbo-card text-turbo-muted hover:text-turbo-text',
  );

  return (
    <div className="container mx-auto px-4 pt-5">
      <div className="mx-auto flex max-w-sm gap-1 rounded-full border border-border bg-turbo-card p-1">
        <button
          type="button"
          aria-pressed={active === 'hookah'}
          className={pill(active === 'hookah')}
          onClick={() => { if (active !== 'hookah') navigate(hookahMenuPath()); }}
        >
          <Flame className="h-4 w-4" aria-hidden="true" />
          Hookah
        </button>
        <button
          type="button"
          aria-pressed={active === 'drinks'}
          className={pill(active === 'drinks')}
          onClick={() => { if (active !== 'drinks') navigate('/drinks'); }}
        >
          <GlassWater className="h-4 w-4" aria-hidden="true" />
          Drinks
        </button>
      </div>
    </div>
  );
};
