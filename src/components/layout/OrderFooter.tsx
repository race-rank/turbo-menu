import React, { useEffect, useRef, useState } from 'react';
import { ShoppingCart, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '@/contexts/CartContext';
import { Button } from '@/components/ui/button';
import { StickyFooter } from './StickyFooter';
import { formatLei } from '@/services/drinkCart';
import { pluralItems } from '@/services/menuNav';

export interface BuildState {
  hookahName?: string | null;
  tobaccoLabel?: string | null;
  flavors: { id: string; name: string; percentage?: number }[];
  flavorMax: number;
  /** The running price of the build, shown before Add. */
  price?: number;
  complete: boolean;
  onAdd: () => void;
  onRemoveFlavor?: (id: string) => void;
  onJump?: () => void;
}

interface OrderFooterProps {
  build?: BuildState;
  primaryAction?: { label: string; onClick: () => void; disabled?: boolean };
  /**
   * The menu at /save-favourite: the build's button saves a favourite, and the
   * cart summary is hidden - nothing on this screen is ordered.
   */
  saveMode?: boolean;
  /**
   * Bumped after an add: View Cart takes focus, so keyboard and screen reader
   * users land where the order continues instead of at the top of the page.
   */
  focusCartToken?: number;
  /** "Save as favourite?" under the cart summary, inline (never a modal). */
  saveOffer?: { onSave: () => void; onDismiss: () => void } | null;
  /**
   * A control at the left of the bar (the hookah page's "Shisha master"). With
   * it the bar always shows, even with an empty cart. `tight` is true while
   * the build summary shares the bar, so the control can shrink on phones.
   */
  leading?: (tight: boolean) => React.ReactNode;
}

// The leading control's clicks never reach the build bar's jump-to-summary.
const LeadSlot: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={`shrink-0 ${className ?? ''}`} onClick={(e) => e.stopPropagation()}>{children}</div>
);

