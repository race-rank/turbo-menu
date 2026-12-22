import { describe, expect, it } from 'vitest';
import { formatNutrition, nutritionLabel } from '../src/services/nutrition';

describe('nutritionLabel', () => {
  it('translates every known label', () => {
    const table: Array<[string, string]> = [
      ['Valoare energetică kcal', 'Energy (kcal)'],
      ['Grăsimi', 'Fat'],
      ['Acizi grași saturați', 'Saturated fat'],
      ['Acizi grași mononesaturați', 'Monounsaturated fat'],
      ['Acizi grași polinesaturați', 'Polyunsaturated fat'],
      ['Amidon', 'Starch'],
      ['Polioli', 'Polyols'],
      ['Acizi organici', 'Organic acids'],
      ['Glucide', 'Carbohydrates'],
      ['Zaharuri', 'Sugars'],
      ['Proteine', 'Protein'],
      ['Sare', 'Salt'],
      ['Fibre', 'Fibre'],
      ['Alcool etilic', 'Alcohol'],
    ];
    for (const [ro, en] of table) expect(nutritionLabel(ro)).toBe(en);
  });

  it('ignores diacritics and case, keeps Salatrim and unknown labels', () => {
    expect(nutritionLabel('Grasimi')).toBe('Fat');
    expect(nutritionLabel('acizi grasi saturati')).toBe('Saturated fat');
    expect(nutritionLabel('Salatrim')).toBe('Salatrim');
    expect(nutritionLabel('Cofeină')).toBe('Cofeină');
  });
});

describe('formatNutrition', () => {
  it('rounds to whole numbers and keeps the unit', () => {
    expect(formatNutrition([
      { name: 'Valoare energetică kcal', value: '98.268' },
      { name: 'Grăsimi', value: '5.7092 g' },
      { name: 'Glucide', value: '9,5 g' },
      { name: 'Proteine', value: '1.4 g' },
    ])).toEqual([
      { label: 'Energy (kcal)', value: '98' },
      { label: 'Fat', value: '6 g' },
      { label: 'Carbohydrates', value: '10 g' },
      { label: 'Protein', value: '1 g' },
    ]);
  });

  it('shows values under 1 as "<1"', () => {
    expect(formatNutrition([{ name: 'Sare', value: '0.0951 g' }, { name: 'Fibre', value: '0.5' }])).toEqual([
      { label: 'Salt', value: '<1 g' },
      { label: 'Fibre', value: '<1' },
    ]);
  });

  it('hides zero rows and the kJ row', () => {
    expect(formatNutrition([
      { name: 'Valoare energetică kj', value: '410.5025' },
      { name: 'Valoare energetică kJ', value: '12' },
      { name: 'Zaharuri', value: '0 g' },
      { name: 'Amidon', value: '0' },
      { name: 'Alcool etilic', value: '0.000 g' },
      { name: 'Zaharuri', value: '8.1877 g' },
    ])).toEqual([{ label: 'Sugars', value: '8 g' }]);
  });

  it('keeps a value that is not a number as given', () => {
    expect(formatNutrition([{ name: 'Proteine', value: 'urme' }])).toEqual([{ label: 'Protein', value: 'urme' }]);
  });

  it('is empty for no rows', () => {
    expect(formatNutrition([])).toEqual([]);
  });
});
