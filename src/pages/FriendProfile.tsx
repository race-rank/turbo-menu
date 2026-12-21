import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { NavigationSidebar } from '@/components/NavigationSidebar';
import { PokeButton } from '@/components/PokeButton';
import { FavoritesList, RatingsList } from '@/components/ComboLists';
import { getPublicProfile, type PublicProfile } from '@/services/profileService';
import { UserAvatar } from '@/components/UserAvatar';
import { addFavorite, listFavorites, type FavoriteCombo } from '@/services/favoritesService';
import { FAVORITES_FULL_MESSAGE, FavoritesFullError } from '@/services/favoriteLimit';
import { useAuth } from '@/contexts/AuthContext';
import { successHaptic, errorHaptic } from '@/utils/haptics';
import { listRatings, type ComboRating } from '@/services/ratingsService';
import { getNowSmoking } from '@/services/nowSmokingService';
import { isNowSmokingFresh, nowSmokingItemToFavorite, type NowSmoking } from '@/services/nowSmoking';
import { getMenuData } from '@/services/menuService';
import type { MenuSnapshot } from '@/services/reorderService';
import { useOrderFavorite } from '@/hooks/useOrderFavorite';
import { toast } from '@/hooks/use-toast';

// Firestore rejects a disallowed read with a bare FirestoreError whose `code`
// is the literal string 'permission-denied' - no exported class to instanceof
// against, so duck-type it the same way authService does for auth/* codes.
const isPermissionDenied = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error &&
  (error as { code: string }).code === 'permission-denied';

