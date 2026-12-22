import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, GlassWater, Minus, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '@/contexts/CartContext';
import { useOrderTracking } from '@/contexts/OrderTrackingContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { submitOrder } from '@/services/orderService';
import { ensureSignedIn } from '@/services/authService';
import { recordOrderPlaced } from '@/services/userService';
import { shareWhatImSmoking } from '@/services/nowSmokingService';
import { OrderFooter } from '@/components/layout/OrderFooter';
import { OrderPlacedOverlay } from '@/components/OrderPlacedOverlay';
import { formatLei } from '@/services/drinkCart';
import { lineTotal } from '@/services/orderItemLine';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { menuHome } from '@/services/menuNav';
import { tobaccoDisplayName } from '@/services/hookahBuild';
import { flavorLineEn } from '@/services/flavorNames';

const Cart = () => {
  const navigate = useNavigate();
  const { state, removeItem, updateQuantity, clearCart } = useCart();
  const { addOrder } = useOrderTracking();
  const isSubmittingRef = useRef(false);
  // After "Yes, clear" the dialog and its trigger unmount, so focus would drop
  // to <body>; send it to the empty state's "Start Shopping" instead.
  const startShoppingRef = useRef<HTMLButtonElement>(null);
  const justClearedRef = useRef(false);
  const confirmClear = () => {
    justClearedRef.current = true;
    clearCart();
  };
  useEffect(() => {
    if (justClearedRef.current && state.items.length === 0) {
      justClearedRef.current = false;
      startShoppingRef.current?.focus();
    }
  }, [state.items.length]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<{
    orderId: string;
    total: number;
    table?: string;
    items: { name: string; quantity: number }[];
  } | null>(null);

  const navigateBack = () => {
    navigate(menuHome());
  };

  // Stable identity: the overlay restarts its countdown timer whenever this
  // changes, so a fresh arrow every render would keep resetting it.
  const returnToMenu = useCallback(() => {
    navigate(menuHome());
  }, [navigate]);

  const handleQuantityChange = (itemId: string, newQuantity: number) => {
    if (newQuantity < 1) {
      removeItem(itemId);
      toast({
        title: "Item removed",
        description: "Item has been removed from your cart.",
      });
    } else {
      updateQuantity(itemId, newQuantity);
    }
  };

  const handleRemoveItem = (itemId: string) => {
    removeItem(itemId);
    toast({
      title: "Item removed",
      description: "Item has been removed from your cart.",
    });
  };

  const handleOrderSubmission = async () => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const user = await ensureSignedIn();
      const tableId = localStorage.getItem('turbo-table') || '';

      const orderData = {
        items: state.items,
        total: state.total,
        table: tableId,
        customerInfo: {
          uid: user.uid
        }
      };

      const result = await submitOrder(orderData);
      await recordOrderPlaced(user).catch(() => undefined);

      // Not awaited: it can never fail or delay the order - see
      // shareWhatImSmoking. orderData.items is captured here, before
      // clearCart() empties state.items below.
      void shareWhatImSmoking(user, orderData.items);

      // Add the order to tracking
      addOrder(result);

      clearCart();

      // The overlay owns the confirmation and the trip back to the menu, so no
      // toast and no bare timer here. isSubmitting deliberately stays set: the
      // overlay covers the page until it navigates away, so there is nothing
      // left to double-submit.
      setPlacedOrder({
        orderId: result.orderId,
        total: result.total,
        table: result.table,
        items: orderData.items.map((i) => ({ name: i.name, quantity: i.quantity })),
      });

    } catch (error) {
      console.error('Error submitting order:', error);
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      toast({
        title: "Order submission failed",
        description: "Please try again or contact support.",
        variant: "destructive",
      });
    }
  };

  if (placedOrder) {
    return (
      <OrderPlacedOverlay
        orderId={placedOrder.orderId}
        total={placedOrder.total}
        table={placedOrder.table}
        items={placedOrder.items}
        onDone={returnToMenu}
      />
    );
  }

  return (
    <div className="min-h-screen bg-turbo-dark text-turbo-text pb-[max(6rem,calc(var(--order-footer-h,0px)_+_var(--order-tracker-h,0px)_+_1rem))]">
      <header className="flex items-center justify-between p-4 border-b border-border">
        <Button variant="ghost" size="icon" aria-label="Back to menu" className="text-turbo-text h-11 w-11" onClick={navigateBack}>
          <ArrowLeft className="h-6 w-6" />
        </Button>
        
        <h1 className="text-2xl font-bold tracking-wider">CART</h1>
        
        <div className="w-11" />
      </header>

      <div className="container mx-auto px-4 py-6">
        {state.items.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-turbo-muted text-lg mb-4">Your cart is empty</p>
            <Button ref={startShoppingRef} onClick={navigateBack} className="h-11 bg-primary hover:bg-primary/90">
              Start Shopping
            </Button>

          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex justify-end">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" className="h-11 text-turbo-muted">Clear cart</Button>
                </AlertDialogTrigger>
                <AlertDialogContent
                  onCloseAutoFocus={(e) => {
                    // Radix would refocus the trigger, which is gone once the
                    // cart is empty; "Start Shopping" only exists then.
                    if (!startShoppingRef.current) return;
                    e.preventDefault();
                    startShoppingRef.current?.focus();
                  }}
                >
                  <AlertDialogHeader>
                    <AlertDialogTitle>Clear your cart?</AlertDialogTitle>
                    <AlertDialogDescription>This removes everything you have added.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    {/* Keeping the items is the safe, prominent choice; clearing is outlined red.
                        The footer is flex-col-reverse on phones, so Keep items (last) shows on top. */}
                    <AlertDialogAction
                      className="h-11 mt-2 sm:mt-0 border border-red-500 bg-transparent text-red-400 hover:bg-red-500/10 hover:text-red-300"
                      onClick={confirmClear}
                    >
                      Yes, clear
                    </AlertDialogAction>
                    <AlertDialogCancel className="h-11 mt-0 border-0 bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground">
                      Keep items
                    </AlertDialogCancel>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
            <div className="space-y-4">
              {state.items.map((item) => (
                <Card key={item.id} className="bg-turbo-card border-border">
                  <CardContent className="p-4">
                    {/* Controls share the row when they fit and wrap below,
                        right-aligned, when they don't (narrow or large text). */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          referrerPolicy={item.type === 'drink' ? 'no-referrer' : undefined}
                          className="w-16 h-16 shrink-0 self-start object-cover rounded"
                        />
                      ) : (
                        <div className="w-16 h-16 shrink-0 self-start rounded bg-muted/40 flex items-center justify-center text-turbo-muted" aria-hidden="true">
                          <GlassWater className="h-7 w-7" />
                        </div>
                      )}
                      
                      <div className="min-w-[10rem] flex-1">
                        <h3 className="font-semibold text-turbo-text break-words">{item.name}</h3>
                        {item.type === 'custom' && (
                          <div className="text-sm text-turbo-muted mt-1">
                            <p>{`Hookah: ${item.hookah}`}</p>
                            {item.tobaccoType && (
                              <p>{`Tobacco: ${tobaccoDisplayName(item.tobaccoType, [])}${item.strengthLabel ? ` · ${item.strengthLabel}` : ''}`}</p>
                            )}
                            <p>{`Flavours: ${(item.flavors ?? []).map(flavorLineEn).join(', ')}`}</p>
                            {(item.hasLED || item.hasColoredWater || item.hasAlcohol || item.hasFruits) && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {item.hasLED && (
                                  <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded">LED</span>
                                )}
                                {item.hasColoredWater && (
                                  <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded">Colored Water</span>
                                )}
                                {item.hasAlcohol && (
                                  <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded">Alcohol</span>
                                )}
                                {item.hasFruits && (
                                  <span className="text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded">Fruits</span>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                        <p className="text-amber-400 font-bold mt-2">{formatLei(item.price)}</p>
                        {item.quantity > 1 && (
                          <p className="text-sm text-turbo-muted">{`${item.quantity} × ${formatLei(item.price)} = ${formatLei(lineTotal(item))}`}</p>
                        )}
                      </div>
                      <div className="ml-auto flex items-center gap-2">
                        <Button variant="outline" size="icon" className="h-11 w-11" aria-label={`One less ${item.name}`}
                          onClick={() => handleQuantityChange(item.id, item.quantity - 1)}>
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="w-8 text-center"><span className="sr-only">Quantity </span>{item.quantity}</span>
                        <Button variant="outline" size="icon" className="h-11 w-11" aria-label={`One more ${item.name}`}
                          onClick={() => handleQuantityChange(item.id, item.quantity + 1)}>
                          <Plus className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-11 w-11 text-red-500 hover:text-red-600" aria-label={`Remove ${item.name}`}
                          onClick={() => handleRemoveItem(item.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="bg-turbo-card border-border">
              <CardContent className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-lg font-semibold">Total:</span>
                  <span className="text-2xl font-bold text-amber-400">{formatLei(state.total)}</span>
                </div>
                <div className="space-y-2">
                  <Button
                    className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground"
                    onClick={handleOrderSubmission}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit Order'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
      {state.items.length > 0 && (
        <OrderFooter
          primaryAction={{
            label: isSubmitting ? 'Submitting...' : 'Submit Order',
            onClick: handleOrderSubmission,
            disabled: isSubmitting
          }}
        />
      )}
    </div>
  );
};

export default Cart;
