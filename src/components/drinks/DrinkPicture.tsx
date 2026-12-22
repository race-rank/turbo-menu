import React, { useState } from 'react';
import { GlassWater } from 'lucide-react';
import type { DrinkImage } from '@/services/drinksFeed';
import { cn } from '@/lib/utils';

interface DrinkPictureProps {
  image: DrinkImage | null;
  alt: string;
  sizes: string;
  className?: string;
  eager?: boolean;
}

/** Square picture from turbolife.ro, or a drink icon when there is none or it fails to load. */
export const DrinkPicture: React.FC<DrinkPictureProps> = ({ image, alt, sizes, className, eager = false }) => {
  const [failed, setFailed] = useState(false);

  if (!image || failed) {
    return (
      <div className={cn('flex aspect-square w-full items-center justify-center bg-muted/40 text-turbo-muted', className)} aria-hidden="true">
        <GlassWater className="h-1/3 w-1/3" strokeWidth={1.25} />
      </div>
    );
  }

  return (
    <img
      src={image.src}
      srcSet={image.srcSet || undefined}
      sizes={image.srcSet ? sizes : undefined}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('aspect-square w-full object-cover', className)}
    />
  );
};