const FriendProfile: React.FC = () => {
  const { uid } = useParams<{ uid: string }>();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [favorites, setFavorites] = useState<FavoriteCombo[]>([]);
  const [ratings, setRatings] = useState<ComboRating[]>([]);
  const [busy, setBusy] = useState(true);
  const [denied, setDenied] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const [nowSmoking, setNowSmoking] = useState<NowSmoking | null>(null);
  const [menu, setMenu] = useState<MenuSnapshot | null>(null);
  const orderFavorite = useOrderFavorite(menu);
  const { user } = useAuth();
  // The viewer's own favourites, so "Save to mine" can show what they have.
  const [myFavoriteIds, setMyFavoriteIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  // With no published snapshot the menu costs dozens of reads, so it is only
  // fetched when something here can actually be ordered: eagerly for a live
  // "now smoking" with an orderable item, otherwise on the first tap.
  const [menuWanted, setMenuWanted] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<FavoriteCombo | null>(null);
  const menuRequested = useRef(false);

  const hasOrderableNowSmoking = !!nowSmoking
    && nowSmoking.items.some((item) => nowSmokingItemToFavorite(item) !== null);

  const loadMenu = useCallback(() => {
    if (menuRequested.current) return;
    menuRequested.current = true;
    getMenuData()
      .then(setMenu)
      .catch(() => {
        // Let the next tap try again.
        menuRequested.current = false;
        setPendingOrder(null);
        toast({ title: "Couldn't load the menu", description: 'Check your connection and try again.', variant: 'destructive' });
      });
  }, []);

  useEffect(() => {
    if (hasOrderableNowSmoking || menuWanted) loadMenu();
  }, [hasOrderableNowSmoking, menuWanted, loadMenu]);

  // A tap that arrived before the menu did is completed once it lands.
  useEffect(() => {
    if (menu && pendingOrder) {
      orderFavorite(pendingOrder);
      setPendingOrder(null);
    }
  }, [menu, pendingOrder, orderFavorite]);

  const orderSame = (favorite: FavoriteCombo) => {
    if (menu) {
      orderFavorite(favorite);
      return;
    }
    setPendingOrder(favorite);
    setMenuWanted(true);
  };

  useEffect(() => {
    if (!user) return;
    listFavorites(user.uid)
      .then((mine) => setMyFavoriteIds(new Set(mine.map((f) => f.comboId))))
      // Only costs the "Saved" marks; saving still refuses to overwrite.
      .catch(() => setMyFavoriteIds(new Set()));
  }, [user]);

  /**
   * Copies the friend's exact build into the viewer's own list. keepExisting:
   * a combo the viewer already has is their own, personalised build, and a
   * friend's must not replace it.
   */
  const saveToMine = async (favorite: FavoriteCombo) => {
    if (!user) return;
    setSaving(true);
    try {
      const result = await addFavorite(user.uid, favorite, { keepExisting: true });
      setMyFavoriteIds((prev) => new Set(prev).add(favorite.comboId));
      successHaptic();
      toast({ title: result === 'kept' ? 'Already in your favourites' : 'Saved to your favourites' });
    } catch (error) {
      errorHaptic();
      if (error instanceof FavoritesFullError) {
        toast({ title: 'Favourites full', description: FAVORITES_FULL_MESSAGE, variant: 'destructive' });
      } else {
        toast({ title: 'Could not save', description: 'Check your connection and try again.', variant: 'destructive' });
      }
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (!uid) return;
    setBusy(true);
    // Reset every run, not just on mount: a future "next friend" link would
    // otherwise carry a previous profile's denial or error into this one.
    setDenied(false);
    setLoadError(false);

    Promise.allSettled([
      getPublicProfile(uid),
      listFavorites(uid),
      listRatings(uid),
      getNowSmoking(uid),
    ]).then(([profileResult, favoritesResult, ratingsResult, nowSmokingResult]) => {
      setProfile(profileResult.status === 'fulfilled' ? profileResult.value : null);
      setFavorites(favoritesResult.status === 'fulfilled' ? favoritesResult.value : []);
      setRatings(ratingsResult.status === 'fulfilled' ? ratingsResult.value : []);

      // Deliberately not in `failures` below: a denial or absence just means the
      // friend has not opted in, which must not read as "you are not friends".
      const smoking = nowSmokingResult.status === 'fulfilled' ? nowSmokingResult.value : null;
      setNowSmoking(smoking && isNowSmokingFresh(smoking.since, new Date()) ? smoking : null);

      const failures = [profileResult, favoritesResult, ratingsResult]
        .filter((result): result is PromiseRejectedResult => result.status === 'rejected');

      // Rules read the friendship live, so a permission-denied is also what
      // an unfriend looks like while the page is open - show that message.
      // Any other failure (a dropped connection, a timeout) is transient,
      // must not be read as "you were never friends", and must not throw
      // away whichever of the three reads DID succeed.
      if (failures.some((failure) => isPermissionDenied(failure.reason))) {
        setDenied(true);
      } else if (failures.length > 0) {
        setLoadError(true);
      }

      setBusy(false);
    });
  }, [uid, retryToken]);

  return (
    <div className="min-h-screen pb-24">
      <header className="flex items-center justify-between border-b border-border p-4">
        <NavigationSidebar />
        <div className="flex min-w-0 items-center gap-2">
          {/* Only once loaded: a "?" circle while loading or when denied says nothing. */}
          {profile && <UserAvatar name={profile.displayName} photoURL={profile.photoURL} size="md" />}
          <h1 className="truncate text-2xl font-bold tracking-wider">
            {profile?.displayName ?? 'FRIEND'}
          </h1>
        </div>
        {uid && !busy && !denied ? (
          <PokeButton friendUid={uid} friendName={profile?.displayName ?? null} />
        ) : (
          <div className="w-10" />
        )}
      </header>

      <div className="mx-auto max-w-md space-y-4 px-4 py-6">
        {busy && <Skeleton className="h-32 w-full" />}

        {!busy && denied && (
          <p className="text-center text-turbo-muted">
            You can only see this once you are friends.
          </p>
        )}

        {!busy && !denied && (
          <>
            {loadError && (
              <Card className="border-destructive/50 bg-turbo-card">
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <p className="text-sm text-turbo-muted">Some of this didn't load. Try again?</p>
                  <Button variant="outline" size="sm" onClick={() => setRetryToken((n) => n + 1)}>
                    Retry
                  </Button>
                </CardContent>
              </Card>
            )}

            {nowSmoking && (
              <Card className="bg-turbo-card border-border">
                <CardContent className="p-4 space-y-2">
                  <h3 className="font-semibold">Now smoking</h3>
                  {nowSmoking.items.map((item) => {
                    const favorite = nowSmokingItemToFavorite(item);
                    return (
                      <div key={item.comboId} className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm">{item.label}</span>
                        {favorite && (
                          <Button
                            size="sm" variant="outline" disabled={pendingOrder !== null}
                            onClick={() => orderSame(favorite)}
                          >
                            Order the same
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            )}

            <FavoritesList
              favorites={favorites}
              heading="Favourites"
              emptyText="Nothing saved yet."
              onReorder={orderSame}
              reorderLabel="Order"
              onSave={user ? saveToMine : undefined}
              savedIds={myFavoriteIds}
              busy={pendingOrder !== null || saving}
            />

            <RatingsList
              ratings={ratings}
              heading="Ratings"
              emptyText="Nothing rated yet."
            />
          </>
        )}
      </div>
    </div>
  );
};

export default FriendProfile;
