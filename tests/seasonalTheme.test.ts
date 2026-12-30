import { describe, expect, it } from 'vitest';
import {
  THEME_STORAGE_KEY, isCustomerPath, parseThemeDoc, readCachedTheme, themeDocFields, writeCachedTheme,
} from '../src/services/seasonalTheme';

describe('seasonal theme: pure rules', () => {
  it('reads the theme field, and the older christmas: true', () => {
    expect(parseThemeDoc({ theme: 'christmas' })).toBe('christmas');
    expect(parseThemeDoc({ theme: 'newyear', christmas: false })).toBe('newyear');
    expect(parseThemeDoc({ christmas: true })).toBe('christmas');
    expect(parseThemeDoc({ theme: null, christmas: false })).toBeNull();
    for (const data of [{ christmas: false }, { christmas: 'true' }, { theme: 'easter' }, {}, null, undefined, 'christmas']) {
      expect(parseThemeDoc(data)).toBeNull();
    }
  });

  it('writes both fields, so a page still on the old code shows no stale Christmas', () => {
    expect(themeDocFields('newyear')).toEqual({ theme: 'newyear', christmas: false });
    expect(themeDocFields('christmas')).toEqual({ theme: 'christmas', christmas: true });
    expect(themeDocFields(null)).toEqual({ theme: null, christmas: false });
  });

  it('applies to customer pages and never to staff pages', () => {
    for (const path of ['/', '/table-7', '/bar', '/cart', '/account', '/friends/abc', '/my-orders', '/save-favourite', '/drinks']) {
      expect(isCustomerPath(path)).toBe(true);
    }
    for (const path of ['/admin', '/menu-management', '/statistics', '/hookah-bar-admin', '/admin/x']) {
      expect(isCustomerPath(path)).toBe(false);
    }
    // A prefix match is not enough.
    expect(isCustomerPath('/administrator-mix')).toBe(true);
  });

  it('remembers and forgets the setting', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    };
    expect(readCachedTheme(storage)).toBeNull();
    writeCachedTheme(storage, 'christmas');
    expect(store.get(THEME_STORAGE_KEY)).toBe('christmas');
    expect(readCachedTheme(storage)).toBe('christmas');
    writeCachedTheme(storage, 'newyear');
    expect(readCachedTheme(storage)).toBe('newyear');
    writeCachedTheme(storage, null);
    expect(readCachedTheme(storage)).toBeNull();
    store.set(THEME_STORAGE_KEY, 'easter');
    expect(readCachedTheme(storage)).toBeNull();
  });

  it('treats unusable storage as no setting instead of throwing', () => {
    const broken = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    expect(readCachedTheme(broken)).toBeNull();
    expect(() => writeCachedTheme(broken, 'christmas')).not.toThrow();
    expect(readCachedTheme(undefined)).toBeNull();
  });
});
