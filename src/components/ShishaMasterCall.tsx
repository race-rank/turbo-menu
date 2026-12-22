import React from 'react';
import { BellRing, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { comingTo, useShishaMasterCall } from '@/contexts/ShishaMasterCallContext';
import { calledAgo } from '@/services/waiterCalls';
import { cn } from '@/lib/utils';

const CALL = 'Call the shisha master';
const CANCEL = 'Cancel the shisha master call';

interface ShishaMasterCallProps {
  /**
   * card: the help card above Step 1, the main entry (help choosing).
   * compact: the 44 px button at the left of the hookah page's bottom bar.
   * inline: the line in the expanded order card (coals or help).
   */
  variant: 'card' | 'compact' | 'inline';
  /**
   * compact only, for the build bar: no Cancel there (the help card and the
   * order card keep it), and on the narrowest phones the bell alone (the name
   * stays for screen readers).
   */
  tight?: boolean;
  className?: string;
}

const Icon: React.FC<{ calling: boolean }> = ({ calling }) => (calling
  ? <Loader2 data-testid="spinner" className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
  : <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />);

export const ShishaMasterCall: React.FC<ShishaMasterCallProps> = ({ variant, tight = false, className }) => {
  const { active, state, calledAt, now, tableLabel, canCancel, cancelling, call, cancel } = useShishaMasterCall();
  // The order card is app-wide; the call belongs to the shisha menu only.
  if (variant === 'inline' && !active) return null;

  const calling = state === 'calling';

  if (variant === 'compact') {
    if (state === 'called' && calledAt) {
      return (
        <div className={cn('flex shrink-0 items-center gap-1', className)}>
          <div className="flex min-h-11 items-center gap-1.5 rounded-md border border-amber-400/60 px-2 text-amber-400">
            <BellRing className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className={cn('flex flex-col leading-tight', tight && 'max-[379px]:sr-only')}>
              {/* Says who is coming; the shorter word only where the bar is tight. */}
              <span className="text-xs font-semibold">{tight ? 'Coming' : 'Shisha master coming'}</span>
              <span className="text-[11px] text-turbo-muted whitespace-nowrap">{calledAgo(calledAt, now).replace('Called ', '')}</span>
            </span>
          </div>
          {canCancel && !tight && (
            // A word, not a bare ✕, which read as "close this".
            <Button
              variant="outline"
              className="h-11 shrink-0 px-3"
              aria-label={CANCEL}
              disabled={cancelling}
              onClick={() => { void cancel(); }}
            >
              Cancel
            </Button>
          )}
        </div>
      );
    }
    return (
      <Button
        variant="outline"
        className={cn('h-11 shrink-0 gap-1.5 px-3', tight && 'max-[379px]:w-11 max-[379px]:px-0', className)}
        aria-label={CALL}
        aria-busy={calling}
        disabled={calling}
        onClick={() => { void call(); }}
      >
        <Icon calling={calling} />
        <span className={cn('whitespace-nowrap', tight && 'max-[379px]:sr-only')}>Shisha master</span>
      </Button>
    );
  }

  const called = state === 'called' && calledAt && tableLabel ? (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-start gap-2">
        <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-medium text-turbo-text">{comingTo(tableLabel)}</p>
          <p className="text-sm text-turbo-muted">{calledAgo(calledAt, now)}</p>
          {!canCancel && variant === 'card' && (
            <p className="text-sm text-turbo-muted">Called from another phone at this table</p>
          )}
        </div>
      </div>
      {canCancel && (
        <Button
          variant="outline"
          className="h-11 shrink-0 px-4"
          aria-label={CANCEL}
          disabled={cancelling}
          onClick={() => { void cancel(); }}
        >
          Cancel
        </Button>
      )}
    </div>
  ) : null;

  const button = (
    <Button
      className={cn('min-h-11 h-auto gap-2 whitespace-normal py-2', variant === 'card' ? 'w-full sm:w-auto px-5' : 'px-4')}
      aria-busy={calling}
      disabled={calling}
      onClick={() => { void call(); }}
    >
      <Icon calling={calling} />
      {CALL}
    </Button>
  );

  if (variant === 'inline') {
    return (
      <div className={cn('mt-3 border-t border-border pt-3', className)}>
        {called ?? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-turbo-text">Need coals or help?</span>
            {button}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn('rounded-lg border border-primary/40 bg-turbo-card p-4 text-turbo-text', className)}
      data-testid="shisha-master-card"
    >
      {called ?? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-medium">Not sure what to pick? The shisha master will help you choose.</p>
          {button}
        </div>
      )}
    </div>
  );
};
