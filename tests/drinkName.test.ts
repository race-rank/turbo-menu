import { describe, expect, it } from 'vitest';
import { splitDrinkSize } from '../src/services/drinkName';

describe('splitDrinkSize', () => {
  it.each([
    ['Guinness (440 ml)', 'Guinness', '440 ml'],
    ['Corona (330ml)', 'Corona', '330 ml'],
    ['Red Bull(250ml)', 'Red Bull', '250 ml'],
    ['Cricova – Vin Spumant Brut (750ml)', 'Cricova – Vin Spumant Brut', '750 ml'],
    ['Holsten Weizen (500 ml) – Nefiltrata', 'Holsten Weizen – Nefiltrata', '500 ml'],
    ['Alune (150g)', 'Alune', '150 g'],
    ['Nachos cu salsa (120g + 80g)', 'Nachos cu salsa', '120 g + 80 g'],
    ['Sos Salsa Nachos- extra(80g)', 'Sos Salsa Nachos- extra', '80 g'],
    ['Strawberry Iced Latte- – LV Cocos(240ml)', 'Strawberry Iced Latte- – LV Cocos', '240 ml'],
    ['Kamikaze ( 4 buc)', 'Kamikaze', '4 buc'],
    ['Aqua Carpatica Plata 0,5 l', 'Aqua Carpatica Plata', '0,5 l'],
    ['Prosecco 150 ml', 'Prosecco', '150 ml'],
    ['Wine (75 cl)', 'Wine', '75 cl'],
  ])('%s', (name, title, size) => {
    expect(splitDrinkSize(name)).toEqual({ title, size });
  });

  it('leaves names without a size alone', () => {
    expect(splitDrinkSize('Negroni')).toEqual({ title: 'Negroni', size: '' });
    expect(splitDrinkSize('Tatra Tea 52% (30ml)')).toEqual({ title: 'Tatra Tea 52%', size: '30 ml' });
    expect(splitDrinkSize('7UP – zero zahar (330ml)')).toEqual({ title: '7UP – zero zahar', size: '330 ml' });
    expect(splitDrinkSize('B52')).toEqual({ title: 'B52', size: '' });
    expect(splitDrinkSize('Cortado – LV Ovaz')).toEqual({ title: 'Cortado – LV Ovaz', size: '' });
  });

  it('never returns an empty title', () => {
    expect(splitDrinkSize('(330 ml)')).toEqual({ title: '(330 ml)', size: '' });
  });
});
