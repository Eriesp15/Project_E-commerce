import Decimal from "decimal.js";

Decimal.set({ rounding: Decimal.ROUND_HALF_UP });

export type MoneyItem = {
  quantity: number | string;
  unitPrice: number | string;
  discountPercent: number | string;
};

export function round2(value: Decimal.Value): string {
  return new Decimal(value).toDecimalPlaces(2).toFixed(2);
}

export function lineTotal(item: MoneyItem): string {
  const quantity = new Decimal(item.quantity);
  const price = new Decimal(item.unitPrice);
  const discount = new Decimal(item.discountPercent).div(100);
  return round2(quantity.mul(price).mul(new Decimal(1).minus(discount)));
}

export function computeTotals(items: MoneyItem[], taxRate: number | string) {
  const subtotal = items.reduce(
    (acc, item) => acc.plus(new Decimal(lineTotal(item))),
    new Decimal(0),
  );
  const taxAmount = subtotal.mul(new Decimal(taxRate)).div(100);
  const total = subtotal.plus(taxAmount);
  return {
    subtotal: round2(subtotal),
    taxAmount: round2(taxAmount),
    total: round2(total),
  };
}

export function money(value: string | number | null | undefined): number {
  return Number(value ?? 0);
}
