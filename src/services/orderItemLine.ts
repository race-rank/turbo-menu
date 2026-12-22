/** Display helpers for order lines, shared by the admin card, tracker and order history. */
export interface OrderLineItem {
  name: string;
  quantity?: number;
  type?: string;
}

const quantityOf = (item: OrderLineItem): number =>
  Number.isInteger(item.quantity) && (item.quantity as number) > 0 ? (item.quantity as number) : 1;

/** Admin line: always the quantity, drinks marked so the bar spots them. "🍹 2x Bailey’s Dream". */
export const formatOrderItemLine = (item: OrderLineItem): string =>
  `${item.type === 'drink' ? '🍹 ' : ''}${quantityOf(item)}x ${item.name}`;

/** Customer-facing name: "3× Cola" when more than one, else just the name. */
export const formatItemName = (item: OrderLineItem): string => {
  const n = quantityOf(item);
  return n > 1 ? `${n}× ${item.name}` : item.name;
};

export const totalQuantity = (items: OrderLineItem[]): number =>
  items.reduce((sum, item) => sum + quantityOf(item), 0);

/** Rounds to bani so 9.90 × 3 reads 29.7, not 29.700000000000003. */
const roundLei = (lei: number): number => Math.round(lei * 100) / 100;

export const lineTotal = (item: OrderLineItem & { price: number }): number => roundLei(item.price * quantityOf(item));

export const cartTotal = (items: (OrderLineItem & { price: number })[]): number =>
  roundLei(items.reduce((sum, item) => sum + lineTotal(item), 0));
