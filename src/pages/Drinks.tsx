import { useEffect, useMemo, useRef, useState } from 'react';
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
import { CategoryTiles, pluralDrinks } from '@/components/drinks/CategoryTiles';
import { DrinkSearchField } from '@/components/drinks/DrinkSearchField';
import { CategoryPickerBar, CategorySheet } from '@/components/drinks/CategoryPicker';
import { useCategoryScrollSpy, useOnScreen, stickyHeaderHeight } from '@/hooks/useCategoryScrollSpy';
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion';
import { categoryLabel } from '@/services/categoryLabel';
import { searchDrinks } from '@/services/drinkSearch';
import { Snowfall } from '@/components/christmas/Snowfall';
import { Confetti } from '@/components/newyear/Confetti';
import { useSeasonalTheme } from '@/contexts/SeasonalThemeContext';
import { useDrinksMenu } from '@/hooks/useDrinksMenu';
import { successHaptic, errorHaptic } from '@/utils/haptics';
import { drinkCartItem, drinkComboId } from '@/services/drinkCart';
import { isValidTableId, TURBO_TABLE_STORAGE_KEY } from '@/services/tableValidation';
import type { Drink, DrinkCategory } from '@/services/drinksFeed';
import { usePopularDrinks } from '@/hooks/usePopularDrinks';
import { POPULAR_MIN_SHOWN } from '@/services/popularDrinks';
import { rememberMenu, pluralItems } from '@/services/menuNav';

