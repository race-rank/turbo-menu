import { describe, expect, it } from 'vitest';
import { analyticsService } from '@/services/analyticsService';
import type { OrderDetails } from '@/services/orderService';
import type { CartItem } from '@/contexts/CartContext';

const hookah = (over: Partial<CartItem> = {}): CartItem =>
  ({ id: 'h', name: 'Mix', price: 45, quantity: 1, type: 'mix', hookah: 'Khalil', flavors: ['Mint'],
     tobaccoStrength: 3, hasLED: true, ...over } as CartItem);
const drink = (over: Partial<CartItem> = {}): CartItem =>
  ({ id: 'drink:1', name: 'Cola', price: 9.9, quantity: 1, type: 'drink', ...over } as CartItem);

const order = (items: CartItem[]): OrderDetails =>
  ({ orderId: 'o', items, total: 0, customerInfo: { uid: 'u' }, status: 'completed' } as OrderDetails);

describe('hookah analytics ignore drinks', () => {
  const orders = [order([...Array.from({ length: 10 }, () => hookah()), ...Array.from({ length: 10 }, () => drink())])];

  it('add-on percentages count hookahs only', () => {
    const led = analyticsService.calculateAddOnAnalytics(orders).find((a) => a.name === 'LED');
    expect(led).toMatchObject({ count: 10, percentage: 100 });
  });

  it('flavor, strength and hookah charts see no drinks', () => {
    expect(analyticsService.calculateFlavorAnalytics(orders)).toEqual([{ flavor: 'Mint', count: 10, percentage: 100 }]);
    expect(analyticsService.calculateTobaccoStrengthAnalytics(orders)).toEqual([{ strength: 3, count: 10, percentage: 100 }]);
    expect(analyticsService.calculateHookahAnalytics(orders)).toEqual([{ hookahName: 'Khalil', count: 10, revenue: 450 }]);
  });
});
