import { describe, expect, it } from "vitest";
import type { Product, Quote } from "../db/schema";
import { isExpired, serializeProduct } from "./serialize";

type QuoteStatusFields = Pick<Quote, "status" | "validUntil">;

function quote(partial: Partial<QuoteStatusFields>): QuoteStatusFields {
  return { status: "sent", validUntil: null, ...partial };
}

describe("serialize", () => {
  it("marca vencida una cotización enviada con fecha pasada", () => {
    expect(isExpired(quote({ status: "sent", validUntil: "2000-01-01" }))).toBe(true);
  });

  it("no marca vencida una cotización aceptada ni una sin fecha", () => {
    expect(isExpired(quote({ status: "accepted", validUntil: "2000-01-01" }))).toBe(false);
    expect(isExpired(quote({ status: "sent", validUntil: null }))).toBe(false);
  });

  it("no marca vencida una cotización con fecha futura", () => {
    expect(isExpired(quote({ status: "sent", validUntil: "2999-12-31" }))).toBe(false);
  });

  it("normaliza los números y detecta stock bajo", () => {
    const product = {
      id: "p1",
      sku: "A-1",
      name: "Producto",
      categoryId: null,
      brand: null,
      description: null,
      price: "12.50",
      cost: "8.00",
      stock: 3,
      minStock: 5,
      unit: "unidad",
      imageUrl: null,
      status: "active",
      createdAt: new Date(),
      updatedAt: new Date(),
    } as unknown as Product;

    const serialized = serializeProduct(product);

    expect(serialized.price).toBe(12.5);
    expect(serialized.cost).toBe(8);
    expect(serialized.lowStock).toBe(true);
  });
});
