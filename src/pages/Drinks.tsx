import { useEffect, useRef, useState } from 'react';
import { ShoppingCart } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCart } from '@/contexts/CartContext';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { StickyHeader } from '@/components/layout/StickyHeader';
import { OrderFooter } from '@/components/layout/OrderFooter';
import { NavigationSidebar } from '@/components/NavigationSidebar';
import { DrinkRow } from '@/components/drinks/DrinkRow';
import { DrinkDetailsSheet } from '@/components/drinks/DrinkDetailsSheet';
import { Snowfall } from '@/components/christmas/Snowfall';
import { useSeasonalTheme } from '@/contexts/SeasonalThemeContext';
import { useDrinksMenu } from '@/hooks/useDrinksMenu';
import { successHaptic, errorHaptic } from '@/utils/haptics';
import { drinkCartItem, drinkComboId } from '@/services/drinkCart';
import { isValidTableId, TURBO_TABLE_STORAGE_KEY } from '@/services/tableValidation';
import type { Drink } from '@/services/drinksFeed';
import { rememberMenu, pluralItems } from '@/services/menuNav';

const sectionId = (categoryId: number) => `drinks-cat-${categoryId}`;

const DrinkSkeletons = () => (
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
    {Array.from({ length: 6 }).map((_, i) => (
      <div key={i} data-testid="drink-skeleton" className="flex gap-3 rounded-lg border border-border bg-turbo-card p-3">
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-5 w-1/3" />
        </div>
        <div className="w-[104px] space-y-2">
          <Skeleton className="mx-auto h-[88px] w-[88px]" />
          <Skeleton className="h-11 w-full" />
        </div>
      </div>
    ))}
  </div>
);

/** The drinks QR is /drinks/table-N or /drinks/bar (the hookah QR is /table-N). */
const QR_TABLE = /^(table-\d{1,3}|bar)$/;

const Drinks = () => {
  const navigate = useNavigate();
  const { tableId: qrTable } = useParams();

  // Same stored shape as the hookah QR ('/table-4'), so the cart, orders and
  // the waiter button read it the same way.
  useEffect(() => {
    if (qrTable && QR_TABLE.test(qrTable)) localStorage.setItem(TURBO_TABLE_STORAGE_KEY, `/${qrTable}`);
  }, [qrTable]);

  // The cart and the order overlay send the customer back here, not to hookah.
  useEffect(() => { rememberMenu('drinks'); }, []);

  const { state, addItem, updateQuantity, getItemCount } = useCart();
  const { christmas } = useSeasonalTheme();
  const { menu, status, retry } = useDrinksMenu();
  const [openDrink, setOpenDrink] = useState<Drink | null>(null);

  // The details sheet owns a history entry (#drink-<id>), so the phone's back
  // gesture closes it instead of leaving the menu. The router's state is kept
  // in the entry; only the hash changes, so the route stays put.
  const sheetEntry = useRef(false);
  useEffect(() => {
    if (window.location.hash.startsWith('#drink-')) {
      // A reload with the sheet open: drop the stale hash.
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
    const onPop = () => {
      if (!sheetEntry.current) return;
      sheetEntry.current = false;
      setOpenDrink(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const openDetails = (drink: Drink) => {
    if (!sheetEntry.current) {
      window.history.pushState(window.history.state, '', `#drink-${drink.productId}`);
      sheetEntry.current = true;
    }
    setOpenDrink(drink);
  };
  const closeDetails = () => {
    setOpenDrink(null);
    if (sheetEntry.current) {
      sheetEntry.current = false;
      window.history.back();
    }
  };

  const cartItemCount = getItemCount();
  const quantityOf = (drink: Drink) =>
    state.items.find((item) => item.id === drinkComboId(drink.productId))?.quantity ?? 0;

  const addDrink = (drink: Drink) => {
    const tableId = localStorage.getItem(TURBO_TABLE_STORAGE_KEY);
    if (!isValidTableId(tableId)) {
      errorHaptic();
      toast({
        title: "No table selected",
        description: "Please scan your table's QR code to place an order.",
        variant: "destructive"
      });
      return;
    }
    // No toast: it covered the header. The stepper and the footer bump confirm the add.
    addItem(drinkCartItem(drink, tableId as string));
    successHaptic();
  };

  const removeDrink = (drink: Drink) => {
    updateQuantity(drinkComboId(drink.productId), quantityOf(drink) - 1);
  };

  const jumpTo = (categoryId: number) => {
    document.getElementById(sectionId(categoryId))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const categories = menu?.categories ?? [];

  return (
    <div className="min-h-screen pb-24">
      {christmas && <Snowfall />}
      <StickyHeader>
        <header className="flex items-center justify-between p-1">
          <NavigationSidebar />
          <h1 className="text-2xl font-bold tracking-wider">TURBO</h1>
          <Button variant="ghost" size="icon" className="text-turbo-text relative h-11 w-11"
            aria-label={cartItemCount > 0 ? `Cart, ${pluralItems(cartItemCount)}` : 'Cart, empty'}
            onClick={() => navigate('/cart')}>
            <ShoppingCart className="h-6 w-6" />
            {cartItemCount > 0 && (
              <span aria-hidden="true" className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                {cartItemCount}
              </span>
            )}
          </Button>
        </header>
      </StickyHeader>
      {status === 'ready' && categories.length > 0 && (
        // Sticks right under the header: StickyHeader publishes its height as
        // --sticky-header-h. The extra top padding at Christmas clears the
        // garland hanging below it.
        <nav
          aria-label="Drink categories"
          className={`sticky top-[var(--sticky-header-h,105px)] z-20 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/70 border-b border-border ${christmas ? 'pt-4' : 'pt-2'} pb-2 mt-4`}
        >
          <div className="container mx-auto px-4 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                className="shrink-0 rounded-full border border-border bg-turbo-card px-4 min-h-11 inline-flex items-center text-sm font-medium text-turbo-text hover:border-primary hover:text-primary transition-colors"
                onClick={() => jumpTo(category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>
        </nav>
      )}
      <main className="container mx-auto px-4 py-6">
        <div className="container mx-auto px-4 py-2 space-y-10">
          {status === 'loading' && (
            <section>
              <Skeleton className="h-6 w-40 mb-6" />
              <DrinkSkeletons />
            </section>
          )}
          {status === 'error' && (
            <section className="flex flex-col items-center justify-center gap-4 py-16 text-center">
              <p className="text-lg text-turbo-muted">Drinks menu unavailable — please ask the waiter.</p>
              <Button className="bg-primary hover:bg-primary/90 text-primary-foreground" onClick={retry}>
                Retry
              </Button>
            </section>
          )}
          {status === 'ready' && categories.map((category) => (
            // scroll-mt clears the sticky header + category chips.
            <section key={category.id} id={sectionId(category.id)} className="scroll-mt-[calc(var(--sticky-header-h,105px)+80px)]">
              <h2 className="text-xl font-semibold mb-6">{category.name}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {category.drinks.map((drink) => (
                  <DrinkRow
                    key={drink.productId}
                    drink={drink}
                    quantity={quantityOf(drink)}
                    onAdd={() => addDrink(drink)}
                    onRemove={() => removeDrink(drink)}
                    onOpen={() => openDetails(drink)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
      <OrderFooter />
      <DrinkDetailsSheet
        drink={openDrink}
        quantity={openDrink ? quantityOf(openDrink) : 0}
        onAdd={() => openDrink && addDrink(openDrink)}
        onRemove={() => openDrink && removeDrink(openDrink)}
        onClose={closeDetails}
      />
    </div>
  );
};

export default Drinks;
