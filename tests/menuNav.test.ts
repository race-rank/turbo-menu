import { afterEach, describe, expect, it } from 'vitest';

class MemoryStorage {
  private store = new Map<string, string>();
  getItem(key: string) { return this.store.get(key) ?? null; }
  setItem(key: string, value: string) { this.store.set(key, String(value)); }
  removeItem(key: string) { this.store.delete(key); }
  clear() { this.store.clear(); }
}
Object.defineProperty(globalThis, 'localStorage', { value: new MemoryStorage(), configurable: true });

const { rememberMenu, menuHome, tableLabel, pluralItems, LAST_MENU_STORAGE_KEY } = await import('../src/services/menuNav');

afterEach(() => localStorage.clear());

describe('menuHome', () => {
  it('goes to the hookah table home by default', () => {
    localStorage.setItem('turbo-table', '/table-5');
    expect(menuHome()).toBe('/table-5');
  });
  it('goes to the drinks menu for the same table after drinks', () => {
    localStorage.setItem('turbo-table', '/table-5');
    rememberMenu('drinks');
    expect(localStorage.getItem(LAST_MENU_STORAGE_KEY)).toBe('drinks');
    expect(menuHome()).toBe('/drinks/table-5');
  });
  it('handles the bar and a stored value without a slash', () => {
    localStorage.setItem('turbo-table', 'bar');
    rememberMenu('drinks');
    expect(menuHome()).toBe('/drinks/bar');
    rememberMenu('hookah');
    expect(menuHome()).toBe('/bar');
  });
  it('falls back to / without a valid table, whatever the last menu', () => {
    expect(menuHome()).toBe('/');
    rememberMenu('drinks');
    expect(menuHome()).toBe('/drinks');
    localStorage.setItem('turbo-table', '/nonsense');
    expect(menuHome()).toBe('/drinks');
  });
  it('ignores a stored value that is not exactly a table or the bar', () => {
    localStorage.setItem('turbo-table', '/foo/table-5');
    rememberMenu('drinks');
    expect(menuHome()).toBe('/drinks');
    rememberMenu('hookah');
    expect(menuHome()).toBe('/');
    localStorage.setItem('turbo-table', '/table-1234');
    expect(menuHome()).toBe('/');
  });
});

describe('tableLabel', () => {
  it('names tables and the bar', () => {
    expect(tableLabel('/table-5')).toBe('Table 5');
    expect(tableLabel('table-12')).toBe('Table 12');
    expect(tableLabel('/bar')).toBe('Bar');
  });
  it('returns empty for anything else', () => {
    expect(tableLabel(undefined)).toBe('');
    expect(tableLabel('')).toBe('');
    expect(tableLabel('/lounge')).toBe('');
  });
});

describe('pluralItems', () => {
  it('uses the singular for one', () => {
    expect(pluralItems(0)).toBe('0 items');
    expect(pluralItems(1)).toBe('1 item');
    expect(pluralItems(2)).toBe('2 items');
  });
});
