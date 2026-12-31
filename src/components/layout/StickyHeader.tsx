import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useSeasonalTheme } from '@/contexts/SeasonalThemeContext';
import { ChristmasGarland } from '@/components/christmas/ChristmasGarland';
import { SparkleStrip } from '@/components/newyear/SparkleStrip';

interface StickyHeaderProps {
  children: ReactNode;
  className?: string;
}

export const StickyHeader: React.FC<StickyHeaderProps> = ({ children, className }) => {
  const [scrolled, setScrolled] = useState(false);
  const { christmas, newYear } = useSeasonalTheme();
  const ref = useRef<HTMLElement>(null);

  // Publishes the header's height as --sticky-header-h so things that stick
  // below it (the drinks category chips) sit right under it, garland or not.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const root = document.documentElement;
    const publish = () => root.style.setProperty('--sticky-header-h', `${Math.round(el.getBoundingClientRect().height)}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--sticky-header-h');
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 16);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header
      ref={ref}
      className={cn(
        "sticky top-0 z-30 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b transition-shadow duration-300",
        className
      )}
      style={{
        boxShadow: scrolled
          ? '0 6px 24px -4px hsl(var(--turbo-teal) / 0.45), 0 0 48px -8px hsl(var(--turbo-teal) / 0.25)'
          : 'none',
      }}
    >
      <div className="container mx-auto px-4 py-3">
        {children}
      </div>
      {christmas && <ChristmasGarland />}
      {newYear && <SparkleStrip />}
    </header>
  );
};
