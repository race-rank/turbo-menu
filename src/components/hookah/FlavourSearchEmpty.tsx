import React from 'react';
import { BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { comingTo, useShishaMasterCall } from '@/contexts/ShishaMasterCallContext';

interface FlavourSearchEmptyProps {
  query: string;
  onClear: () => void;
  /** False in save mode, which has no shisha master call. */
  canAsk: boolean;
}

/**
 * What the search shows when nothing matches: a clear way back, and the
 * person who knows every flavour. Only the message is a live region; the call
 * provider announces the call itself.
 */
export const FlavourSearchEmpty: React.FC<FlavourSearchEmptyProps> = ({ query, onClear, canAsk }) => {
  const { state, tableLabel, call } = useShishaMasterCall();
  return (
    <div data-testid="flavour-search-empty" className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-5 text-center">
      <p role="status" className="text-turbo-text">{`No flavour found for "${query.trim()}"`}</p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <Button variant="outline" className="h-11 px-4" onClick={onClear}>Clear search</Button>
        {canAsk && (state === 'called' ? (
          <p className="flex items-center gap-2 text-sm text-turbo-text">
            <BellRing className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            {tableLabel ? comingTo(tableLabel) : 'The shisha master is coming'}
          </p>
        ) : (
          <Button
            className="min-h-11 h-auto whitespace-normal px-4 py-2"
            aria-busy={state === 'calling'}
            disabled={state === 'calling'}
            onClick={() => { void call(); }}
          >
            Ask the shisha master
          </Button>
        ))}
      </div>
    </div>
  );
};
