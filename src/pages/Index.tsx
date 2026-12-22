import { useState, useEffect, useRef, useMemo } from 'react';
import Autoplay from 'embla-carousel-autoplay';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { Search, ShoppingCart, Trash2, Shuffle, Star } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useCart } from '@/contexts/CartContext';
import { useTable } from '@/contexts/TableContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { StickyHeader } from '@/components/layout/StickyHeader';
import { OrderFooter } from '@/components/layout/OrderFooter';
import { NavigationSidebar } from '@/components/NavigationSidebar';
import { WelcomeHeader } from '@/components/WelcomeHeader';
import { CallWaiterButton } from '@/components/CallWaiterButton';
import { RatePromptDialog } from '@/components/RatePromptDialog';
import { Snowfall } from '@/components/christmas/Snowfall';
import { useSeasonalTheme } from '@/contexts/SeasonalThemeContext';
import { successHaptic, errorHaptic } from '@/utils/haptics';
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getMenuData } from '@/services/menuService';
import { comboIdForCustom, comboIdForMix } from '@/services/comboId';
import { buildComboLabel, buildFlavorDisplayNames } from '@/services/comboDisplay';
import { DatabaseHookah, DatabaseTobaccoType, DatabaseFlavor, DatabaseRecommendedMix } from '@/types/database';
import { FavoriteButton } from '@/components/FavoriteButton';
import { addFavorite, listFavorites, removeFavorite } from '@/services/favoritesService';
import { FAVORITES_FULL_MESSAGE, FavoritesFullError, hasRoomForFavorite } from '@/services/favoriteLimit';
import { isSaveFavoriteMode } from '@/services/saveFavoriteMode';
import { SaveFavoriteBanner } from '@/components/SaveFavoriteBanner';
import type { FavoriteCombo } from '@/services/favoritesService';
import { useAuth } from '@/contexts/AuthContext';
import { ADDONS, ADDON_PRICES } from '@/services/addons';
import { isValidTableId } from '@/services/tableValidation';
import { rememberMenu } from '@/services/menuNav';
import { HookahOfTheDayCard } from '@/components/HookahOfTheDayCard';
import { hookahOfTheDayCartItem, resolveHookahOfTheDay } from '@/services/hookahOfTheDay';
import type { FeaturedHookah } from '@/types/database';
import { CommunityMixes } from '@/components/CommunityMixes';
import { useOrderFavorite } from '@/hooks/useOrderFavorite';
import type { CommunityMix } from '@/services/userMixes';

const MixSkeletons = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
    {Array.from({ length: 3 }).map((_, i) => (
      <Card key={i} className="bg-turbo-card border-border overflow-hidden">
        <CardContent className="p-0">
          <div className="p-4 flex flex-col items-center gap-2">
            <Skeleton className="w-24 h-28 rounded" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="p-4 space-y-2">
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-8 w-full" />
          </div>
        </CardContent>
      </Card>
    ))}
  </div>
);

const HookahSkeletons = () => (
  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
    {Array.from({ length: 6 }).map((_, i) => (
      <Card key={i} className="bg-turbo-card border-2 border-border">
        <CardContent className="p-4 text-center space-y-2">
          <Skeleton className="w-full h-24 rounded" />
          <Skeleton className="h-4 w-3/4 mx-auto" />
          <Skeleton className="h-5 w-1/2 mx-auto" />
        </CardContent>
      </Card>
    ))}
  </div>
);

