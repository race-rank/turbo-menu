/**
 * Pure parser for the turbolife.ro WooCommerce Store API (products and
 * categories). No DOM, no network. Feed text is plain text afterwards and must
 * only ever be rendered as text, never as HTML.
 * Pinned by contract/vectors/drinks.json.
 */

export interface DrinkImage { src: string; srcSet: string }
export interface NutritionRow { name: string; value: string }
export interface Drink {
  productId: number;
  name: string;
  description: string;
  priceLei: number;
  image: DrinkImage | null;
  /** 0 = no category. */
  categoryId: number;
  /** 'Other' when none. */
  categoryName: string;
  nutrition: NutritionRow[];
}
export interface DrinkCategory { id: number; name: string; drinks: Drink[] }

export const OTHER_CATEGORY = { id: 0, name: 'Other' } as const;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…',
};

const codePointToString = (cp: number, fallback: string): string =>
  Number.isInteger(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : fallback;

/**
 * Decode HTML entities (named: amp lt gt quot apos nbsp ndash mdash rsquo lsquo
 * rdquo ldquo hellip; numeric &#NNN; &#xHH;) and strip tags; collapse
 * whitespace; trim. Tags are stripped before decoding, so an encoded `&lt;b&gt;`
 * survives as the text "<b>". Unknown named entities are left as-is.
 */
export const cleanFeedText = (raw: string | null | undefined): string => {
  if (typeof raw !== 'string' || raw === '') return '';
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, body: string) => {
      if (body[0] === '#') {
        const cp = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
        return codePointToString(cp, match);
      }
      return NAMED_ENTITIES[body] ?? match;
    })
    .replace(/\s+/g, ' ')
    .trim();
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0;

const parsePrice = (prices: unknown): number | null => {
  if (!isObj(prices)) return null;
  const { price } = prices;
  if (typeof price !== 'string' && typeof price !== 'number') return null;
  if (typeof price === 'string' && price.trim() === '') return null;
  const minor = Number(prices.currency_minor_unit ?? 2);
  const lei = Number(price) / 10 ** minor;
  return Number.isFinite(lei) && lei >= 0 ? lei : null;
};

const parseImage = (images: unknown): DrinkImage | null => {
  if (!Array.isArray(images)) return null;
  const first = images.find((i) => isObj(i) && typeof i.thumbnail === 'string');
  if (!first) return null;
  const src = first.thumbnail as string;
  if (!src.startsWith('https://')) return null;
  return { src, srcSet: typeof first.srcset === 'string' ? first.srcset : '' };
};

const parseNutrition = (attributes: unknown): NutritionRow[] => {
  if (!Array.isArray(attributes)) return [];
  const rows: NutritionRow[] = [];
  for (const a of attributes) {
    if (!isObj(a) || !Array.isArray(a.terms) || !isObj(a.terms[0])) continue;
    const name = cleanFeedText(typeof a.name === 'string' ? a.name : '');
    const value = cleanFeedText(typeof a.terms[0].name === 'string' ? a.terms[0].name : '');
    if (name && value) rows.push({ name, value });
  }
  return rows;
};

/** One Store API product → Drink, or null when it has no id, no name or no valid price. */
export const parseStoreProduct = (raw: unknown): Drink | null => {
  if (!isObj(raw) || !isId(raw.id)) return null;
  const name = cleanFeedText(typeof raw.name === 'string' ? raw.name : '');
  if (!name) return null;
  const priceLei = parsePrice(raw.prices);
  if (priceLei === null) return null;

  const firstCategory = Array.isArray(raw.categories) ? raw.categories[0] : undefined;
  const categoryId = isObj(firstCategory) && isId(firstCategory.id) ? firstCategory.id : OTHER_CATEGORY.id;
  const categoryName = categoryId === OTHER_CATEGORY.id
    ? OTHER_CATEGORY.name
    : cleanFeedText(typeof firstCategory?.name === 'string' ? firstCategory.name : '') || OTHER_CATEGORY.name;

  return {
    productId: raw.id,
    name,
    description: cleanFeedText(typeof raw.short_description === 'string' ? raw.short_description : ''),
    priceLei,
    image: parseImage(raw.images),
    categoryId,
    categoryName,
    nutrition: parseNutrition(raw.attributes),
  };
};

/** Category list from the categories endpoint: [{id, name}] with names cleaned. Bad entries skipped. */
export const parseStoreCategories = (raw: unknown): Array<{ id: number; name: string }> => {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ id: number; name: string }> = [];
  for (const c of raw) {
    if (!isObj(c) || !isId(c.id) || typeof c.name !== 'string') continue;
    const name = cleanFeedText(c.name);
    if (name) out.push({ id: c.id, name });
  }
  return out;
};

const byName = (a: string, b: string) => a.localeCompare(b, 'ro');

/**
 * Groups drinks into categories that have drinks, sorted by name with
 * localeCompare(…, 'ro'); drinks inside sorted by name (ties by productId);
 * 'Other' (id 0, or an id missing from the list) last.
 */
export const groupDrinks = (
  drinks: Drink[],
  categories: Array<{ id: number; name: string }>,
): DrinkCategory[] => {
  const known = new Map<number, string>();
  for (const c of categories) if (c.id !== OTHER_CATEGORY.id) known.set(c.id, c.name);

  const buckets = new Map<number, Drink[]>();
  for (const d of drinks) {
    const id = known.has(d.categoryId) ? d.categoryId : OTHER_CATEGORY.id;
    const list = buckets.get(id) ?? [];
    list.push(d);
    buckets.set(id, list);
  }

  const sortDrinks = (list: Drink[]) =>
    [...list].sort((a, b) => byName(a.name, b.name) || a.productId - b.productId);

  const grouped: DrinkCategory[] = [];
  for (const [id, list] of buckets) {
    if (id === OTHER_CATEGORY.id) continue;
    grouped.push({ id, name: known.get(id)!, drinks: sortDrinks(list) });
  }
  grouped.sort((a, b) => byName(a.name, b.name) || a.id - b.id);

  const other = buckets.get(OTHER_CATEGORY.id);
  if (other) grouped.push({ id: OTHER_CATEGORY.id, name: OTHER_CATEGORY.name, drinks: sortDrinks(other) });
  return grouped;
};
