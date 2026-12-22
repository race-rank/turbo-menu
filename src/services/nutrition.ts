/**
 * The feed's nutrition rows (Romanian labels, raw values such as "5.7092 g")
 * as display rows: English labels, whole numbers ("<1" under 1), zero rows and
 * the kJ row dropped. Pure.
 */
import type { NutritionRow } from './drinksFeed';

export interface NutritionLine { label: string; value: string }

const key = (label: string) =>
  label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

const ENGLISH: Record<string, string> = {
  'valoare energetica kcal': 'Energy (kcal)',
  grasimi: 'Fat',
  'acizi grasi saturati': 'Saturated fat',
  'acizi grasi mononesaturati': 'Monounsaturated fat',
  'acizi grasi polinesaturati': 'Polyunsaturated fat',
  amidon: 'Starch',
  polioli: 'Polyols',
  'acizi organici': 'Organic acids',
  glucide: 'Carbohydrates',
  zaharuri: 'Sugars',
  proteine: 'Protein',
  sare: 'Salt',
  fibre: 'Fibre',
  'alcool etilic': 'Alcohol',
};

const HIDDEN = new Set(['valoare energetica kj']);

/** English label; Salatrim and anything unknown keep their own name. */
export const nutritionLabel = (label: string): string => ENGLISH[key(label)] ?? label;

const NUMBER = /^(\d+(?:[.,]\d+)?)\s*(.*)$/;

/** null means the row is hidden (a zero). */
const formatValue = (raw: string): string | null => {
  const match = NUMBER.exec(raw.trim());
  if (!match) return raw;
  const n = Number(match[1].replace(',', '.'));
  if (n === 0) return null;
  const unit = match[2] ? ` ${match[2]}` : '';
  return `${n < 1 ? '<1' : String(Math.round(n))}${unit}`;
};

export const formatNutrition = (rows: NutritionRow[]): NutritionLine[] => {
  const out: NutritionLine[] = [];
  for (const row of rows) {
    if (HIDDEN.has(key(row.name))) continue;
    const value = formatValue(row.value);
    if (value !== null) out.push({ label: nutritionLabel(row.name), value });
  }
  return out;
};
