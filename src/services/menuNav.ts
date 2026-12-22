import { TURBO_TABLE_STORAGE_KEY } from '@/services/tableValidation';

/**
 * Which menu the customer last browsed. The hookah and drinks menus have
 * separate QR codes and share one cart, so after an order we go back to the
 * menu they came from, not always the hookah one.
 */
export const LAST_MENU_STORAGE_KEY = 'turbo-last-menu';
export type MenuKind = 'hookah' | 'drinks';

export const rememberMenu = (kind: MenuKind): void => {
  localStorage.setItem(LAST_MENU_STORAGE_KEY, kind);
};

/**
 * '/table-5' or '/bar' from storage, with a leading slash, or null. Stricter
 * than isValidTableId: we build a route from this, so '/foo/table-5' must not
 * pass.
 */
const TABLE_PATH = /^\/?(table-\d{1,3}|bar)$/;
const storedTablePath = (): string | null => {
  const stored = localStorage.getItem(TURBO_TABLE_STORAGE_KEY) || '';
  const m = TABLE_PATH.exec(stored);
  return m ? `/${m[1]}` : null;
};

/** Where "back to the menu" goes: /drinks/table-5, /table-5, /drinks or /. */
export const menuHome = (): string => {
  const drinks = localStorage.getItem(LAST_MENU_STORAGE_KEY) === 'drinks';
  const table = storedTablePath();
  if (drinks) return table ? `/drinks${table}` : '/drinks';
  return table ?? '/';
};

/** '/table-5' → 'Table 5', '/bar' → 'Bar', anything else → ''. */
export const tableLabel = (table: string | undefined | null): string => {
  const slug = (table ?? '').replace(/^\//, '');
  const n = /^table-(\d{1,3})$/.exec(slug);
  if (n) return `Table ${n[1]}`;
  return slug === 'bar' ? 'Bar' : '';
};

export const pluralItems = (n: number): string => `${n} ${n === 1 ? 'item' : 'items'}`;
