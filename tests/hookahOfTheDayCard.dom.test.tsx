// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import React from 'react';
import { afterEach, expect, it } from 'vitest';
import { HookahOfTheDayCard } from '../src/components/HookahOfTheDayCard';

afterEach(cleanup);
const hookah = { id: 'h', name: 'House special', price: 90, image: '', isActive: true, createdAt: new Date(0), updatedAt: new Date(0) };

it('shows no strength badge when the tobacco is unknown', () => {
  render(<HookahOfTheDayCard resolved={{ hookah, promoText: undefined } as never} onOrder={() => {}} />);
  expect(within(screen.getByTestId('hookah-of-the-day')).queryByTestId('strength-badge')).toBeNull();
});
