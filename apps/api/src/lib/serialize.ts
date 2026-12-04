import type { Activity, Opportunity, Product, Quote, QuoteItem } from "../db/schema.js";

export function num(value: string | number | null | undefined): number {
  return Number(value ?? 0);
}

export function serializeProduct(product: Product) {
  return {
    ...product,
    price: num(product.price),
    cost: num(product.cost),
    stock: Number(product.stock),
    minStock: Number(product.minStock),
    lowStock: Number(product.stock) <= Number(product.minStock),
  };
}

export function serializeOpportunity(opportunity: Opportunity) {
  return { ...opportunity, amount: num(opportunity.amount) };
}

export function serializeQuoteItem(item: QuoteItem) {
  return {
    ...item,
    quantity: num(item.quantity),
    unitPrice: num(item.unitPrice),
    discountPercent: num(item.discountPercent),
    lineTotal: num(item.lineTotal),
  };
}

export function isExpired(quote: Pick<Quote, "status" | "validUntil">): boolean {
  if (quote.status !== "sent" || !quote.validUntil) return false;
  return quote.validUntil < new Date().toISOString().slice(0, 10);
}

export function serializeQuote(quote: Quote, items: QuoteItem[] = []) {
  return {
    ...quote,
    subtotal: num(quote.subtotal),
    taxRate: num(quote.taxRate),
    taxAmount: num(quote.taxAmount),
    total: num(quote.total),
    expired: isExpired(quote),
    displayStatus: isExpired(quote) ? "expired" : quote.status,
    items: items.map(serializeQuoteItem),
  };
}

export function serializeActivity(activity: Activity) {
  const overdue =
    !activity.completedAt && activity.dueAt ? new Date(activity.dueAt).getTime() < Date.now() : false;
  return { ...activity, overdue };
}
