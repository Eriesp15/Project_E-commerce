import { describe, expect, it } from "vitest";
import { escapeCsv, parseCsv, toCsv } from "./csv";

describe("csv", () => {
  it("parsea filas y respeta comillas y comas", () => {
    const rows = parseCsv('sku,name,price\nA-1,"Cuaderno, profesional",10.5\nA-2,Simple,2\n');

    expect(rows).toEqual([
      ["sku", "name", "price"],
      ["A-1", "Cuaderno, profesional", "10.5"],
      ["A-2", "Simple", "2"],
    ]);
  });

  it("ignora líneas vacías y el BOM inicial", () => {
    const rows = parseCsv("\uFEFFa,b\n\n1,2\n");

    expect(rows).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("escapa comillas, comas y saltos de línea", () => {
    expect(escapeCsv("a,b")).toBe('"a,b"');
    expect(escapeCsv('dijo "hola"')).toBe('"dijo ""hola"""');
    expect(escapeCsv("linea\nnueva")).toBe('"linea\nnueva"');
    expect(escapeCsv(null)).toBe("");
  });

  it("genera un CSV a partir de encabezados y filas", () => {
    expect(toCsv(["a", "b"], [[1, "x,y"]])).toBe('a,b\n1,"x,y"');
  });
});
