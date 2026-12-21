import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { NavigationSidebar } from '@/components/NavigationSidebar';
import { FavoritesList, RatingsList } from '@/components/ComboLists';
import { ShareMixDialog } from '@/components/ShareMixDialog';
import { MyUserMixes } from '@/components/MyUserMixes';
import { useAuth } from '@/contexts/AuthContext';
import { AuthForms } from '@/components/auth/AuthForms';
import { logout, updateDisplayName } from '@/services/authService';
import { getAccountSummary, upsertUserProfile, type AccountSummary } from '@/services/userService';
import { refreshInviteCodeName } from '@/services/friendsService';
import { listFavorites, removeFavorite, type FavoriteCombo } from '@/services/favoritesService';
import { listRatings, type ComboRating } from '@/services/ratingsService';
import { getMenuData } from '@/services/menuService';
import type { MenuSnapshot } from '@/services/reorderService';
import { toast } from '@/hooks/use-toast';
import { useOrderFavorite } from '@/hooks/useOrderFavorite';
import { formatFavoriteCount, hasRoomForFavorite } from '@/services/favoriteLimit';
import { SAVE_FAVORITE_PATH } from '@/services/saveFavoriteMode';
import { UserAvatar } from '@/components/UserAvatar';
import { hasCustomAvatar, removeAvatar, uploadAvatar } from '@/services/avatarService';
import { pictureSaveErrorTitle } from '@/services/avatarErrors';

// Module scope, so useOrderFavorite's callback is not rebuilt every render.
const backInCart = (favorite: FavoriteCombo) => `${favorite.label} is back in your cart.`;

