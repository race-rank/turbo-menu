// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= vi.fn();
Element.prototype.hasPointerCapture ??= () => false;
window.matchMedia ??= ((query: string) => ({
  matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
})) as unknown as typeof window.matchMedia;

const now = new Date(0);
const menu = vi.hoisted(() => ({
  createFlavor: vi.fn(async () => 'new'),
  updateFlavor: vi.fn(async () => undefined),
  updateRecommendedMix: vi.fn(async () => undefined),
  updateTobaccoType: vi.fn(async () => undefined),
}));
vi.mock('../src/services/menuService', () => ({
  getHookahs: vi.fn(async () => []),
  getTobaccoTypes: vi.fn(async () => [
    { id: 't1', name: 'Virginia', description: 'Virginia', type: 'virginia', image: '', strengthRange: { min: 1, max: 3 }, isActive: true, createdAt: now, updatedAt: now },
  ]),
  getFlavors: vi.fn(async () => [
    { id: 'f1', name: 'Soc', image: '', compatibleTobaccoTypes: ['virginia'], isActive: true, createdAt: now, updatedAt: now },
  ]),
  getRecommendedMixes: vi.fn(async () => [
    { id: 'm1', name: 'Berry Blast', price: 95, category: 'Fruity', mainImage: '', flavorImages: [''], bgColor: 'bg-teal-500', isActive: true, createdAt: now, updatedAt: now },
  ]),
  getFeaturedHookah: vi.fn(async () => undefined),
  createHookah: vi.fn(), createTobaccoType: vi.fn(), createRecommendedMix: vi.fn(),
  updateHookah: vi.fn(), deleteHookah: vi.fn(), deleteTobaccoType: vi.fn(), deleteFlavor: vi.fn(), deleteRecommendedMix: vi.fn(),
  publishMenuSnapshot: vi.fn(async () => undefined),
  setFeaturedHookah: vi.fn(), clearFeaturedHookah: vi.fn(),
  ...menu,
}));
vi.mock('../src/components/NavigationSidebar', () => ({ NavigationSidebar: () => null }));
vi.mock('../src/components/admin/CommunityMixesAdmin', () => ({ CommunityMixesAdmin: () => null }));
vi.mock('../src/contexts/SeasonalThemeContext', () => ({ useSeasonalTheme: () => ({ theme: 'default', setTheme: () => {}, christmas: false }) }));
vi.mock('../src/services/themeService', () => ({ setChristmasTheme: vi.fn() }));
vi.mock('../src/hooks/use-toast', () => ({ toast: vi.fn() }));

const { default: MenuManagement } = await import('../src/pages/MenuManagement');

const renderAdmin = async () => {
  render(<MemoryRouter><MenuManagement /></MemoryRouter>);
  await act(async () => {});
};
const openTab = (name: string) => {
  const tab = screen.getByRole('tab', { name });
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
};
const save = async () => {
  await act(async () => { fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' })); });
};

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('edits a flavour English name, with the built-in translation as the hint', async () => {
  await renderAdmin();
  openTab('Flavors');
  expect(screen.getByText('Elderflower')).toBeTruthy(); // the list shows the English name in use
  fireEvent.click(screen.getByRole('button', { name: /Edit/ }));
  const english = screen.getByLabelText('English name (optional)') as HTMLInputElement;
  expect(english.value).toBe('');
  expect(english.placeholder).toBe('Elderflower');
  fireEvent.change(english, { target: { value: '  Elder blossom ' } });
  await save();
  expect(menu.updateFlavor).toHaveBeenCalledWith('f1', expect.objectContaining({ name: 'Soc', nameEn: 'Elder blossom' }));
});

it('a new flavour can carry its English name', async () => {
  await renderAdmin();
  openTab('Flavors');
  fireEvent.click(screen.getByRole('button', { name: /Add Flavor/ }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Durian' } });
  fireEvent.change(screen.getByLabelText('English name (optional)'), { target: { value: 'Durian fruit' } });
  await save();
  expect(menu.createFlavor).toHaveBeenCalledWith(expect.objectContaining({ name: 'Durian', nameEn: 'Durian fruit' }));
});

it("edits a mix's \"What's in it\" line", async () => {
  await renderAdmin();
  openTab('Recommended Mixes');
  fireEvent.click(screen.getByRole('button', { name: /Edit/ }));
  fireEvent.change(screen.getByLabelText("What's in it (optional)"), { target: { value: 'Blueberry, raspberry and mint' } });
  await save();
  expect(menu.updateRecommendedMix).toHaveBeenCalledWith('m1', expect.objectContaining({ contents: 'Blueberry, raspberry and mint' }));
});

it('the tobacco description field says what the menu shows when it is left as the name', async () => {
  await renderAdmin();
  openTab('Tobacco Types');
  fireEvent.click(screen.getByRole('button', { name: /Edit/ }));
  expect(within(screen.getByRole('dialog')).getByText(/Light and sweet, the easiest start for first-timers\./)).toBeTruthy();
});
