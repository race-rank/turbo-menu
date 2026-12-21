import { updateProfile, type User } from 'firebase/auth';
import { deleteObject, getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { app } from '@/lib/firebase';
import { upsertPublicProfile } from '@/services/profileService';
import { AVATAR_SIZE, squareCropRect } from '@/services/avatarCrop';
import { UnreadablePictureError } from '@/services/avatarErrors';

// Browser-only: covered by the Storage rules tests and a manual check, not unit tests.

const storage = () => getStorage(app);

export interface AvatarImage { blob: Blob; ext: 'webp' | 'jpg'; contentType: 'image/webp' | 'image/jpeg' }

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));

/**
 * Centre-crop to a square, scale to 256px, encode webp - or jpeg where the
 * browser cannot encode webp (Safari/iOS hand back a PNG instead).
 * Throws UnreadablePictureError if the file cannot be decoded or encoded.
 */
export const toAvatarImage = async (file: File): Promise<AvatarImage> => {
  const bitmap = await createImageBitmap(file).catch((cause) => {
    throw new UnreadablePictureError(cause);
  });
  const { sx, sy, size } = squareCropRect(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close();
  const webp = await encode(canvas, 'image/webp');
  if (webp?.type === 'image/webp') return { blob: webp, ext: 'webp', contentType: 'image/webp' };
  const jpeg = await encode(canvas, 'image/jpeg');
  if (jpeg?.type === 'image/jpeg') return { blob: jpeg, ext: 'jpg', contentType: 'image/jpeg' };
  throw new UnreadablePictureError();
};

/** True only for a file we uploaded into this user's own avatars folder. */
const isOwnAvatarUrl = (url: string | null, uid: string) =>
  !!url && url.includes(`/o/avatars%2F${encodeURIComponent(uid)}%2F`);

const deleteOldAvatar = async (oldUrl: string | null, uid: string) => {
  if (!oldUrl || !isOwnAvatarUrl(oldUrl, uid)) return;
  await deleteObject(ref(storage(), oldUrl)).catch((error) =>
    console.error('Old profile picture not deleted:', error));
};

const savePhotoURL = async (user: User, photoURL: string | null) => {
  await updateProfile(user, { photoURL });
  await upsertPublicProfile(user);
};

export const uploadAvatar = async (user: User, file: File): Promise<string> => {
  const { blob, ext, contentType } = await toAvatarImage(file);
  const oldUrl = user.photoURL;
  const fileRef = ref(storage(), `avatars/${user.uid}/${crypto.randomUUID()}.${ext}`);
  await uploadBytes(fileRef, blob, { contentType, cacheControl: 'public, max-age=31536000' });
  const url = await getDownloadURL(fileRef);
  await savePhotoURL(user, url);
  await deleteOldAvatar(oldUrl, user.uid);
  return url;
};

/** Back to the Google photo when the account has one, else no picture. */
export const removeAvatar = async (user: User): Promise<void> => {
  const oldUrl = user.photoURL;
  const google = user.providerData.find((p) => p.providerId === 'google.com')?.photoURL ?? null;
  await savePhotoURL(user, google);
  await deleteOldAvatar(oldUrl, user.uid);
};

export const hasCustomAvatar = (user: User) => isOwnAvatarUrl(user.photoURL, user.uid);
