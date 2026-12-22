// @vitest-environment jsdom
import './support/animationEvents';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import products from './fixtures/storeApiProducts.json';
import categories from './fixtures/storeApiCategories.json';

// Node's own (flag-gated) Web Storage globals shadow jsdom's and are
// undefined here, so give the window plain in-memory stores.
class MemoryStorage {
  private store = new Map<string, string>();
  getItem(key: string) { return this.store.get(key) ?? null; }
  setItem(key: string, value: string) { this.store.set(key, String(value)); }
  removeItem(key: string) { this.store.delete(key); }
  clear() { this.store.clear(); }
}
for (const name of ['localStorage', 'sessionStorage'] as const) {
  Object.defineProperty(window, name, { value: new MemoryStorage(), configurable: true });
  Object.defineProperty(globalThis, name, { value: window[name], configurable: true });
}

const fetchMenu = vi.fn();
vi.mock('../src/services/drinksService', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/services/drinksService')>();
  return { ...real, fetchDrinksMenu: (...a: unknown[]) => fetchMenu(...a) };
});
const real = await vi.importActual<typeof import('../src/services/drinksService')>('../src/services/drinksService');
const { DRINKS_API, DRINKS_CACHE_KEY, drinksCacheTag, readDrinksCache, writeDrinksCache } = real;
const { useDrinksMenu } = await import('../src/hooks/useDrinksMenu');

afterEach(() => { cleanup(); localStorage.clear(); fetchMenu.mockReset(); });

/** `n` distinct products cloned from the fixture. */
const productPage = (n: number, offset = 0) =>
  Array.from({ length: n }, (_, i) => ({ ...products[i % products.length], id: 100_000 + offset + i }));

const json = (body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json', ...headers } });

type Route = (url: URL) => Response | Promise<Response>;
const fakeFetch = (route: Route) => {
  const calls: string[] = [];
  const tags: (string | null)[] = [];
  const impl = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), 'http://localhost');
    tags.push(url.searchParams.get('_tm'));
    url.searchParams.delete('_tm');
    calls.push(url.pathname + url.search);
    return route(url);
  }) as unknown as typeof fetch;
  return { impl, calls, tags };
};

const storeRoute = (pages: unknown[][], headers: (page: number) => Record<string, string> = () => ({})): Route => (url) => {
  if (url.pathname.endsWith('/products/categories')) return json(categories);
  if (url.pathname.endsWith('/products')) {
    const page = Number(url.searchParams.get('page'));
    return json(pages[page - 1] ?? [], headers(page));
  }
  return new Response('nope', { status: 404 });
};

describe('drinksCacheTag', () => {
  it('is our host plus the UTC hour, so turbolife.ro caches a copy per site and per hour', () => {
    expect(drinksCacheTag('turbo.example.ro', Date.UTC(2026, 11, 22, 9, 59))).toBe('turbo.example.ro-2026122209');
    expect(drinksCacheTag('turbo.example.ro', Date.UTC(2026, 11, 22, 10, 0))).toBe('turbo.example.ro-2026122210');
  });
});

describe('fetchDrinksMenu', () => {
  it('tags every request with the same cache tag', async () => {
    const { impl, tags } = fakeFetch(storeRoute([productPage(100), productPage(41, 100)]));
    await real.fetchDrinksMenu(impl);
    expect(tags).toHaveLength(3);
    expect(new Set(tags).size).toBe(1);
    expect(tags[0]).toMatch(/^.+-\d{10}$/);
  });

  it('pages until a short page, and groups by the categories endpoint', async () => {
    const { impl, calls } = fakeFetch(storeRoute([productPage(100), productPage(41, 100)]));
    const menu = await real.fetchDrinksMenu(impl);
    const productCalls = calls.filter((c) => c.includes('/products?'));
    expect(productCalls).toEqual([
      '/wp-json/wc/store/v1/products?per_page=100&page=1',
      '/wp-json/wc/store/v1/products?per_page=100&page=2',
    ]);
    expect(calls).toContain('/wp-json/wc/store/v1/products/categories');
    expect(DRINKS_API).toBe('https://turbolife.ro/wp-json/wc/store/v1');
    const total = menu.categories.reduce((n, c) => n + c.drinks.length, 0);
    expect(total).toBe(141);
    expect(menu.categories.map((c) => c.name)).toEqual(['Cocktails', 'Smoothies & Milkshakes', 'Vin', 'Other']);
    expect(menu.fetchedAtMs).toBeGreaterThan(0);
  });

  it('stops at X-WP-TotalPages even when pages are full', async () => {
    const { impl, calls } = fakeFetch(storeRoute([productPage(100), productPage(100, 100), productPage(100, 200)], () => ({ 'X-WP-TotalPages': '2' })));
    const menu = await real.fetchDrinksMenu(impl);
    expect(calls.filter((c) => c.includes('/products?'))).toHaveLength(2);
    expect(menu.categories.reduce((n, c) => n + c.drinks.length, 0)).toBe(200);
  });

  it('never fetches more than 10 pages', async () => {
    const { impl, calls } = fakeFetch((url) => {
      if (url.pathname.endsWith('/categories')) return json(categories);
      return json(productPage(100, Number(url.searchParams.get('page')) * 1000));
    });
    await real.fetchDrinksMenu(impl);
    expect(calls.filter((c) => c.includes('/products?'))).toHaveLength(10);
  });

  it('throws on a non-OK response', async () => {
    const { impl } = fakeFetch((url) => (url.pathname.endsWith('/categories') ? json(categories) : new Response('err', { status: 500 })));
    await expect(real.fetchDrinksMenu(impl)).rejects.toThrow();
    const { impl: catsDown } = fakeFetch((url) => (url.pathname.endsWith('/categories') ? new Response('err', { status: 503 }) : json(productPage(3))));
    await expect(real.fetchDrinksMenu(catsDown)).rejects.toThrow();
  });

  it('throws when there are no drinks at all', async () => {
    const { impl } = fakeFetch(storeRoute([[{ id: 1, name: '' }]]));
    await expect(real.fetchDrinksMenu(impl)).rejects.toThrow();
  });
});

