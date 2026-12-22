import type { CartItem } from '@/contexts/CartContext';
import type { Drink } from '@/services/drinksFeed';

export const drinkComboId = (productId: number) => `drink:${productId}`;

/** A drink as a cart line. Price is taken at add time; the picture stays in the cart and never reaches the order. */
export const drinkCartItem = (drink: Drink, table: string): Omit<CartItem, 'quantity'> => ({
  id: drinkComboId(drink.productId),
  comboId: drinkComboId(drink.productId),
  type: 'drink',
  productId: drink.productId,
  name: drink.name,
  comboLabel: drink.name,
  price: drink.priceLei,
  image: drink.image?.src ?? '',
  table,
});

/** First item that can carry a rating: not a drink, has a comboId. */
export const ratedItemOf = <T extends { type?: string; comboId?: string }>(items: T[] | undefined): T | undefined =>
  items?.find((i) => i.type !== 'drink' && !!i.comboId);

/** "32 Lei" for whole prices, "12,50 Lei" otherwise (Romanian decimal comma). */
export const formatLei = (lei: number): string =>
  `${Number.isInteger(lei) ? String(lei) : lei.toFixed(2).replace('.', ',')} Lei`;
