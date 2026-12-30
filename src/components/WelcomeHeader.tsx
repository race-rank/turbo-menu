import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSeasonalTheme } from '@/contexts/SeasonalThemeContext';
import { SantaFlyover } from '@/components/christmas/SantaFlyover';
import { Fireworks } from '@/components/newyear/Fireworks';
import { NewYearCountdown } from '@/components/newyear/NewYearCountdown';

const MORE_TEXT = `Discover carefully crafted signature blends or create your own unique mix through our menu.

Every session reflects your taste.
Every flavour tells your story.

Your blend.
Your moment.
Your Turbo experience.`;

/**
 * A short card (~200 px): the title, one line and the background image. It used
 * to fill 1.5 screens before the builder; the rest of the text is one tap away.
 */
export const WelcomeHeader: React.FC = () => {
  const { christmas, newYear } = useSeasonalTheme();
  const [open, setOpen] = useState(false);
  const moreId = useId();
  return (
    <div
      // At Christmas, Santa flies across the top 60 px; the text starts below
      // that lane so the sleigh never crosses "Merry Christmas".
      className={`relative flex min-h-[200px] flex-col justify-center pb-6 text-center overflow-hidden rounded-lg ${christmas ? 'pt-16' : 'pt-6'}`}
    >
      {/* Background image. An <img> rather than a CSS background so the preload
          in index.html applies and the browser can pick a size per viewport. */}
      <img
        src="/img/header-1066.webp"
        srcSet="/img/header-640.webp 640w, /img/header-800.webp 800w, /img/header-1066.webp 1066w"
        sizes="100vw"
        alt=""
        aria-hidden="true"
        width={1066}
        height={1600}
        // React 18.3 warns on the camelCase prop but emits the attribute either
        // way; spreading the lowercase form keeps the console clean.
        {...{ fetchpriority: 'high' }}
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover object-center brightness-[0.4]"
      />
      
      {/* Overlay gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/50 to-black/70" />
      
      {christmas && <SantaFlyover />}
      {newYear && <Fireworks />}

      {/* Content */}
      <div className="relative z-10 px-4">
        {christmas && (
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.3em] text-[hsl(var(--xmas-gold))] drop-shadow-md">
            Merry Christmas
          </p>
        )}
        {newYear && <NewYearCountdown />}
        <h1 className="text-3xl font-bold uppercase text-white mb-2 drop-shadow-lg tracking-wider">Welcome to Turbo</h1>
        <p className="text-white/90 text-base drop-shadow-md">Where premium hookah meets creativity.</p>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={moreId}
          onClick={() => setOpen((v) => !v)}
          className="mt-2 inline-flex min-h-11 items-center gap-1 rounded-md px-3 text-sm font-medium text-white underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          More about Turbo
          <ChevronDown className={`h-4 w-4 motion-safe:transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        {open && (
          <p id={moreId} className="mt-2 text-white/90 text-base drop-shadow-md leading-relaxed whitespace-pre-line">
            {MORE_TEXT}
          </p>
        )}
      </div>
    </div>
  );
};
