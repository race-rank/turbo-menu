/**
 * English flavour names. Most flavour names on the menu are Romanian; tourists
 * could not read them. These are drafts shipped in code: a name typed in admin
 * (`DatabaseFlavor.nameEn`) wins over the draft, and the draft wins over
 * nothing. Brand names and names already in English map to themselves.
 * Pure.
 */
import { normalizeSearch } from './drinkSearch';

/** The lookup key: trimmed, single spaces, lowercase, no diacritics. */
export const flavorKey = (name: string): string => normalizeSearch(name);

/** Normalised Romanian name → English. Covers the 121 flavours on the menu on 2026-12-22. */
export const FLAVOR_NAMES_EN: Readonly<Record<string, string>> = {
  'violete': 'Violet',
  'fructe de padure': 'Forest fruits',
  'lamaie tonic': 'Lemon tonic',
  'napolitane cu lamaie': 'Lemon wafers',
  'ciocolata neagra': 'Dark chocolate',
  'lychee': 'Lychee',
  'lady killer': 'Lady Killer',
  'gem de capsune': 'Strawberry jam',
  'irish cream': 'Irish Cream',
  'parfum de cirese': 'Cherry aroma',
  'bubblegum': 'Bubblegum',
  'cereale cu lapte': 'Cereal with milk',
  'lavanda': 'Lavender',
  'mango': 'Mango',
  'carribean rum': 'Carribean Rum',
  'fructul dragonului': 'Dragon fruit',
  'capsune cocos': 'Strawberry coconut',
  'kinder bueno': 'Kinder Bueno',
  'ghimbir': 'Ginger',
  'hazelnuts': 'Hazelnuts',
  'cheesecake': 'Cheesecake',
  'coacaze': 'Blackcurrant',
  'pere': 'Pear',
  'cola': 'Cola',
  'parfum de trandafiri': 'Rose aroma',
  'fructul pasiunii': 'Passion fruit',
  'whisky': 'Whisky',
  'sour berrys': 'Sour Berrys',
  'blue ice': 'Blue ice',
  'orez cu lapte': 'Rice pudding',
  'ceai verde': 'Green tea',
  'mar verde': 'Green apple',
  'tarta de lamaie': 'Lemon tart',
  'portocala': 'Orange',
  'agava cactus': 'Agave cactus',
  'papaya': 'Papaya',
  'migdale sofran': 'Almond and saffron',
  'love66': 'Love66',
  'piersica': 'Peach',
  'lamaie': 'Lemon',
  'lapte cu scortisoara': 'Cinnamon milk',
  'caramel': 'Caramel',
  'ananas': 'Pineapple',
  'cane mint': 'Cane Mint',
  'parfum de vanilie afumata': 'Smoked vanilla',
  'inghetata': 'Ice cream',
  'rocketman': 'Rocketman',
  'cactus': 'Cactus',
  'afine': 'Blueberry',
  'ciocolata alba cu zmeura': 'White chocolate and raspberry',
  'capsuna': 'Strawberry',
  'strudel de mere': 'Apple strudel',
  'tarhon': 'Tarragon',
  'struguri': 'Grape',
  'aperol spritz': 'Aperol Spritz',
  'migdale': 'Almond',
  'jeleu de cola': 'Cola jelly',
  'trabuc': 'Cigar',
  'iaurt de ananas': 'Pineapple yogurt',
  'cactus absint': 'Cactus absinthe',
  'struguri negri menta': 'Black grape and mint',
  'pepene rosu': 'Watermelon',
  'banana smoothie': 'Banana Smoothie',
  'papaya sorbet': 'Papaya Sorbet',
  'vanilie': 'Vanilla',
  'porumb': 'Sweet corn',
  'pomelo': 'Pomelo',
  'ceai rosu': 'Red tea',
  'hawaii': 'Hawaii',
  'banana': 'Banana',
  'lapte condensat': 'Condensed milk',
  'mure': 'Blackberry',
  'lime': 'Lime',
  'gref': 'Grapefruit',
  'ceai de iasomie': 'Jasmine tea',
  'smochin': 'Fig',
  'trabuc vanilie': 'Vanilla cigar',
  'sour berries': 'Sour Berries',
  'bergamot': 'Bergamot',
  'vodka cafea': 'Coffee vodka',
  'jeleu de lamaie': 'Lemon jelly',
  'aloe vera': 'Aloe Vera',
  'placinta de dovleac': 'Pumpkin pie',
  'busuioc': 'Basil',
  'kashmir cu piersica': 'Kashmir peach',
  'black olive': 'Black Olive',
  'zmeura': 'Raspberry',
  'soc': 'Elderflower',
  'energizant': 'Energy drink',
  'gem de caise': 'Apricot jam',
  'code red': 'Code Red',
  'cocos': 'Coconut',
  'pinkman': 'Pinkman',
  'cirese': 'Cherry',
  'iaurt de capsune': 'Strawberry yogurt',
  'miere': 'Honey',
  'trandafir': 'Rose',
  'gref roz': 'Pink grapefruit',
  'jager': 'Jager',
  'brad': 'Pine',
  'brownie': 'Brownie',
  'mix de 16 fructe': '16-fruit mix',
  'guava': 'Guava',
  'pepene galben': 'Melon',
  'rubarba': 'Rhubarb',
  'portocala rosie': 'Blood orange',
  'baclava': 'Baklava',
  'lemongrass': 'Lemongrass',
  'kiwi rosu': 'Red kiwi',
  'iaurt de piersici': 'Peach yogurt',
  'cinamon roll': 'Cinamon Roll',
  'kiwi': 'Kiwi',
  'vafe belgiene': 'Belgian waffles',
  'tiramisu': 'Tiramisu',
  'skittles': 'Skittles',
  'bujor': 'Peony',
  'fistic': 'Pistachio',
  'champagne': 'Champagne',
  'biscuiti cu lapte': 'Cookies and milk',
  'agrese': 'Gooseberry',
  // Not on the menu today, but the obvious next one.
  'menta': 'Mint',
};

