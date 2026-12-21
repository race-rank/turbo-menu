import React from 'react';
import { useSeasonalTheme } from '@/contexts/SeasonalThemeContext';
import { SantaFlyover } from '@/components/christmas/SantaFlyover';

export const WelcomeHeader: React.FC = () => {
  const { christmas } = useSeasonalTheme();
  return (
    <div className="relative py-16 text-center overflow-hidden rounded-lg">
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

      {/* Content */}
      <div className="relative z-10 px-4">
        {christmas && (
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-[hsl(var(--xmas-gold))] drop-shadow-md">
            Merry Christmas
          </p>
        )}
        <h1 className="text-4xl font-bold text-white mb-4 drop-shadow-lg tracking-wider">WELCOME TO TURBO</h1>
        <p className="text-white/90 text-base md:text-lg drop-shadow-md leading-relaxed whitespace-pre-line">
{`Where premium hookah meets creativity.

Discover carefully crafted signature blends or create your own unique mix through our menu.

Every session reflects your taste.
Every flavour tells your story.

Your blend.
Your moment.
Your Turbo experience.`}
        </p>
      </div>
    </div>
  );
};

