import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getSeasonalTheme } from '@/services/themeService';
import {
  CHRISTMAS_CLASS, isCustomerPath, readCachedTheme, writeCachedTheme, type SeasonalTheme,
} from '@/services/seasonalTheme';

interface SeasonalThemeValue {
  /** What the admin switch says, everywhere. */
  theme: SeasonalTheme;
  /** True when the Christmas look applies to the page being shown. */
  christmas: boolean;
  /** The admin page calls this after saving, so the switch reflects it at once. */
  setTheme: (theme: SeasonalTheme) => void;
}

const SeasonalThemeContext = createContext<SeasonalThemeValue>({
  theme: null, christmas: false, setTheme: () => {},
});

const safeLocalStorage = (): Storage | undefined => {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
};

/** Must sit inside the router: whether the theme applies depends on the page. */
export const SeasonalThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  // Start from the remembered setting so the first paint is already right.
  const [theme, setThemeState] = useState<SeasonalTheme>(() => readCachedTheme(safeLocalStorage()));

  useEffect(() => {
    let cancelled = false;
    getSeasonalTheme()
      .then((fresh) => {
        if (cancelled) return;
        setThemeState(fresh);
        writeCachedTheme(safeLocalStorage(), fresh);
      })
      // Offline or denied: keep whatever was remembered.
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const christmas = theme === 'christmas' && isCustomerPath(pathname);

  useEffect(() => {
    document.documentElement.classList.toggle(CHRISTMAS_CLASS, christmas);
  }, [christmas]);

  const value = useMemo<SeasonalThemeValue>(() => ({
    theme,
    christmas,
    setTheme: (next) => {
      setThemeState(next);
      writeCachedTheme(safeLocalStorage(), next);
    },
  }), [theme, christmas]);

  return <SeasonalThemeContext.Provider value={value}>{children}</SeasonalThemeContext.Provider>;
};

export const useSeasonalTheme = () => useContext(SeasonalThemeContext);