interface NamedFlavor { name: string; nameEn?: string }

/** The English name: typed in admin, else the draft, else undefined. */
export const flavorNameEn = (flavor: NamedFlavor): string | undefined =>
  flavor.nameEn?.trim() || FLAVOR_NAMES_EN[flavorKey(flavor.name)] || undefined;

/**
 * What a flavour card shows: the English name first, and the Romanian name
 * below it when it differs. Without an English name, the Romanian name alone.
 */
export const flavorLabels = (flavor: NamedFlavor): { primary: string; secondary?: string } => {
  const name = flavor.name.trim().replace(/\s+/g, ' ');
  const english = flavorNameEn(flavor);
  if (!english || flavorKey(english) === flavorKey(name)) return { primary: english ?? name };
  return { primary: english, secondary: name };
};

/**
 * A cart or order line such as "Pere 50%" shown in English ("Pear 50%").
 * Orders keep the Romanian names for staff; only the customer's view changes.
 * Uses the drafts only: a cart line carries just the name, not the admin
 * override, so unknown names pass through unchanged.
 */
export const flavorLineEn = (line: string): string => {
  // name, then the Mix hookah's " (Virginia)" tag, then " 30%".
  const m = /^(.*?)(\s+\([^)]*\))?(\s+\d+%)?$/.exec(line.trim());
  if (!m) return line;
  const english = FLAVOR_NAMES_EN[flavorKey(m[1])];
  return english ? `${english}${m[2] ?? ''}${m[3] ?? ''}` : line;
};

/**
 * A combo label ("Mix · Pepene rosu (Virginia) 30%, Lamaie 70%", built by
 * comboDisplay.buildComboLabel) with each flavour in English. Labels with
 * no " · " (recommended mixes, "Custom Mix") are returned unchanged.
 */
export const comboLabelEn = (label: string): string => {
  const at = label.indexOf(' · ');
  if (at < 0) return label;
  const flavours = label.slice(at + 3).split(', ').map(flavorLineEn).join(', ');
  return `${label.slice(0, at)} · ${flavours}`;
};
