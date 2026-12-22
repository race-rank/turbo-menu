/**
 * Loads the drinks menu from the public turbolife.ro WooCommerce Store API
 * (no key) and caches it in localStorage.
 *
 * The browser calls our own /api/drinks, which Vercel (vercel.json) and the
 * Vite dev server (vite.config.ts) forward to turbolife.ro. Calling turbolife.ro
 * directly is not reliable: its LiteSpeed page cache serves one copy of each
 * URL to everyone, and a copy first cached for a request without an Origin
 * header has no Access-Control-Allow-Origin, so browsers block it.
 */
import { groupDrinks, parseStoreCategories, parseStoreProduct, type Drink, type DrinkCategory } from './drinksFeed';

export const DRINKS_UPSTREAM = 'https://turbolife.ro/wp-json/wc/store/v1';
export const DRINKS_API = '/api/drinks';
export const DRINKS_CACHE_KEY = 'turbo-drinks-cache';
export interface DrinksMenu { fetchedAtMs: number; categories: DrinkCategory[] }

const PER_PAGE = 100;
const MAX_PAGES = 10;

const getJson = async (fetchImpl: typeof fetch, url: string): Promise<{ body: unknown; totalPages: number | null }> => {
  const res = await fetchImpl(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Drinks feed: HTTP ${res.status} for ${url}`);
  const header = Number(res.headers.get('X-WP-TotalPages'));
  return { body: await res.json(), totalPages: Number.isInteger(header) && header > 0 ? header : null };
};

const fetchAllProducts = async (fetchImpl: typeof fetch): Promise<unknown[]> => {
  const all: unknown[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { body, totalPages } = await getJson(fetchImpl, `${DRINKS_API}/products?per_page=${PER_PAGE}&page=${page}`);
    if (!Array.isArray(body)) throw new Error('Drinks feed: products is not a list');
    all.push(...body);
    if (body.length < PER_PAGE) break;
    if (totalPages !== null && page >= totalPages) break;
  }
  return all;
};

/**
 * Fetches all product pages (per_page=100, page=1.. until a page returns < 100
 * items or X-WP-TotalPages is reached, max 10 pages) and the categories, in
 * parallel; parses + groups. Throws on non-OK HTTP or no drinks at all.
 */
export const fetchDrinksMenu = async (fetchImpl: typeof fetch = (input, init) => fetch(input, init)): Promise<DrinksMenu> => {
  const [rawProducts, rawCategories] = await Promise.all([
    fetchAllProducts(fetchImpl),
    getJson(fetchImpl, `${DRINKS_API}/products/categories`).then((r) => r.body),
  ]);
  const seen = new Set<number>();
  const drinks: Drink[] = [];
  for (const raw of rawProducts) {
    const drink = parseStoreProduct(raw);
    if (drink && !seen.has(drink.productId)) {
      seen.add(drink.productId);
      drinks.push(drink);
    }
  }
  if (drinks.length === 0) throw new Error('Drinks feed: no drinks');
  return { fetchedAtMs: Date.now(), categories: groupDrinks(drinks, parseStoreCategories(rawCategories)) };
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const isDrink = (v: unknown): v is Drink =>
  isObj(v) && typeof v.productId === 'number' && typeof v.name === 'string' && typeof v.description === 'string'
  && typeof v.priceLei === 'number' && Number.isFinite(v.priceLei)
  && (v.image === null || (isObj(v.image) && typeof v.image.src === 'string' && typeof v.image.srcSet === 'string'))
  && typeof v.categoryId === 'number' && typeof v.categoryName === 'string' && Array.isArray(v.nutrition)
  && v.nutrition.every((n) => isObj(n) && typeof n.name === 'string' && typeof n.value === 'string');

const isCategory = (v: unknown): v is DrinkCategory =>
  isObj(v) && typeof v.id === 'number' && typeof v.name === 'string' && Array.isArray(v.drinks) && v.drinks.every(isDrink);

/** The cached menu, or null when missing, unreadable or the wrong shape. */
export const readDrinksCache = (): DrinksMenu | null => {
  try {
    const raw = localStorage.getItem(DRINKS_CACHE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isObj(parsed) || typeof parsed.fetchedAtMs !== 'number' || !Array.isArray(parsed.categories)) return null;
    if (!parsed.categories.every(isCategory)) return null;
    return { fetchedAtMs: parsed.fetchedAtMs, categories: parsed.categories };
  } catch {
    return null;
  }
};

/** Best effort: a full or disabled storage just means no cache. */
export const writeDrinksCache = (menu: DrinksMenu): void => {
  try {
    localStorage.setItem(DRINKS_CACHE_KEY, JSON.stringify(menu));
  } catch {
    // quota exceeded or private mode
  }
};
