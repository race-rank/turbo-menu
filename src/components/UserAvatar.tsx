import React, { useState } from 'react';
import { cn } from '@/lib/utils';

const SIZES = { sm: 'h-8 w-8 text-sm', md: 'h-10 w-10 text-base', lg: 'h-14 w-14 text-xl' } as const;

/** A user's picture, or the first letter of their name when there is none (or it fails to load). */
export const UserAvatar: React.FC<{
  name: string | null | undefined;
  photoURL: string | null | undefined;
  size?: keyof typeof SIZES;
  className?: string;
}> = ({ name, photoURL, size = 'md', className }) => {
  const [failed, setFailed] = useState<string | null>(null);
  const usable = !!photoURL && photoURL.startsWith('https://') && failed !== photoURL;
  const base = cn('shrink-0 rounded-full', SIZES[size], className);
  if (usable) {
    // no-referrer lets Google profile photos load.
    return (
      <img src={photoURL} alt={name ?? 'Profile picture'} className={cn(base, 'object-cover')}
        referrerPolicy="no-referrer" onError={() => setFailed(photoURL)} />
    );
  }
  return (
    <div className={cn(base, 'flex items-center justify-center bg-primary font-bold text-primary-foreground')}>
      {(name?.trim() || '?').charAt(0).toUpperCase()}
    </div>
  );
};