const sectionId = (categoryId: number) => `drinks-cat-${categoryId}`;
/** The Popular pseudo category; feed ids are positive and Other is 0. */
const POPULAR_ID = -1;
/** The picker bar's height (44 px button + padding), for the scroll-spy band. */
const PICKER_BAR_PX = 64;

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
  const { christmas, newYear } = useSeasonalTheme();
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

  const feedCategories = menu?.categories ?? [];
  const ready = status === 'ready' && feedCategories.length > 0;

  // Popular: the stored ids still on the menu, shown (first, as a normal
  // section, tile and sheet row) only when at least 5 of them are.
  const popularIds = usePopularDrinks();
  const popular = useMemo<DrinkCategory | null>(() => {
    const byId = new Map(feedCategories.flatMap((c) => c.drinks.map((d) => [d.productId, d] as const)));
    const drinks = popularIds.flatMap((id) => byId.get(id) ?? []);
    return drinks.length >= POPULAR_MIN_SHOWN ? { id: POPULAR_ID, name: 'Popular', drinks } : null;
  }, [feedCategories, popularIds]);
  const isPopular = (drink: Drink) => !!popular?.drinks.some((d) => d.productId === drink.productId);
  const categories = useMemo(() => (popular ? [popular, ...feedCategories] : feedCategories), [popular, feedCategories]);

  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const searching = query.trim() !== '';
  const results = useMemo(() => searchDrinks(menu, query), [menu, query]);
  const clearSearch = () => {
    setQuery('');
    searchRef.current?.focus();
  };

  const reducedMotion = usePrefersReducedMotion();
  const behavior: ScrollBehavior = reducedMotion ? 'auto' : 'smooth';

  // The picker bar shows once the tiles have scrolled away under the header.
  const tilesRef = useRef<HTMLElement>(null);
  const browsing = ready && !searching;
  const tilesOnScreen = useOnScreen(tilesRef, browsing, PICKER_BAR_PX);
  const showPicker = browsing && !tilesOnScreen;

  const spiedId = useCategoryScrollSpy(
    categories.map((c) => sectionId(c.id)),
    browsing ? stickyHeaderHeight() + PICKER_BAR_PX : 0,
    browsing,
  );
  const [jumpedId, setJumpedId] = useState<number | null>(null);
  // A jump wins until the scroll-spy reports where the page actually is.
  useEffect(() => { setJumpedId(null); }, [spiedId]);
  const currentCategory =
    categories.find((c) => c.id === jumpedId)
    ?? categories.find((c) => sectionId(c.id) === spiedId)
    ?? categories[0];

  const [pickerOpen, setPickerOpen] = useState(false);

  const jumpTo = (categoryId: number) => {
    setJumpedId(categoryId);
    document.getElementById(sectionId(categoryId))?.scrollIntoView({ behavior, block: 'start' });
  };
  const toTop = () => window.scrollTo({ top: 0, behavior });
  // Focus first (inside the tap, so phones raise the keyboard), then scroll up.
  const goToSearch = () => {
    searchRef.current?.focus({ preventScroll: true });
    toTop();
  };
  // Let the sheet start closing (and the scroll lock lift) before moving the page.
  const afterSheetCloses = (fn: () => void) => {
    setPickerOpen(false);
    window.requestAnimationFrame(() => fn());
  };

  return (
    // The bottom padding clears the cart bar plus the live order card above
    // it (StickyFooter and OrderStatusTracker publish their heights).
    <div className="min-h-screen pb-[max(6rem,calc(var(--order-footer-h,0px)_+_var(--order-tracker-h,0px)_+_1rem))]">
      {christmas && <Snowfall />}
      {newYear && <Confetti />}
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
      {showPicker && currentCategory && (
        <CategoryPickerBar
          current={currentCategory}
          headerDecoration={christmas ? 'garland' : newYear ? 'strip' : null}
          onOpen={() => setPickerOpen(true)}
          onSearch={goToSearch}
        />
      )}
      <main className="container mx-auto px-4 py-6">
        <div className="py-2 space-y-10">
          {ready && (
            <div className="space-y-4">
              <DrinkSearchField ref={searchRef} value={query} onChange={setQuery} onClear={clearSearch} />
              {!searching && <CategoryTiles ref={tilesRef} categories={categories} onPick={jumpTo} />}
            </div>
          )}
          {ready && searching && (
            <section aria-label="Search">
              <p role="status" className={results.length > 0 ? 'mb-3 text-sm text-turbo-muted' : 'pt-6 text-center text-lg text-turbo-text'}>
                {results.length > 0 ? `${pluralDrinks(results.length)} found` : `No drinks match “${query.trim()}”`}
              </p>
              {results.length > 0 ? (
                <ul aria-label="Search results" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {results.map((drink) => (
                    <li key={drink.productId}>
                      <DrinkRow
                        drink={drink}
                        label={categoryLabel(drink.categoryName)}
                        popular={isPopular(drink)}
                        quantity={quantityOf(drink)}
                        onAdd={() => addDrink(drink)}
                        onRemove={() => removeDrink(drink)}
                        onOpen={() => openDetails(drink)}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 flex justify-center">
                  <Button variant="outline" className="min-h-11 px-6" onClick={clearSearch}>Clear search</Button>
                </div>
              )}
            </section>
          )}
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
          {browsing && categories.map((category) => (
            // scroll-mt clears the sticky header + the picker bar.
            <section key={category.id} id={sectionId(category.id)} aria-labelledby={`${sectionId(category.id)}-h`} className="scroll-mt-[calc(var(--sticky-header-h,105px)+76px)]">
              <h2 id={`${sectionId(category.id)}-h`} className="text-xl font-semibold mb-4">{categoryLabel(category.name)}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {category.drinks.map((drink) => (
                  <DrinkRow
                    key={drink.productId}
                    drink={drink}
                    popular={isPopular(drink)}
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
      <CategorySheet
        open={pickerOpen}
        categories={categories}
        currentId={currentCategory?.id ?? null}
        onOpenChange={setPickerOpen}
        onPick={(id) => afterSheetCloses(() => jumpTo(id))}
        onTop={() => afterSheetCloses(toTop)}
      />
      <DrinkDetailsSheet
        drink={openDrink}
        popular={openDrink ? isPopular(openDrink) : false}
        quantity={openDrink ? quantityOf(openDrink) : 0}
        onAdd={() => openDrink && addDrink(openDrink)}
        onRemove={() => openDrink && removeDrink(openDrink)}
        onClose={closeDetails}
      />
    </div>
  );
};

export default Drinks;
