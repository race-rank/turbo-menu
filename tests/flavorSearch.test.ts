import { describe, expect, it } from 'vitest';
import { searchFlavors } from '../src/services/flavorSearch';

const f = (name: string, nameEn?: string) => ({ name, nameEn });
const FLAVORS = [
  f('Struguri negri menta'), f('Cereale cu lapte'), f('Mar verde'), f('Strudel de Mere'),
  f('Pepene rosu'), f('Pepene Galben'), f('Capsuna'), f('Gem de Capsune'), f('Ceai roșu'),
  f('Blue ice'), f('Lamaie'), f('Caramel '), f('Something new'), f('Soc', 'Elder blossom'),
];
const names = (query: string) => searchFlavors(FLAVORS, query).map((x) => x.name.trim());

describe('searchFlavors', () => {
  it('a blank query keeps every flavour, in order', () => {
    expect(searchFlavors(FLAVORS, '   ')).toEqual(FLAVORS);
  });

  it('matches the Romanian name ignoring case and diacritics', () => {
    expect(names('ROSU')).toEqual(['Pepene rosu', 'Ceai roșu']);
    expect(names('ceai roșu')).toEqual(['Ceai roșu']);
  });

  it('matches the English name, typed in admin or drafted', () => {
    expect(names('cereal')).toEqual(['Cereale cu lapte']);
    expect(names('blossom')).toEqual(['Soc']);
    expect(names('elderflower')).toEqual([]); // the admin value replaces the draft
  });

  it('every word must match', () => {
    expect(names('pepene galben')).toEqual(['Pepene Galben']);
    expect(names('grape mint')).toEqual(['Struguri negri menta']);
    expect(names('grape lemon')).toEqual([]);
  });

  it('finds Romanian flavours through English synonyms, and back', () => {
    expect(names('mint')).toEqual(['Struguri negri menta']);
    expect(names('menta')).toContain('Struguri negri menta');
    expect(names('watermelon')).toEqual(['Pepene rosu']);
    expect(names('capsuni')).toEqual(['Capsuna', 'Gem de Capsune']);
    expect(names('apple')).toEqual(['Mar verde', 'Strudel de Mere']);
  });

  it('a synonym only matches at the start of a word', () => {
    // "mar" (apple) must not find "caramel".
    expect(names('apple')).not.toContain('Caramel');
  });

  it('ice and cool find icy and minty flavours', () => {
    expect(names('cool')).toEqual(['Struguri negri menta', 'Blue ice']);
  });

  it('ignores dash style', () => {
    expect(searchFlavors([f('Mix de 16 fructe')], '16–fruit')).toHaveLength(1);
  });
});