describe('drinks cache', () => {
  it('round-trips', () => {
    const menu = { fetchedAtMs: 123, categories: [{ id: 0, name: 'Other', drinks: [] }] };
    writeDrinksCache(menu);
    expect(readDrinksCache()).toEqual(menu);
  });

  it('returns null for missing, corrupt or wrongly shaped cache', () => {
    expect(readDrinksCache()).toBeNull();
    localStorage.setItem(DRINKS_CACHE_KEY, '{not json');
    expect(readDrinksCache()).toBeNull();
    localStorage.setItem(DRINKS_CACHE_KEY, JSON.stringify({ fetchedAtMs: 'x', categories: [] }));
    expect(readDrinksCache()).toBeNull();
    localStorage.setItem(DRINKS_CACHE_KEY, JSON.stringify({ fetchedAtMs: 1, categories: [{ id: 1 }] }));
    expect(readDrinksCache()).toBeNull();
  });

  it('does not throw when storage is full', () => {
    const spy = vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('QuotaExceededError'); });
    expect(() => writeDrinksCache({ fetchedAtMs: 1, categories: [] })).not.toThrow();
    spy.mockRestore();
  });
});

describe('useDrinksMenu', () => {
  const menuA = { fetchedAtMs: 1, categories: [{ id: 0, name: 'Other', drinks: [] }] };
  const menuB = { fetchedAtMs: 2, categories: [{ id: 5, name: 'Bere', drinks: [] }] };

  it('shows the cache at once, then refreshes it', async () => {
    writeDrinksCache(menuA);
    let resolve!: (m: typeof menuB) => void;
    fetchMenu.mockReturnValue(new Promise((r) => { resolve = r; }));
    const { result } = renderHook(() => useDrinksMenu());
    expect(result.current.status).toBe('ready');
    expect(result.current.menu).toEqual(menuA);
    expect(result.current.refreshing).toBe(true);
    await act(async () => { resolve(menuB); });
    expect(result.current.menu).toEqual(menuB);
    expect(result.current.refreshing).toBe(false);
    expect(readDrinksCache()).toEqual(menuB);
  });

  it('is loading, then error, when the fetch fails without a cache', async () => {
    fetchMenu.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useDrinksMenu());
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.menu).toBeNull();
  });

  it('stays ready on the cache when the fetch fails', async () => {
    writeDrinksCache(menuA);
    fetchMenu.mockRejectedValue(new Error('offline'));
    const { result } = renderHook(() => useDrinksMenu());
    await waitFor(() => expect(result.current.refreshing).toBe(false));
    expect(result.current.status).toBe('ready');
    expect(result.current.menu).toEqual(menuA);
  });

  it('retry fetches again', async () => {
    fetchMenu.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(menuB);
    const { result } = renderHook(() => useDrinksMenu());
    await waitFor(() => expect(result.current.status).toBe('error'));
    act(() => { result.current.retry(); });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.menu).toEqual(menuB);
    expect(fetchMenu).toHaveBeenCalledTimes(2);
  });

  it('ignores a result that arrives after unmount', async () => {
    let resolve!: (m: typeof menuB) => void;
    fetchMenu.mockReturnValue(new Promise((r) => { resolve = r; }));
    const { unmount } = renderHook(() => useDrinksMenu());
    unmount();
    await act(async () => { resolve(menuB); });
    expect(readDrinksCache()).toBeNull();
  });
});
