/**
 * The seasonal theme - the pure half, no Firebase import, unit tested directly.
 *
 * The switch lives in menu/theme, a sibling of menu/current and menu/featured,
 * so it inherits `match /menu/{document}`: anyone reads, only admins write.
 * It is not part of the menu snapshot because the theme also applies to pages
 * that never load the menu (cart, account, friends).
 */
export type SeasonalTheme = 'christmas' | 'newyear' | null;

const THEMES: readonly Exclude<SeasonalTheme, null>[] = ['christmas', 'newyear'];

const isTheme = (value: unknown): value is Exclude<SeasonalTheme, null> =>
  typeof value === 'string' && (THEMES as readonly string[]).includes(value);

export const THEME_DOC_ID = 'theme';

/** Remembers the last setting so a returning guest does not see a flash of the normal colours. */
export const THEME_STORAGE_KEY = 'turbo-seasonal-theme';

/** Santa flies across the welcome banner once per visit, not on every navigation. */
export const SANTA_FLOWN_KEY = 'turbo-santa-flown';

/** The CSS classes on <html> that swap the palette - see index.css. */
export const CHRISTMAS_CLASS = 'theme-christmas';
export const NEWYEAR_CLASS = 'theme-newyear';

export const THEME_CLASSES: Record<Exclude<SeasonalTheme, null>, string> = {
  christmas: CHRISTMAS_CLASS,
  newyear: NEWYEAR_CLASS,
};

/**
 * The document holds `theme`. Documents written before New Year's Eve only
 * have `christmas: true`, which still means Christmas.
 */
export const parseThemeDoc = (data: unknown): SeasonalTheme => {
  if (typeof data !== 'object' || data === null) return null;
  const { theme, christmas } = data as { theme?: unknown; christmas?: unknown };
  if (isTheme(theme)) return theme;
  return christmas === true ? 'christmas' : null;
};

/**
 * What the admin switch writes. `christmas` is kept in step so a phone still
 * running the previous release (which only reads that field) turns Christmas
 * off rather than keeping it.
 */
export const themeDocFields = (theme: SeasonalTheme) => ({ theme, christmas: theme === 'christmas' });

/** Staff pages keep the normal look, whatever the switch says. */
const STAFF_PATHS = ['/admin', '/menu-management', '/statistics', '/hookah-bar-admin'];

export const isCustomerPath = (pathname: string): boolean =>
  !STAFF_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));

// Storage can be missing or throw (private mode, blocked site data); the theme
// is decoration, so every failure just means "no cached value".
export const readCachedTheme = (storage: Pick<Storage, 'getItem'> | undefined): SeasonalTheme => {
  try {
    const cached = storage?.getItem(THEME_STORAGE_KEY);
    return isTheme(cached) ? cached : null;
  } catch {
    return null;
  }
};

export const writeCachedTheme = (storage: Pick<Storage, 'setItem' | 'removeItem'> | undefined, theme: SeasonalTheme): void => {
  try {
    if (theme) storage?.setItem(THEME_STORAGE_KEY, theme);
    else storage?.removeItem(THEME_STORAGE_KEY);
  } catch {
    // Decoration only.
  }
};