const Account: React.FC = () => {
  const { user, isAnonymous, loading } = useAuth();
  const navigate = useNavigate();

  const signedIn = !!user && !isAnonymous;

  const [summary, setSummary] = useState<AccountSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [favorites, setFavorites] = useState<FavoriteCombo[]>([]);
  const [ratings, setRatings] = useState<ComboRating[]>([]);
  // Loaded once, unconditionally: re-ordering a favourite needs the live
  // menu to resolve and re-price against (see reorderService.ts), and
  // favourites render for a signed-out guest too, so this can't wait on
  // `signedIn`.
  const [menu, setMenu] = useState<MenuSnapshot | null>(null);
  // Mirrored locally because updateProfile mutates the User in place without
  // firing an auth-state event, so the context value never changes identity.
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  // Mirrored for the same reason as `name`: updateProfile changes photoURL in place.
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  // Signed-in only: sharing a mix needs a real account.
  const [sharing, setSharing] = useState<FavoriteCombo | null>(null);
  const [mixesRefresh, setMixesRefresh] = useState(0);

  useEffect(() => {
    if (!signedIn || !user) return;
    setName(user.displayName ?? '');
    setPhoto(user.photoURL);
    setLoadingSummary(true);
    getAccountSummary(user.uid)
      .then(setSummary)
      .catch(() => setSummary(null))
      .finally(() => setLoadingSummary(false));
    listRatings(user.uid)
      .then(setRatings)
      .catch(() => setRatings([]));
  }, [signedIn, user]);

  // Split from the effect above: favourites work for anonymous guests too
  // (the rules permit writes to their own users/{uid}/favorites, and the uid
  // survives a later linkWithCredential upgrade), so this list has to load
  // whether or not the customer has a real account.
  useEffect(() => {
    if (!user) return;
    listFavorites(user.uid)
      .then(setFavorites)
      .catch(() => setFavorites([]));
  }, [user]);

  // Same call Index.tsx makes to build its own builder - a menu snapshot,
  // not a Firestore listener, since re-order only needs a menu to resolve
  // against, not to stay live-updated while this page is open.
  useEffect(() => {
    getMenuData()
      .then(setMenu)
      .catch(() => setMenu(null));
  }, []);

  const orderFavorite = useOrderFavorite(menu, { navigateToCart: true, addedDescription: backInCart });
  const handleReorder = (favorite: FavoriteCombo) => { orderFavorite(favorite); };

  // The only caller that ever passes onRemove to FavoritesList - this is the
  // owner's own list, guest or signed in. FriendProfile renders the same
  // component for someone else's favourites and deliberately does not pass
  // this prop, so the control cannot reach that page even by mistake.
  const handleRemoveFavorite = async (favorite: FavoriteCombo) => {
    if (!user) return;
    try {
      await removeFavorite(user.uid, favorite.comboId);
      setFavorites((prev) => prev.filter((f) => f.comboId !== favorite.comboId));
      toast({ title: 'Removed from favourites' });
    } catch (error) {
      toast({ title: 'Could not remove that favourite', description: String(error), variant: 'destructive' });
    }
  };

  const saveName = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast({ title: 'Name cannot be empty', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const updated = await updateDisplayName(trimmed);
      await upsertUserProfile(updated);
      // Non-fatal: a rename already succeeded by this point, and a code that
      // stays stale until the next rename is a strictly smaller problem than
      // reporting a successful rename as a failure. No-ops if there is no
      // invite code yet.
      await refreshInviteCodeName(updated).catch((error) => {
        console.error('Invite code name refresh failed:', error);
      });
      setEditing(false);
      toast({ title: 'Name updated' });
    } catch (error) {
      toast({ title: 'Could not save your name', description: String(error), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handlePicture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setUploading(true);
    try {
      setPhoto(await uploadAvatar(user, file));
    } catch (error) {
      console.error('Picture upload failed:', error);
      // updateProfile mutates the user in place, so this is what is saved now.
      setPhoto(user.photoURL);
      toast({ title: pictureSaveErrorTitle(error), variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const handleRemovePicture = async () => {
    if (!user) return;
    setUploading(true);
    try {
      await removeAvatar(user);
      setPhoto(user.photoURL);
    } catch (error) {
      console.error('Picture removal failed:', error);
      setPhoto(user.photoURL);
      toast({ title: 'Could not remove the picture', variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const memberSince = summary?.memberSince
    ? summary.memberSince.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : null;

  return (
    // pb-24 clears the OrderStatusTracker, which App.tsx pins to the bottom of
    // every page while an order is live.
    <div className="min-h-screen pb-24">
      {/* Outside the loading branch on purpose: an early return here used to
          take the navigation menu with it while auth resolved. */}
      <header className="flex items-center justify-between p-4 border-b border-border">
        <NavigationSidebar />
        <h1 className="text-2xl font-bold tracking-wider">
          {signedIn ? 'PROFILE' : 'ACCOUNT'}
        </h1>
        {/* Balances the menu button so the title stays centred. */}
        <div className="w-10" />
      </header>

      <div className="px-4 py-8">
        {loading ? (
          <p className="text-turbo-muted text-center">Loading…</p>
        ) : signedIn ? (
          <div className="w-full max-w-md mx-auto space-y-4">
            <Card className="bg-turbo-card border-border">
              <CardContent className="p-6">
                <div className="flex items-center gap-4 mb-6">
                  <div className="flex shrink-0 flex-col items-center gap-1">
                    <UserAvatar name={user.displayName || user.email} photoURL={photo} size="lg" />
                    <label className="cursor-pointer text-xs text-primary underline">
                      {uploading ? 'Saving…' : 'Change picture'}
                      <input type="file" accept="image/*" className="sr-only" disabled={uploading}
                        onChange={handlePicture} />
                    </label>
                    {hasCustomAvatar(user) && (
                      <button type="button" className="text-xs text-turbo-muted underline" disabled={uploading}
                        onClick={handleRemovePicture}>Remove</button>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    {editing ? (
                      <div className="flex gap-2">
                        <Input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          aria-label="Display name"
                          autoFocus
                        />
                        <Button size="sm" onClick={saveName} disabled={saving}>
                          Save
                        </Button>
                      </div>
                    ) : (
                      <>
                        <p className="truncate text-lg font-bold">
                          {user.displayName || 'No name set'}
                        </p>
                        <p className="truncate text-sm text-turbo-muted">{user.email}</p>
                      </>
                    )}
                  </div>
                  {!editing && (
                    <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                      Edit
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-border pt-4">
                  <div>
                    <p className="text-xs uppercase text-turbo-muted">Orders</p>
                    {loadingSummary
                      ? <Skeleton className="mt-1 h-6 w-10" />
                      : <p className="text-xl font-bold">{summary?.orderCount ?? 0}</p>}
                  </div>
                  <div>
                    <p className="text-xs uppercase text-turbo-muted">Total spent</p>
                    {loadingSummary
                      ? <Skeleton className="mt-1 h-6 w-20" />
                      : <p className="text-xl font-bold text-amber-400">
                          {`${summary?.totalSpent ?? 0} Lei`}
                        </p>}
                  </div>
                </div>

                {/* Hidden rather than shown as "unknown": accounts created
                    before createdAt was recorded genuinely have no join date. */}
                {memberSince && (
                  <p className="mt-4 text-xs text-turbo-muted">{`Member since ${memberSince}`}</p>
                )}
              </CardContent>
            </Card>

            <FavoritesList
              favorites={favorites}
              heading="Favourites"
              countLabel={formatFavoriteCount(favorites.length)}
              emptyText="Tap the heart on a mix, or add one below."
              onReorder={handleReorder}
              onRemove={handleRemoveFavorite}
              onShare={setSharing}
              footer={(
                <div className="mt-3 space-y-1">
                  <Button
                    variant="outline"
                    className="w-full"
                    disabled={!hasRoomForFavorite(favorites.length)}
                    onClick={() => navigate(SAVE_FAVORITE_PATH)}
                  >
                    + Add favourite
                  </Button>
                  {!hasRoomForFavorite(favorites.length) && (
                    <p className="text-center text-xs text-turbo-muted">Remove one to add another</p>
                  )}
                </div>
              )}
            />
            <MyUserMixes uid={user.uid} refreshToken={mixesRefresh} />
            <ShareMixDialog
              favorite={sharing} uid={user.uid}
              onClose={() => setSharing(null)}
              onSubmitted={() => setMixesRefresh((n) => n + 1)}
            />

            <RatingsList
              ratings={ratings}
              heading="Your ratings"
              emptyText="Rate an order from your history."
            />

            <Button className="w-full" onClick={() => navigate('/my-orders')}>
              My orders
            </Button>
            <Button variant="outline" className="w-full" onClick={() => navigate('/friends')}>
              Friends
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
            >
              Sign out
            </Button>
          </div>
        ) : (
          <div className="w-full max-w-md mx-auto space-y-4">
            {/* Favourites genuinely work for an anonymous guest - the rules
                let them write their own users/{uid}/favorites, and the uid
                survives a later linkWithCredential sign-up - so this is a
                real list, not a teaser for a feature they can't use yet. */}
            {user && (
              <FavoritesList
                favorites={favorites}
                heading="Favourites"
                emptyText="Tap the heart on a mix to save it."
                onReorder={handleReorder}
                onRemove={handleRemoveFavorite}
                footer={
                  <p className="mt-3 border-t border-border pt-3 text-xs text-turbo-muted">
                    Sign up to keep these on any device.
                  </p>
                }
              />
            )}
            <Card className="bg-turbo-card border-border">
              <CardContent className="p-8">
                <h2 className="text-2xl font-bold mb-2 text-center">Create your account</h2>
                <p className="text-sm text-turbo-muted mb-6 text-center">
                  Keep your order history and get offers. Orders you already placed on this
                  device come with you.
                </p>
                <AuthForms onDone={() => navigate('/my-orders')} />
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default Account;
