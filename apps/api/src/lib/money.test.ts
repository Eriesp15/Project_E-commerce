import { describe, expect, it } from "vitest";
import { computeTotals, lineTotal, money, round2 } from "./money";

describe("money", () => {
  it("redondea a dos decimales con half-up", () => {
    expect(round2("1.005")).toBe("1.01");
    expect(round2(2.344)).toBe("2.34");
    expect(round2(2.345)).toBe("2.35");
  });

  it("calcula el total de una línea con descuento", () => {
    expect(lineTotal({ quantity: 5, unitPrice: 15.5, discountPercent: 5 })).toBe("73.63");
  });

  it("calcula subtotal, impuesto y total", () => {
    const totals = computeTotals(
      [
        { quantity: 3, unitPrice: 20, discountPercent: 0 },
        { quantity: 2, unitPrice: 10, discountPercent: 50 },
      ],
      13,
    );

    expect(totals).toEqual({ subtotal: "70.00", taxAmount: "9.10", total: "79.10" });
  });

  it("trata valores nulos como cero", () => {
    expect(money(null)).toBe(0);
    expect(money(undefined)).toBe(0);
    expect(money("12.5")).toBe(12.5);
  });
});
