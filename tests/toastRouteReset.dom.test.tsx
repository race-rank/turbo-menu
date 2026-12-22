// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { toast, useToast } from '../src/hooks/use-toast';
import { ToastRouteReset } from '../src/components/ToastRouteReset';

let go: (path: string) => void = () => {};
const Nav = () => { go = useNavigate(); return null; };
let openToasts: string[] = [];
const Probe = () => {
  openToasts = useToast().toasts.filter((t) => t.open).map((t) => String(t.title));
  return null;
};
const renderApp = () => render(
  <MemoryRouter initialEntries={['/table-5']}>
    <Nav />
    <Probe />
    <ToastRouteReset />
  </MemoryRouter>,
);

afterEach(() => { cleanup(); vi.useRealTimers(); });

it('dismisses a toast when the route changes, so none lingers onto the cart', () => {
  vi.useFakeTimers();
  renderApp();
  act(() => { toast({ title: 'Maximum flavors reached' }); });
  expect(openToasts).toEqual(['Maximum flavors reached']);
  act(() => { vi.advanceTimersByTime(2000); });
  act(() => { go('/cart'); });
  expect(openToasts).toEqual([]);
});

it('keeps a toast raised in the same tap that navigates ("Saved", then go to the account)', () => {
  vi.useFakeTimers();
  renderApp();
  act(() => {
    toast({ title: 'Saved to favourites' });
    go('/account');
  });
  expect(openToasts).toEqual(['Saved to favourites']);
});