const Index = () => {
  const navigate = useNavigate();
  const { addItem, getItemCount } = useCart();
  const location = useLocation();
  const { setTable } = useTable();
  const { user } = useAuth();
  const { christmas } = useSeasonalTheme();
  // /save-favourite: the same menu, but every "add to cart" saves a favourite.
  const saveMode = isSaveFavoriteMode(location.pathname);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [lastBuild, setLastBuild] = useState<FavoriteCombo | null>(null);
  const [selectedHookah, setSelectedHookah] = useState<string | null>(null);
  const [selectedTobaccoType, setSelectedTobaccoType] = useState<'virginia' | 'darkblend' | 'cigarleaf' | 'mix' | null>(null);
  const [tobaccoStrength, setTobaccoStrength] = useState<number>(1);
  const [selectedFlavors, setSelectedFlavors] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isRandomButtonAnimating, setIsRandomButtonAnimating] = useState(false);
  const [hookahs, setHookahs] = useState<DatabaseHookah[]>([]);
  const [tobaccoTypes, setTobaccoTypes] = useState<DatabaseTobaccoType[]>([]);
  const [flavors, setFlavors] = useState<DatabaseFlavor[]>([]);
  const [recommendedMixes, setRecommendedMixes] = useState<DatabaseRecommendedMix[]>([]);
  const [communityMixes, setCommunityMixes] = useState<CommunityMix[]>([]);
  const [featuredHookah, setFeaturedHookah] = useState<FeaturedHookah | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [addIce, setAddIce] = useState(false);
  const [icePercentage, setIcePercentage] = useState(20);
  const [selectedAddons, setSelectedAddons] = useState({
    hasLED: false,
    hasColoredWater: false,
    hasAlcohol: false,
    hasFruits: false
  });
  const [flavorPercentages, setFlavorPercentages] = useState<Record<string, number>>({});

  const step1Ref = useRef<HTMLDivElement>(null);
  const step2Ref = useRef<HTMLDivElement>(null);
  const step3Ref = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const mixAutoplay = useRef(Autoplay({ delay: 4000, stopOnInteraction: false, stopOnMouseEnter: true }));
  const [mixDialogId, setMixDialogId] = useState<string | null>(null);
  // Same object shape resolveReorder takes; memoised so the hook's callback
  // and every card's resolution are not rebuilt on each keystroke.
  const menuSnapshot = useMemo(
    () => ({ hookahs, flavors, recommendedMixes }),
    [hookahs, flavors, recommendedMixes],
  );
  const orderCommunityMix = useOrderFavorite(menuSnapshot);

  useEffect(() => {
    const loadMenuData = async () => {
      try {
        setIsLoading(true);
        const menu = await getMenuData();

        setHookahs(menu.hookahs);
        setTobaccoTypes(menu.tobaccoTypes);
        setFlavors(menu.flavors);
        setRecommendedMixes(menu.recommendedMixes);
        setCommunityMixes(menu.communityMixes ?? []);
        setFeaturedHookah(menu.hookahOfTheDay);
      } catch (error) {
        console.error('Error loading menu data:', error);
        toast({
          title: "Error loading menu",
          description: "Failed to load menu data. Please refresh the page.",
          variant: "destructive"
        });
      } finally {
        setIsLoading(false);
      }
    };

    loadMenuData();
  }, []);

  useEffect(() => {
    if (!user) return;
    listFavorites(user.uid)
      .then((favorites) => setFavoriteIds(new Set(favorites.map((f) => f.comboId))))
      // A failed favourites read must not take the menu down with it.
      .catch(() => setFavoriteIds(new Set()));
  }, [user]);

  const showFavoritesFull = () => {
    errorHaptic();
    toast({ title: 'Favourites full', description: FAVORITES_FULL_MESSAGE, variant: 'destructive' });
  };

  /**
   * Save mode's replacement for every "add to cart". An already-saved combo is
   * overwritten, not skipped: the comboId is the document id, so it stays one
   * favourite and uses no new slot, but it picks up what was just chosen - the
   * tobacco for a mix hearted from the grid, or new strength and percentages.
   */
  const saveFavoriteFromMenu = async (favorite: FavoriteCombo) => {
    if (!user) {
      toast({ title: 'Could not save', description: 'Please try again in a moment.', variant: 'destructive' });
      return;
    }
    const alreadySaved = favoriteIds.has(favorite.comboId);
    try {
      await addFavorite(user.uid, favorite);
      setFavoriteIds((prev) => new Set(prev).add(favorite.comboId));
      successHaptic();
      toast({ title: alreadySaved ? 'Updated in your favourites' : 'Saved to favourites' });
      navigate('/account');
    } catch (error) {
      if (error instanceof FavoritesFullError) {
        showFavoritesFull();
      } else {
        errorHaptic();
        toast({ title: 'Could not save', variant: 'destructive' });
      }
    }
  };

  // Create expanded flavor list with separate entries for dual-compatible flavors
  const getExpandedFlavors = () => {
    if (!selectedTobaccoType) return [];

    const MIX_TYPES: Array<'virginia' | 'darkblend'> = ['virginia', 'darkblend'];

    let baseFlavors = selectedTobaccoType === 'mix'
      ? flavors.filter(flavor => flavor.isActive && flavor.compatibleTobaccoTypes.some(t => MIX_TYPES.includes(t as 'virginia' | 'darkblend')))
      : flavors.filter(flavor => flavor.isActive && flavor.compatibleTobaccoTypes.includes(selectedTobaccoType));

    type VariantType = 'virginia' | 'darkblend' | 'cigarleaf';
    const expandedFlavors: Array<DatabaseFlavor & { variantType?: VariantType, variantId: string }> = [];

    baseFlavors.forEach(flavor => {
      if (selectedTobaccoType === 'mix') {
        // Mix: emit one variant per supported (virginia/darkblend) compat type only
        const validTypes = flavor.compatibleTobaccoTypes.filter(t =>
          MIX_TYPES.includes(t as 'virginia' | 'darkblend')
        ) as Array<'virginia' | 'darkblend'>;
        validTypes.forEach(type => {
          expandedFlavors.push({
            ...flavor,
            variantType: type,
            variantId: `${flavor.id}-${type}`
          });
        });
        return;
      }

      if (flavor.compatibleTobaccoTypes.length > 1) {
        expandedFlavors.push({
          ...flavor,
          variantType: selectedTobaccoType as VariantType,
          variantId: `${flavor.id}-${selectedTobaccoType}`
        });
      } else {
        expandedFlavors.push({
          ...flavor,
          variantType: flavor.compatibleTobaccoTypes[0] as VariantType,
          variantId: flavor.id
        });
      }
    });

    return expandedFlavors;
  };

  const currentFlavors = getExpandedFlavors();

  // Resolved rather than read straight from state: the pointer can name a
  // hookah that has since been deleted or switched off, and neither should
  // render. See src/services/hookahOfTheDay.ts.
  const hookahOfTheDay = resolveHookahOfTheDay(hookahs, featuredHookah);

  // Ordered like a recommended mix, straight into the cart - not by selecting
  // the hookah in the builder, which left the customer to rebuild a recipe
  // that only exists as promo text. See hookahOfTheDayCartItem.
  const orderHookahOfTheDay = () => {
    if (!hookahOfTheDay) return;
    const tableId = localStorage.getItem('turbo-table');

    if (!isValidTableId(tableId)) {
      errorHaptic();
      toast({
        title: "No table selected",
        description: "Please scan your table's QR code to place an order.",
        variant: "destructive"
      });
      return;
    }

    const item = hookahOfTheDayCartItem(
      hookahOfTheDay, getHookahTobaccoType(hookahOfTheDay.hookah.name), tableId,
    );
    addItem(item);
    successHaptic();
    toast({
      title: "Added to cart",
      description: `${item.name} has been added to your cart!`,
    });
  };

  const filteredFlavors = currentFlavors.filter(flavor =>
    flavor.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleFlavorSelect = (variantId: string) => {
    if (selectedFlavors.includes(variantId)) {
      setSelectedFlavors(prev => prev.filter(id => id !== variantId));
    } else if (selectedFlavors.length < 3) {
      setSelectedFlavors(prev => [...prev, variantId]);
    } else {
      toast({
        title: "Maximum flavors reached",
        description: "You can select up to 3 flavors only.",
      });
    }
  };

  const addMixToCart = (mixId: string) => {
    // No table needed: nothing is ordered in save mode.
    if (saveMode) {
      setMixDialogId(mixId);
      return;
    }
    const tableId = localStorage.getItem('turbo-table');

    if (!isValidTableId(tableId)) {
      errorHaptic();
      toast({
        title: "No table selected",
        description: "Please scan your table's QR code to place an order.",
        variant: "destructive"
      });
      return;
    }

    setMixDialogId(mixId);
  };

  const toggleMixFavorite = async (mix: DatabaseRecommendedMix) => {
    if (!user) return;
    const comboId = comboIdForMix(mix.id);
    const wasFavorite = favoriteIds.has(comboId);

    // The heart stays tappable at the limit so this message can be seen.
    if (!wasFavorite && !hasRoomForFavorite(favoriteIds.size)) {
      showFavoritesFull();
      return;
    }

    // Functional updates throughout, including the rollback below: two
    // hearts tapped inside the same render frame each start from their own
    // stale `favoriteIds` closure, so composing onto `prev` (rather than
    // this render's snapshot) is what lets both toggles survive together.
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (wasFavorite) next.delete(comboId); else next.add(comboId);
      return next;
    });

    try {
      if (wasFavorite) {
        await removeFavorite(user.uid, comboId);
      } else {
        await addFavorite(user.uid, {
          comboId, label: mix.name, kind: 'mix', mixId: mix.id,
        });
      }
    } catch (error) {
      // Put the optimistic change back, without clobbering any other
      // concurrent toggle that has landed in the meantime.
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasFavorite) next.add(comboId); else next.delete(comboId);
        return next;
      });
      if (error instanceof FavoritesFullError) {
        showFavoritesFull();
      } else {
        toast({ title: 'Could not update favourites', variant: 'destructive' });
      }
    }
  };

  const confirmMixToCart = (category: 'virginia' | 'darkblend' | 'mix') => {
    const mix = recommendedMixes.find(m => m.id === mixDialogId);
    const tableId = localStorage.getItem('turbo-table');
    setMixDialogId(null);
    if (!mix) return;

    if (saveMode) {
      // The tobacco chosen here is stored, so "order again" restores this
      // exact version rather than resolveMixCategory's fallback.
      void saveFavoriteFromMenu({
        comboId: comboIdForMix(mix.id), label: mix.name, kind: 'mix', mixId: mix.id, tobaccoType: category,
      });
      return;
    }
    if (!tableId) return;

    const categoryLabels = { virginia: 'Virginia', darkblend: 'Darkblend', mix: 'Mix' };
    const comboId = comboIdForMix(mix.id);

    addItem({
      id: `mix-${mix.id}-${category}`,
      type: 'mix',
      name: `${mix.name} (${categoryLabels[category]})`,
      price: mix.price,
      image: mix.mainImage,
      comboId,
      // Without the category, matching the favourite for this same comboId.
      // `name` carries it; the combo id deliberately does not, so filing a
      // rating under `name` would rewrite the label on every re-order.
      comboLabel: mix.name,
      mixId: mix.id,
      tobaccoType: category,
      table: tableId
    });

    successHaptic();

    toast({
      title: "Added to cart",
      description: `${mix.name} (${categoryLabels[category]}) has been added to your cart!`,
    });

    // toggleMixFavorite (the heart on a mix card) is tapped outside any
    // category context, so a mix favourited straight from the grid has no
    // tobaccoType to store - resolveMixCategory falls back to 'mix' for it
    // (reorderService.ts). Ordering it here is the first moment a category
    // IS known, so if it's already favourited, record the category actually
    // ordered: "order again" then restores this exact blend instead of
    // silently substituting the fallback. Fire-and-forget - the order above
    // has already succeeded and must not be undone by this failing.
    if (user && favoriteIds.has(comboId)) {
      addFavorite(user.uid, {
        comboId, label: mix.name, kind: 'mix', mixId: mix.id, tobaccoType: category,
      }).catch(() => {});
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectRandomFlavors = () => {
    if (!selectedTobaccoType) {
      toast({
        title: "Select tobacco type first",
        description: "Please select a tobacco type before generating random flavors.",
      });
      return;
    }
    
    setIsRandomButtonAnimating(true);
    
    // Get expanded flavors list
    const availableFlavors = currentFlavors;
    
    const shuffled = [...availableFlavors].sort(() => 0.5 - Math.random());
    const randomThree = shuffled.slice(0, Math.min(3, shuffled.length)).map(flavor => flavor.variantId);
    setSelectedFlavors(randomThree);
    
    setTimeout(() => setIsRandomButtonAnimating(false), 300);
  };

  useEffect(() => {
    setSelectedFlavors([]);
    setSearchTerm('');
  }, [selectedTobaccoType]);

  useEffect(() => {
    if (selectedTobaccoType === 'virginia') {
      setTobaccoStrength(3);
    } else if (selectedTobaccoType === 'darkblend') {
      setTobaccoStrength(8);
    } else if (selectedTobaccoType === 'cigarleaf') {
      setTobaccoStrength(9);
    } else if (selectedTobaccoType === 'mix') {
      setTobaccoStrength(5);
    }
  }, [selectedTobaccoType]);

  const FLAVOR_MIN = 10;

  const getFlavorMax = (variantId: string) => {
    const flavor = currentFlavors.find(f => f.variantId === variantId);
    return flavor?.name.toLowerCase().includes('ice') ? 40 : 70;
  };

  const snap10 = (n: number) => Math.round(n / 10) * 10;

  const flavorBudget = addIce ? 100 - icePercentage : 100;

  useEffect(() => {
    if (selectedFlavors.length === 0) {
      setFlavorPercentages({});
      return;
    }
    // Default split (multiples of 10) over 100: 1→100, 2→50/50, 3→40/30/30
    const defaults: Record<number, number[]> = {
      1: [100],
      2: [50, 50],
      3: [40, 30, 30],
    };
    const split = defaults[selectedFlavors.length] ?? [];
    const next: Record<string, number> = {};
    let assigned = 0;
    selectedFlavors.forEach((id, i) => {
      if (i === selectedFlavors.length - 1) {
        next[id] = Math.max(FLAVOR_MIN, flavorBudget - assigned);
      } else {
        const scaled = snap10((split[i] ?? FLAVOR_MIN) * flavorBudget / 100);
        const clamped = Math.max(FLAVOR_MIN, Math.min(getFlavorMax(id), scaled));
        next[id] = clamped;
        assigned += clamped;
      }
    });
    setFlavorPercentages(next);
  }, [selectedFlavors]);

  useEffect(() => {
    if (selectedFlavors.length === 0) return;
    const currentSum = selectedFlavors.reduce((s, id) => s + (flavorPercentages[id] ?? FLAVOR_MIN), 0);
    if (currentSum === flavorBudget) return;
    const next: Record<string, number> = {};
    let assigned = 0;
    selectedFlavors.forEach((id, i) => {
      if (i === selectedFlavors.length - 1) {
        next[id] = Math.max(FLAVOR_MIN, flavorBudget - assigned);
      } else {
        const proportion = currentSum > 0 ? (flavorPercentages[id] ?? FLAVOR_MIN) / currentSum : 1 / selectedFlavors.length;
        const scaled = snap10(proportion * flavorBudget);
        const clamped = Math.max(FLAVOR_MIN, Math.min(getFlavorMax(id), scaled));
        next[id] = clamped;
        assigned += clamped;
      }
    });
    setFlavorPercentages(next);
  }, [addIce, icePercentage]);

  const handlePercentageChange = (changedId: string, newValue: number) => {
    const others = selectedFlavors.filter(id => id !== changedId);
    if (others.length === 0) return;

    const othersMinTotal = others.length * FLAVOR_MIN;
    const othersMaxTotal = others.reduce((sum, id) => sum + getFlavorMax(id), 0);
    const clampedNew = Math.max(
      FLAVOR_MIN,
      flavorBudget - othersMaxTotal,
      Math.min(getFlavorMax(changedId), flavorBudget - othersMinTotal, snap10(newValue))
    );

    const remainingForOthers = flavorBudget - clampedNew;
    const currentOthersSum = others.reduce((sum, id) => sum + (flavorPercentages[id] ?? FLAVOR_MIN), 0);

    const next: Record<string, number> = { [changedId]: clampedNew };
    let assigned = 0;
    others.forEach((id, i) => {
      if (i === others.length - 1) {
        next[id] = Math.max(FLAVOR_MIN, Math.min(getFlavorMax(id), remainingForOthers - assigned));
      } else {
        const proportion = currentOthersSum > 0 ? (flavorPercentages[id] ?? FLAVOR_MIN) / currentOthersSum : 1 / others.length;
        const raw = proportion * remainingForOthers;
        const snapped = snap10(raw);
        const clamped = Math.max(FLAVOR_MIN, Math.min(getFlavorMax(id), snapped));
        next[id] = clamped;
        assigned += clamped;
      }
    });

    setFlavorPercentages(next);
  };

  const getStrengthLabel = (strength: number): string => {
    if (strength <= 2) return 'Very Mild';
    if (strength <= 4) return 'Mild';
    if (strength <= 6) return 'Medium';
    if (strength <= 8) return 'Strong';
    return 'Very Strong';
  };

  // Plain name in client UI — tobacco variant shows only as the badge on the flavor card
  const formatFlavorLabel = (flavor: ReturnType<typeof getExpandedFlavors>[number]) => flavor.name;

  const resolveFinalTobaccoType = (): 'virginia' | 'darkblend' | 'cigarleaf' | 'mix' | null => {
    return selectedTobaccoType;
  };

  const requestAddToCart = () => {
    const tableId = localStorage.getItem('turbo-table');
    if (!saveMode && !isValidTableId(tableId)) {
      errorHaptic();
      toast({
        title: "No table selected",
        description: "Please scan your table's QR code to place an order.",
        variant: "destructive"
      });
      return;
    }

    if (!selectedHookah || !selectedTobaccoType || selectedFlavors.length === 0) {
      errorHaptic();
      toast({
        title: "Incomplete selection",
        description: "Please select a hookah, tobacco type, and at least one flavor.",
      });
      return;
    }

    if (selectedTobaccoType === 'mix') {
      const hasDB = selectedFlavors.some(id => id.endsWith('-darkblend'));
      const hasV = selectedFlavors.some(id => id.endsWith('-virginia'));
      if (!hasDB || !hasV) {
        errorHaptic();
        toast({
          title: "Mix requires both types",
          description: "Pick at least 1 Darkblend and 1 Virginia flavor for a Mix hookah.",
          variant: "destructive"
        });
        return;
      }
    }

    finalizeAddToCart(addIce);
  };

  const finalizeAddToCart = (withIce: boolean) => {
    const tableId = localStorage.getItem('turbo-table');
    const selectedHookahData = hookahs.find(h => h.id === selectedHookah);
    if (!selectedHookahData || !selectedTobaccoType || (!saveMode && !tableId)) return;

    const finalTobaccoType = resolveFinalTobaccoType() ?? selectedTobaccoType;

    // Shared with reorderService.ts's resolveCustom via comboDisplay.ts, so a
    // re-ordered favourite's flavours and comboLabel can never drift from
    // what a fresh build of the same combo produces here.
    const flavorDisplayEntries = selectedFlavors
      .map(variantId => {
        const flavor = currentFlavors.find(f => f.variantId === variantId);
        if (!flavor) return null;
        return { name: flavor.name, variantType: flavor.variantType, percentage: flavorPercentages[variantId] };
      })
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
    const selectedFlavorNames = buildFlavorDisplayNames(
      flavorDisplayEntries, finalTobaccoType, withIce, icePercentage,
    );

    // `{flavorDocId}:{variantType}` rather than the UI's variantId, which is a
    // bare id for single-compatibility flavours and `{id}-{type}` for
    // multi-compatibility ones. That shape flips when an admin edits a
    // flavour's compatible types, which would orphan favourites keyed on it.
    // Built alongside flavorIds so flavorPercentages can be re-keyed the same
    // way below - see the favourite's flavorPercentages comment.
    const flavorIdByVariantId: Record<string, string> = {};
    const flavorIds = selectedFlavors
      .map(variantId => currentFlavors.find(f => f.variantId === variantId))
      .filter((f): f is NonNullable<typeof f> => Boolean(f))
      .map(f => {
        const flavorId = `${f.id}:${f.variantType ?? finalTobaccoType}`;
        flavorIdByVariantId[f.variantId] = flavorId;
        return flavorId;
      });

    // Canonical shape: `{flavorDocId}:{variantType}`, matching flavorIds -
    // not the UI's variantId, which is a bare id for single-compatibility
    // flavours and `{id}-{type}` for multi-compatibility ones and flips
    // shape whenever an admin edits a flavour's compatible tobacco types
    // (comboId.ts:32-38). That would silently orphan a saved percentage
    // split on re-order, so both the favourite AND the cart item below use
    // this stable key - reorderService.ts's resolveCustom re-keys the same
    // way, so a re-ordered item's flavorPercentages is shaped identically to
    // a freshly-built one, not just its comboLabel.
    const favoriteFlavorPercentages = selectedFlavors.length >= 2
      ? Object.fromEntries(
          Object.entries(flavorPercentages).map(([variantId, pct]) => [
            flavorIdByVariantId[variantId] ?? variantId,
            pct,
          ]),
        )
      : undefined;

    // The same object the "Save this combo?" prompt offers after ordering, and
    // what save mode stores directly.
    const favorite: FavoriteCombo = {
      comboId: comboIdForCustom(selectedHookahData.id, finalTobaccoType, flavorIds),
      label: buildComboLabel(selectedHookahData.name, selectedFlavorNames),
      kind: 'custom',
      hookahId: selectedHookahData.id,
      tobaccoType: finalTobaccoType,
      flavorIds,
      tobaccoStrength,
      flavorPercentages: favoriteFlavorPercentages,
      withIce,
      hasLED: selectedAddons.hasLED,
      hasColoredWater: selectedAddons.hasColoredWater,
      hasAlcohol: selectedAddons.hasAlcohol,
      hasFruits: selectedAddons.hasFruits,
    };

    if (saveMode) {
      void saveFavoriteFromMenu(favorite);
      return;
    }
    if (!tableId) return;

    let totalPrice = selectedHookahData.price || 0;
    if (selectedAddons.hasLED) totalPrice += ADDON_PRICES.hasLED;
    if (selectedAddons.hasColoredWater) totalPrice += ADDON_PRICES.hasColoredWater;
    if (selectedAddons.hasFruits) totalPrice += ADDON_PRICES.hasFruits;
    if (selectedAddons.hasAlcohol) totalPrice += ADDON_PRICES.hasAlcohol;

    addItem({
      id: `custom-${Date.now()}`,
      type: 'custom',
      name: 'Custom Mix',
      price: totalPrice,
      image: selectedHookahData.image,
      comboId: comboIdForCustom(selectedHookahData.id, finalTobaccoType, flavorIds),
      // `name` is the literal 'Custom Mix' for every build, so the rating needs
      // its own label. Same builder (comboDisplay.ts) as the favourite below
      // and as reorderService.ts's resolveCustom, so all three always agree
      // for one comboId.
      comboLabel: buildComboLabel(selectedHookahData.name, selectedFlavorNames),
      hookahId: selectedHookahData.id,
      flavorIds,
      hookah: selectedHookahData.name,
      tobaccoType: finalTobaccoType,
      tobaccoStrength: tobaccoStrength,
      flavors: selectedFlavorNames,
      flavorPercentages: favoriteFlavorPercentages,
      table: tableId,
      hasLED: selectedAddons.hasLED,
      hasColoredWater: selectedAddons.hasColoredWater,
      hasAlcohol: selectedAddons.hasAlcohol,
      hasFruits: selectedAddons.hasFruits
    });

    // Offered rather than automatic: not every build is worth keeping, and a
    // favourites list that fills itself is noise.
    setLastBuild(favorite);

    successHaptic();
    toast({
      title: "Added to cart",
      description: withIce ? "Custom mix with ice added to your cart!" : "Custom mix has been added to your cart!",
    });

    setSelectedHookah(null);
    setSelectedTobaccoType(null);
    setSelectedFlavors([]);
    setFlavorPercentages({});

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToCart = () => {
    navigate('/cart');
  };

  const cartItemCount = getItemCount();

  const clearSelections = () => {
    setSelectedFlavors([]);
  };
  
  useEffect(() => {
    rememberMenu('hookah');
    if (location.pathname.includes('table-') || location.pathname.includes('bar')) {
      setTable(location.pathname);
      localStorage.setItem('turbo-table', location.pathname);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (selectedHookah && step2Ref.current) {
      step2Ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [selectedHookah]);

  const getHookahTobaccoType = (hookahName: string): 'virginia' | 'darkblend' | 'cigarleaf' | 'mix' | null => {
    const n = hookahName.toLowerCase();
    if (n.includes('cigar')) return 'cigarleaf';
    if (n.includes('mix')) return 'mix';
    if (n.includes('virginia')) return 'virginia';
    if (n.includes('darkblend')) return 'darkblend';
    return null;
  };

  const getHookahTypeBorder = (type: 'virginia' | 'darkblend' | 'cigarleaf' | 'mix' | null) => {
    // Return only the border color (width is controlled on selection)
    if (type === 'virginia') return 'border-emerald-500';
    if (type === 'mix') return 'border-yellow-500';
    if (type === 'darkblend') return 'border-rose-500';
    if (type === 'cigarleaf') return 'border-zinc-100';
    return 'border-border';
  };

  useEffect(() => {
    if (selectedHookah) {
      const selectedHookahData = hookahs.find(h => h.id === selectedHookah);
      if (selectedHookahData) {
        const hookahTobaccoType = getHookahTobaccoType(selectedHookahData.name);
        if (hookahTobaccoType && hookahTobaccoType !== selectedTobaccoType) {
          setSelectedTobaccoType(hookahTobaccoType);
        }
      }
    }
  }, [selectedHookah]);

  // No full-page loading gate: the shell, hero and section headings paint
  // immediately and only the data-driven sections show skeletons. This keeps
  // LCP off the Firestore round trip.
  return (
    // The bottom padding clears the cart bar, or the live order card
    // (OrderStatusTracker publishes --order-tracker-h) when that is taller.
    <div className="min-h-screen pb-[max(6rem,calc(var(--order-tracker-h,0px)_+_1rem))]">
      {christmas && <Snowfall />}
      <StickyHeader>
        <header className="flex items-center justify-between p-1">
          <NavigationSidebar />
          <h1 className="text-2xl font-bold tracking-wider">TURBO</h1>
          {saveMode ? (
            // Keeps the title centred where the cart button would be.
            <div className="w-10" />
          ) : (
            <Button variant="ghost" size="icon" className="text-turbo-text relative" onClick={navigateToCart}>
              <ShoppingCart className="h-6 w-6" />
              {cartItemCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                  {cartItemCount}
                </span>
              )}
            </Button>
          )}
        </header>
      </StickyHeader>
      <main className="container mx-auto px-4 py-6">
        <div className="container mx-auto px-4 py-6 space-y-8">
          {saveMode && <SaveFavoriteBanner onCancel={() => navigate('/account')} />}
          <section>
            <WelcomeHeader />
            {!saveMode && <CallWaiterButton />}
          </section>
          {/* Its button orders; save mode orders nothing. */}
          {!saveMode && hookahOfTheDay && (
            <section>
              <HookahOfTheDayCard resolved={hookahOfTheDay} onOrder={orderHookahOfTheDay} />
            </section>
          )}
          <section>
            <h2 className="text-xl font-semibold mb-6">Recommended Mixes</h2>
            {isLoading ? <MixSkeletons /> : (
            <Carousel
              opts={{ align: 'start', loop: true }}
              plugins={[mixAutoplay.current as unknown as never]}
              className="w-full"
            >
              <CarouselContent>
                {recommendedMixes.map((mix) => (
                  <CarouselItem key={mix.id} className="basis-full md:basis-1/2 lg:basis-1/3">
                    <Card className="bg-turbo-card border-border overflow-hidden h-full">
                      <CardContent className="p-0">
                        <div className={`${mix.bgColor} p-4 text-center relative`}>
                          <div className="absolute right-2 top-2 z-10">
                            <FavoriteButton
                              label={mix.name}
                              isFavorite={favoriteIds.has(comboIdForMix(mix.id))}
                              onToggle={() => toggleMixFavorite(mix)}
                              disabled={!user}
                            />
                          </div>
                          <img
                            src={mix.mainImage}
                            alt={mix.name}
                            width={96}
                            height={112}
                            decoding="async"
                            className="w-24 h-28 object-cover mx-auto rounded"
                          />
                          <h3 className="text-white font-semibold mt-2">{mix.name}</h3>

                          <div className="flex justify-center gap-1 mt-2">
                            {mix.flavorImages.map((flavor, index) => (
                              <img
                                key={index}
                                src={flavor}
                                alt="flavor"
                                width={24}
                                height={24}
                                loading="lazy"
                                decoding="async"
                                className="w-6 h-6 rounded-full object-cover"
                              />
                            ))}
                          </div>
                        </div>

                        <div className="p-4 space-y-2">
                          {mix.promoText && (
                            <div className="bg-primary-100 text-secondary-800 p-2 rounded-md text-xs mb-2">
                              {mix.promoText}
                            </div>
                          )}
                          <div className="flex justify-between items-center">
                            <span className="text-lg font-bold text-turbo-text">{`${mix.price} Lei`}</span>
                            <span className="text-sm text-turbo-muted">Category</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-turbo-muted">{mix.category}</span>
                            <Button
                              size="sm"
                              className="bg-amber-600 hover:bg-amber-700 text-white"
                              onClick={() => addMixToCart(mix.id)}
                            >
                              {saveMode ? 'Save' : 'Add'}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="hidden md:flex" />
              <CarouselNext className="hidden md:flex" />
            </Carousel>
            )}
          </section>
          {!isLoading && (
            <CommunityMixes
              mixes={communityMixes}
              menu={menuSnapshot}
              onAdd={saveMode ? (favorite) => { void saveFavoriteFromMenu(favorite); } : orderCommunityMix}
              actionLabel={saveMode ? 'Save' : 'Add'}
            />
          )}
          <section ref={step1Ref}>
            <h2 className="text-xl font-semibold mb-6">Step 1: Choose Hookah</h2>
            {isLoading ? <HookahSkeletons /> : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {hookahs.map((hookah) => (
                <Card
                  key={hookah.id}
                  className={`bg-turbo-card border ${getHookahTypeBorder(getHookahTobaccoType(hookah.name))} cursor-pointer transition-all ${
                    selectedHookah === hookah.id ? 'border-4' : 'border-2'
                  } ${hookahOfTheDay?.hookah.id === hookah.id ? 'ring-2 ring-amber-400' : ''}`}
                  onClick={() => setSelectedHookah(hookah.id)}
                >
                  <CardContent className="p-4 text-center">
                    {hookahOfTheDay?.hookah.id === hookah.id && (
                      <p className="mb-1 flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                        <Star className="h-3 w-3 fill-current" />
                        Today
                      </p>
                    )}
                    <img
                      src={hookah.image}
                      alt={hookah.name}
                      height={96}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-24 object-cover mx-auto mb-2 rounded"
                    />
                    <h3 className="text-sm font-medium text-turbo-text mb-1">{hookah.name}</h3>
                    <p className="text-lg font-bold text-amber-400">{`${hookah.price} Lei`}</p>
                    {(hookah.hasLED || hookah.hasColoredWater || hookah.hasAlcohol || hookah.hasFruits) && (
                      <div className="mt-2 flex flex-wrap gap-1 justify-center">
                        {hookah.hasLED && (
                          <span className="text-xs bg-purple-500/20 text-purple-400 px-1.5 py-0.5 rounded">LED</span>
                        )}
                        {hookah.hasColoredWater && (
                          <span className="text-xs bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded">Color</span>
                        )}
                        {hookah.hasAlcohol && (
                          <span className="text-xs bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded">Alcohol</span>
                        )}
                        {hookah.hasFruits && (
                          <span className="text-xs bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded">Fruits</span>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
            )}
          </section>

          {selectedHookah && (
            <section className="mt-8">
              <h2 className="text-xl font-semibold mb-6">Customize Your Hookah</h2>
              <Card className="bg-turbo-card border-border">
                <CardContent className="p-6">
                  <h3 className="font-medium mb-4 text-turbo-text">Select Add-ons (Optional)</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[...ADDONS].sort((a, b) => b.price - a.price).map((addon) => (
                      <Card
                        key={addon.key}
                        className={`bg-turbo-card border-border cursor-pointer transition-all overflow-hidden ${
                          selectedAddons[addon.key] ? 'ring-2 ring-primary' : ''
                        }`}
                        onClick={() => setSelectedAddons(prev => ({ ...prev, [addon.key]: !prev[addon.key] }))}
                      >
                        <CardContent className="p-0">
                          <div className="relative aspect-square w-full overflow-hidden">
                            <img
                              src={addon.image}
                              alt={addon.label}
                              width={400}
                              height={400}
                              loading="lazy"
                              decoding="async"
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                            {selectedAddons[addon.key] && (
                              <div className="absolute top-2 right-2 w-6 h-6 bg-primary rounded-full flex items-center justify-center shadow-lg z-20">
                                <span className="text-primary-foreground text-sm font-bold">✓</span>
                              </div>
                            )}
                          </div>
                          <div className="px-2 py-2 flex flex-col items-center text-center">
                            <h3 className="text-xs font-semibold text-turbo-text">{addon.label}</h3>
                            <span className="text-xs text-amber-400 font-bold">{`+${addon.price} Lei`}</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </section>
          )}
          
          {selectedHookah && selectedTobaccoType && (
            <section>
              <h2 className="text-xl font-semibold mb-6">Step 2: Tobacco Strength</h2>
              <Card className="bg-turbo-card border-border">
                <CardContent className="p-6">
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">{`Strength: ${tobaccoStrength}`}</span>
                      <span className="text-sm font-medium text-primary">{getStrengthLabel(tobaccoStrength)}</span>
                    </div>
                    
                    <Slider
                      value={[tobaccoStrength]}
                      min={selectedTobaccoType === 'mix' ? 3 : (tobaccoTypes.find(t => t.type === selectedTobaccoType)?.strengthRange.min || 1)}
                      max={selectedTobaccoType === 'mix' ? 7 : (tobaccoTypes.find(t => t.type === selectedTobaccoType)?.strengthRange.max || 5)}
                      step={1}
                      onValueChange={(value) => setTobaccoStrength(value[0])}
                      className="w-full"
                    />
                    
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Mild</span>
                      <span>Strong</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </section>
          )}
          
          <section ref={step3Ref}>
            <h2 className="text-xl font-semibold mb-4">Step 3: Choose up to three flavors</h2>
            
            {selectedTobaccoType ? (
              <>
                <div className="relative mb-6">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-turbo-muted h-4 w-4" />
                  <Input
                    placeholder="Search for flavors here..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 bg-muted border-border text-turbo-text placeholder:text-turbo-muted"
                  />
                </div>

                {selectedFlavors.length > 0 ? (
                  <div className="mb-4 flex flex-wrap items-center gap-3">
                    <p className="text-sm text-turbo-muted">
                      <span>{`Selected flavors: ${selectedFlavors.length}/3`}</span>
                      <span className="ml-2 text-turbo-text font-medium">
                        {selectedFlavors
                          .map(variantId => {
                            const flavor = currentFlavors.find(f => f.variantId === variantId);
                            if (!flavor) return null;
                            return formatFlavorLabel(flavor);
                          })
                          .filter(Boolean)
                          .join(', ')
                        }
                      </span>
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={clearSelections}
                      className="flex items-center gap-1 text-xs"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear All
                    </Button>
                  </div>
                ) : (
                  <div className="mb-4 flex flex-wrap items-center gap-3">
                    <p className="text-sm text-turbo-muted">Selected flavors: 0/3</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={clearSelections}
                      disabled
                      className="flex items-center gap-1 text-xs"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear All
                    </Button>
                  </div>
                )}

                <div className="mb-4 flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={selectRandomFlavors}
                    className={`flex items-center gap-1 transition-transform duration-300 ${
                      isRandomButtonAnimating ? 'animate-pop' : ''
                    }`}
                  >
                    <Shuffle className="h-4 w-4" />
                    Random Mix
                  </Button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {filteredFlavors
                    .map((flavor) => {
                      const displayName = formatFlavorLabel(flavor);
                      const showVariantBadge = selectedTobaccoType === 'mix' && !!flavor.variantType;
                      
                      return (
                        <Card 
                          key={flavor.variantId} 
                          className={`bg-turbo-card border-border cursor-pointer transition-all ${
                            selectedFlavors.includes(flavor.variantId) ? 'ring-2 ring-primary' : ''
                          }`}
                          onClick={() => handleFlavorSelect(flavor.variantId)}
                        >
                          <CardContent className="p-4 text-center">
                            <div className="relative aspect-square w-full h-full min-h-[96px] min-w-[96px] p-1 overflow-hidden rounded shadow mx-auto mb-2">
                              <div
                                className="absolute inset-0 bg-center bg-cover rounded"
                                style={{ backgroundImage: `url(${flavor.image})`, filter: 'brightness(0.6)' }}
                              />
                              <div className="relative z-10 flex flex-col items-center justify-end h-full w-full p-1">
                                <div className="w-full bg-black/60 rounded px-2 py-1 flex flex-col items-center">
                                  <h3 className="text-xs font-semibold text-white mb-1 truncate w-full">{displayName}</h3>
                                  {showVariantBadge && flavor.variantType && (
                                    <div className="flex gap-1 mb-1">
                                      <span className={`text-[9px] px-1.5 py-0.5 text-white rounded font-semibold ${
                                        flavor.variantType === 'virginia' ? 'bg-amber-500/80' : 'bg-purple-500/80'
                                      }`}>
                                        {flavor.variantType.toUpperCase()}
                                      </span>
                                    </div>
                                  )}
                                  <div className="w-4 h-4 bg-primary rounded-full opacity-70 mb-1" />
                                  {selectedFlavors.includes(flavor.variantId) && (
                                    <div className="absolute top-2 right-2 w-6 h-6 bg-primary rounded-full flex items-center justify-center shadow-lg">
                                      <span className="text-primary-foreground text-sm font-bold">
                                        {selectedFlavors.indexOf(flavor.variantId) + 1}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                </div>
              </>
            ) : (
              <div className="py-6 text-center bg-muted/30 rounded-lg">
                <p className="text-turbo-muted">Please select a tobacco type first</p>
              </div>
            )}
          </section>

          {(selectedHookah || selectedTobaccoType || selectedFlavors.length > 0) && (
            <section className="mt-8" ref={summaryRef}>
              <Card className="bg-turbo-card border-border">
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold mb-4">Your Selection</h3>
                  {selectedHookah && (
                    <p className="text-turbo-muted mb-2">
                      {`Hookah: ${hookahs.find(h => h.id === selectedHookah)?.name}`}
                    </p>
                  )}
                  {selectedTobaccoType && (
                    <>
                      <p className="text-turbo-muted mb-2">
                        {`Tobacco: ${tobaccoTypes.find(t => t.id === selectedTobaccoType)?.name}`}
                      </p>
                      <p className="text-turbo-muted mb-2">
                        {`Strength: ${tobaccoStrength} - ${getStrengthLabel(tobaccoStrength)}`}
                      </p>
                    </>
                  )}
                  {selectedFlavors.length > 0 && (
                    <div className="mb-4">
                      {selectedFlavors.length >= 2 || addIce ? (
                        <div className="space-y-4">
                          {selectedFlavors.map(variantId => {
                            const flavor = currentFlavors.find(f => f.variantId === variantId);
                            if (!flavor) return null;
                            const label = formatFlavorLabel(flavor);
                            const pct = flavorPercentages[variantId] ?? FLAVOR_MIN;
                            return (
                              <div key={variantId}>
                                <div className="flex justify-between mb-1">
                                  <span className="text-turbo-muted text-sm">{label}</span>
                                  <span className="text-primary font-semibold text-sm">{`${pct}%`}</span>
                                </div>
                                <Slider
                                  value={[pct]}
                                  min={FLAVOR_MIN}
                                  max={getFlavorMax(variantId)}
                                  step={10}
                                  onValueChange={([val]) => handlePercentageChange(variantId, val)}
                                  className="w-full"
                                />
                              </div>
                            );
                          })}
                          {addIce && (
                            <div className="flex justify-between">
                              <span className="text-turbo-muted text-sm">Ice</span>
                              <span className="text-primary font-semibold text-sm">{`${icePercentage}%`}</span>
                            </div>
                          )}
                          <div className="flex justify-between pt-2 border-t border-border">
                            <span className="text-turbo-muted text-sm">Total</span>
                            <span className="text-white font-bold text-sm">
                              {`${selectedFlavors.reduce((sum, id) => sum + (flavorPercentages[id] ?? 0), 0) + (addIce ? icePercentage : 0)}%`}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-turbo-muted">
                          {`Flavors: ${selectedFlavors.map(variantId => {
                            const flavor = currentFlavors.find(f => f.variantId === variantId);
                            if (!flavor) return '';
                            return formatFlavorLabel(flavor);
                          }).join(', ')}`}
                        </p>
                      )}
                    </div>
                  )}
                  {selectedTobaccoType === 'mix' && selectedFlavors.length > 0 && (() => {
                    const hasDB = selectedFlavors.some(id => id.endsWith('-darkblend'));
                    const hasV = selectedFlavors.some(id => id.endsWith('-virginia'));
                    if (hasDB && hasV) return null;
                    const missing = !hasDB ? 'Darkblend' : 'Virginia';
                    return (
                      <div className="mb-3 p-3 rounded-md border border-yellow-500/40 bg-yellow-500/10 text-xs text-yellow-200">
                        {`Mix needs both Darkblend and Virginia. Add at least 1 ${missing} flavor.`}
                      </div>
                    );
                  })()}
                  <div className="mb-3 p-3 rounded-md border border-border bg-muted/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-turbo-text">Add Ice</span>
                        <span className="text-xs text-turbo-muted">Refreshing chill on top of your mix</span>
                      </div>
                      <Switch checked={addIce} onCheckedChange={setAddIce} />
                    </div>
                    {addIce && (
                      <div>
                        <div className="flex justify-between mb-1">
                          <span className="text-xs text-turbo-muted">Ice amount</span>
                          <span className="text-xs text-primary font-semibold">{`${icePercentage}%`}</span>
                        </div>
                        <Slider
                          value={[icePercentage]}
                          min={10}
                          max={40}
                          step={10}
                          onValueChange={([val]) => setIcePercentage(val)}
                          className="w-full"
                        />
                      </div>
                    )}
                  </div>
                  <Button
                    className="w-full bg-primary hover:bg-primary/90 text-primary-foreground"
                    onClick={requestAddToCart}
                  >
                    Add Custom Mix to Cart
                  </Button>
                </CardContent>
              </Card>
            </section>
          )}
        </div>
      </main>
      <OrderFooter
        saveMode={saveMode}
        build={{
          hookahName: selectedHookah ? hookahs.find(h => h.id === selectedHookah)?.name ?? null : null,
          tobaccoLabel: selectedTobaccoType
            ? `${tobaccoTypes.find(t => t.id === selectedTobaccoType)?.name ?? selectedTobaccoType} · ${getStrengthLabel(tobaccoStrength)}`
            : null,
          flavors: selectedFlavors.map(variantId => {
            const flavor = currentFlavors.find(f => f.variantId === variantId);
            const name = flavor ? formatFlavorLabel(flavor) : variantId;
            return {
              id: variantId,
              name,
              percentage: selectedFlavors.length >= 2 ? flavorPercentages[variantId] : undefined,
            };
          }),
          flavorMax: 3,
          complete: !!selectedHookah && !!selectedTobaccoType && selectedFlavors.length > 0,
          onAdd: requestAddToCart,
          onRemoveFlavor: handleFlavorSelect,
          onJump: () => summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
        }}
      />
      {!saveMode && <RatePromptDialog />}
      <Dialog open={mixDialogId !== null} onOpenChange={(open) => { if (!open) setMixDialogId(null); }}>
        <DialogContent className="sm:max-w-md bg-turbo-card border-border">
          <DialogHeader>
            <DialogTitle>Choose tobacco category</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-turbo-muted">
            {`Which tobacco should we use for ${recommendedMixes.find(m => m.id === mixDialogId)?.name ?? 'this mix'}?`}
          </p>
          <div className="grid grid-cols-1 gap-2">
            <Button
              variant="outline"
              className="justify-between border-rose-500"
              onClick={() => confirmMixToCart('darkblend')}
            >
              Darkblend <span className="text-xs text-turbo-muted">strong</span>
            </Button>
            <Button
              variant="outline"
              className="justify-between border-yellow-500"
              onClick={() => confirmMixToCart('mix')}
            >
              Mix <span className="text-xs text-turbo-muted">Darkblend + Virginia</span>
            </Button>
            <Button
              variant="outline"
              className="justify-between border-emerald-500"
              onClick={() => confirmMixToCart('virginia')}
            >
              Virginia <span className="text-xs text-turbo-muted">mild</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {user && lastBuild && hasRoomForFavorite(favoriteIds.size) && (
        // OrderStatusTracker pins a card stack to bottom-0 at z-50 (a single
        // collapsed order card runs ~106px plus its own 16px bottom padding,
        // taller once expanded or with more than one live order); bottom-36
        // clears that, and z-[60] - already OrderPlacedOverlay's convention
        // for "above the tracker" - is the backstop for when it doesn't.
        <div className="fixed bottom-36 left-0 right-0 z-[60] px-4">
          <Card className="bg-turbo-card border-primary">
            <CardContent className="flex items-center gap-3 p-4">
              <p className="flex-1 text-sm">Save this combo to your favourites?</p>
              <Button variant="ghost" size="sm" onClick={() => setLastBuild(null)}>
                No thanks
              </Button>
              <Button
                size="sm"
                onClick={async () => {
                  try {
                    await addFavorite(user.uid, lastBuild);
                    setFavoriteIds((current) => new Set(current).add(lastBuild.comboId));
                    toast({ title: 'Saved to favourites' });
                  } catch (error) {
                    if (error instanceof FavoritesFullError) showFavoritesFull();
                    else toast({ title: 'Could not save', variant: 'destructive' });
                  } finally {
                    setLastBuild(null);
                  }
                }}
              >
                Save
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default Index;