export const OrderFooter: React.FC<OrderFooterProps> = ({ build, primaryAction, saveMode = false, focusCartToken = 0, saveOffer = null, leading }) => {
  const navigate = useNavigate();
  const { state, getItemCount } = useCart();

  const itemCount = getItemCount();

  const hasBuild =
    !!build && (!!build.hookahName || !!build.tobaccoLabel || build.flavors.length > 0);
  const showsCartBar = !hasBuild && !saveMode;

  // A short pulse when something is added: the confirmation the drinks page
  // used to give with a toast, without covering the header. Only when the cart
  // bar is what is on screen, and only for increases after mount. A timer, not
  // animationend, ends it: with reduced motion there is no animation to end.
  // bumpSeq keys the pulsing element so a fast second add restarts it.
  const [bump, setBump] = useState(false);
  const [bumpSeq, setBumpSeq] = useState(0);
  const lastCount = useRef(itemCount);
  const viewCartRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusCartToken > 0) viewCartRef.current?.focus();
  }, [focusCartToken]);
  useEffect(() => {
    const grew = itemCount > lastCount.current;
    lastCount.current = itemCount;
    if (grew && showsCartBar) {
      setBump(true);
      setBumpSeq((n) => n + 1);
    }
  }, [itemCount, showsCartBar]);
  useEffect(() => {
    if (!bump) return;
    const t = setTimeout(() => setBump(false), 350);
    return () => clearTimeout(t);
  }, [bump, bumpSeq]);

  if (saveMode && !hasBuild) return null;

  // Count and total never wrap ("2 / items" at large text on a 360 px phone);
  // the summary may shrink instead, and the button keeps one line.
  const summary = (
    <div
      key={bumpSeq}
      data-testid="cart-bump"
      className={`flex min-w-0 items-center gap-2 text-sm ${bump ? 'motion-safe:animate-cart-bump' : ''}`}
    >
      <ShoppingCart className="h-4 w-4 shrink-0 text-primary" />
      <span className="text-turbo-muted whitespace-nowrap">{pluralItems(itemCount)}</span>
      <span className="text-amber-400 font-bold whitespace-nowrap">{formatLei(state.total)}</span>
    </div>
  );

  /**
   * The cart bar. With a leading control (the hookah page's shisha master),
   * phones get two rows like the build bar: count and total on top; the
   * control and the button below, wrapping rather than overlapping when the
   * control grows (its called state, large text). From sm up, one row.
   * Without one (drinks), one row as before.
   */
  const cartBar = (button: React.ReactNode) => (
    leading ? (
      <div
        data-testid="cart-bar"
        data-bump={bump ? 'true' : 'false'}
        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3"
      >
        <div data-testid="cart-summary" className="min-w-0 sm:order-2 sm:flex-1">{summary}</div>
        <div data-testid="cart-actions" className="flex flex-wrap items-center justify-between gap-2 sm:contents">
          <LeadSlot className="sm:order-1">{leading(false)}</LeadSlot>
          <div className="ml-auto shrink-0 sm:order-3 sm:ml-0">{button}</div>
        </div>
      </div>
    ) : (
      <div
        data-testid="cart-bar"
        data-bump={bump ? 'true' : 'false'}
        className="flex items-center justify-between gap-3"
      >
        <div className="flex min-w-0 items-center gap-3">{summary}</div>
        {button}
      </div>
    )
  );

  if (!hasBuild && itemCount === 0 && !primaryAction) {
    if (!leading) return null;
    return (
      <StickyFooter>
        <div className="flex flex-wrap items-center gap-3">{leading && <LeadSlot>{leading(false)}</LeadSlot>}</div>
      </StickyFooter>
    );
  }

  if (hasBuild && build) {
    return (
      <StickyFooter>
        {/*
          Phones: two rows, so the summary gets the full width and its chips
          can wrap without running into the price. Row 1 the summary; row 2
          the shisha master on the left, price and Add on the right. From
          sm up the actions wrapper dissolves (contents) into one row:
          shisha master, summary, price and Add.
        */}
        <div
          data-testid="build-bar"
          className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3 ${build.onJump ? 'cursor-pointer' : ''}`}
          onClick={build.onJump}
        >
          <div data-testid="build-summary" className="min-w-0 text-xs sm:order-2 sm:flex-1">
            <div className="flex min-w-0 items-center gap-2 text-turbo-muted">
              {build.hookahName && <span className="text-turbo-text font-medium truncate">{build.hookahName}</span>}
              {build.hookahName && build.tobaccoLabel && <span>·</span>}
              {build.tobaccoLabel && <span className="truncate">{build.tobaccoLabel}</span>}
            </div>
            {build.flavors.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1 mt-1">
                {build.flavors.map((f) => (
                  <span
                    key={f.id}
                    className="max-w-full min-w-0 px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 text-[11px] font-medium inline-flex items-center gap-1"
                    onClick={(e) => {
                      e.stopPropagation();
                      build.onRemoveFlavor?.(f.id);
                    }}
                  >
                    <span className="truncate">{`${f.name}${typeof f.percentage === 'number' ? ` ${f.percentage}%` : ''}`}</span>
                    {build.onRemoveFlavor && <X className="h-3 w-3 shrink-0" />}
                  </span>
                ))}
              </div>
            ) : (
              <div className="text-turbo-muted mt-1">{`Pick up to ${build.flavorMax} flavours`}</div>
            )}
          </div>
          <div data-testid="build-actions" className="flex items-center justify-between gap-2 sm:contents">
            {leading && <LeadSlot className="sm:order-1">{leading(true)}</LeadSlot>}
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:order-3 sm:ml-0">
              {typeof build.price === 'number' && !saveMode && (
                <span data-testid="build-price" className="text-sm font-bold text-amber-400 whitespace-nowrap">
                  {formatLei(build.price)}
                </span>
              )}
              <Button
                className="h-11 px-4 bg-primary hover:bg-primary/90 text-primary-foreground shrink-0 whitespace-nowrap"
                onClick={(e) => {
                  e.stopPropagation();
                  build.onAdd();
                }}
                disabled={!build.complete}
              >
                {saveMode ? 'Save to favourites' : 'Add to Cart'}
              </Button>
            </div>
          </div>
        </div>
      </StickyFooter>
    );
  }

  if (primaryAction) {
    return (
      <StickyFooter>
        {cartBar(
          <Button
            size="sm"
            className="bg-primary hover:bg-primary/90 text-primary-foreground shrink-0 h-11 px-5 whitespace-nowrap"
            onClick={primaryAction.onClick}
            disabled={primaryAction.disabled}
          >
            {primaryAction.label}
          </Button>,
        )}
      </StickyFooter>
    );
  }

  return (
    <StickyFooter>
      {cartBar(
        <Button
          ref={viewCartRef}
          size="sm"
          className="bg-primary hover:bg-primary/90 text-primary-foreground shrink-0 h-11 px-5 whitespace-nowrap"
          onClick={() => navigate('/cart')}
        >
          View Cart
        </Button>,
      )}
      {saveOffer && (
        <div
          role="group"
          aria-label="Save as favourite?"
          className="mt-2 flex items-center justify-between gap-2 border-t border-border pt-2"
        >
          <span className="text-sm text-turbo-text">Save as favourite?</span>
          <div className="flex shrink-0 items-center gap-1">
            <Button variant="outline" className="h-11 px-4" onClick={saveOffer.onSave}>
              Save
            </Button>
            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label="No thanks" onClick={saveOffer.onDismiss}>
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </StickyFooter>
  );
};
