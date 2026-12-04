import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { and, asc, count, desc, eq, gt, ilike, inArray, lte, or, sql } from "drizzle-orm";
import {
  categoryInputSchema,
  idParamSchema,
  productInputSchema,
  productQuerySchema,
} from "@business-hub/contracts";
import { db } from "../db/index.js";
import { productCategories, products } from "../db/schema.js";
import { config } from "../config.js";
import { AppError, asyncHandler, pageMeta, parse } from "../lib/http.js";
import { parseCsv, toCsv } from "../lib/csv.js";
import { serializeProduct } from "../lib/serialize.js";

export const productsRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (allowed.includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new AppError(422, "INVALID_FILE", "Solo se permiten imágenes JPG, PNG o WebP"));
    }
  },
});

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/* Categories -------------------------------------------------------- */

productsRouter.get(
  "/categories",
  asyncHandler(async (_req, res) => {
    const rows = await db.select().from(productCategories).orderBy(asc(productCategories.name));
    const counts = await db
      .select({ categoryId: products.categoryId, total: count() })
      .from(products)
      .groupBy(products.categoryId);
    const map = new Map(counts.map((item) => [item.categoryId, Number(item.total)]));
    res.json({ data: rows.map((row) => ({ ...row, productCount: map.get(row.id) ?? 0 })) });
  }),
);

productsRouter.post(
  "/categories",
  asyncHandler(async (req, res) => {
    const input = parse(categoryInputSchema, req.body);
    const base = slugify(input.name);
    const [existing] = await db
      .select({ id: productCategories.id })
      .from(productCategories)
      .where(eq(productCategories.name, input.name));
    if (existing) throw new AppError(409, "DUPLICATE_CATEGORY", "La categoría ya existe");

    let slug = base;
    let suffix = 1;
    while (
      (await db.select({ id: productCategories.id }).from(productCategories).where(eq(productCategories.slug, slug)))
        .length
    ) {
      slug = `${base}-${suffix}`;
      suffix += 1;
    }

    const [created] = await db
      .insert(productCategories)
      .values({ ...input, slug })
      .returning();
    res.status(201).json({ data: created });
  }),
);

productsRouter.patch(
  "/categories/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const input = parse(categoryInputSchema.partial(), req.body);
    const [updated] = await db
      .update(productCategories)
      .set(input)
      .where(eq(productCategories.id, id))
      .returning();
    if (!updated) throw new AppError(404, "NOT_FOUND", "Categoría no encontrada");
    res.json({ data: updated });
  }),
);

productsRouter.delete(
  "/categories/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const [{ total }] = await db
      .select({ total: count() })
      .from(products)
      .where(eq(products.categoryId, id));
    if (Number(total) > 0) {
      throw new AppError(
        409,
        "CATEGORY_IN_USE",
        "La categoría tiene productos asociados. Desactívala en lugar de eliminarla",
      );
    }
    const [deleted] = await db
      .delete(productCategories)
      .where(eq(productCategories.id, id))
      .returning();
    if (!deleted) throw new AppError(404, "NOT_FOUND", "Categoría no encontrada");
    res.json({ data: { ok: true } });
  }),
);

/* Products ---------------------------------------------------------- */

function buildFilters(query: ReturnType<typeof productQuerySchema.parse>) {
  const filters = [];
  if (query.categoryId) filters.push(eq(products.categoryId, query.categoryId));
  if (query.status) filters.push(eq(products.status, query.status));
  if (query.stock === "low") {
    filters.push(and(gt(products.stock, 0), lte(products.stock, products.minStock))!);
  }
  if (query.stock === "out") filters.push(eq(products.stock, 0));
  if (query.stock === "ok") filters.push(gt(products.stock, products.minStock));
  if (query.q) {
    const term = `%${query.q}%`;
    filters.push(or(ilike(products.name, term), ilike(products.sku, term), ilike(products.brand, term))!);
  }
  return filters.length ? and(...filters) : undefined;
}

productsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = parse(productQuerySchema, req.query);
    const where = buildFilters(query);
    const [rows, [{ total }]] = await Promise.all([
      db
        .select()
        .from(products)
        .where(where)
        .orderBy(desc(products.createdAt))
        .limit(query.pageSize)
        .offset((query.page - 1) * query.pageSize),
      db.select({ total: count() }).from(products).where(where),
    ]);
    res.json({
      data: rows.map(serializeProduct),
      meta: pageMeta(query.page, query.pageSize, Number(total)),
    });
  }),
);

productsRouter.get(
  "/alerts",
  asyncHandler(async (_req, res) => {
    const rows = await db
      .select()
      .from(products)
      .where(and(eq(products.status, "active"), lte(products.stock, products.minStock)))
      .orderBy(asc(products.stock))
      .limit(50);
    res.json({ data: rows.map(serializeProduct) });
  }),
);

productsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = parse(productInputSchema, req.body);
    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.sku, input.sku));
    if (existing) throw new AppError(409, "DUPLICATE_SKU", "Ya existe un producto con ese SKU");

    const [created] = await db
      .insert(products)
      .values({
        ...input,
        price: input.price.toFixed(2),
        cost: input.cost.toFixed(2),
        imageUrl: input.imageUrl || null,
      })
      .returning();
    res.status(201).json({ data: serializeProduct(created) });
  }),
);

productsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const input = parse(productInputSchema.partial(), req.body);
    if (input.sku) {
      const [existing] = await db
        .select({ id: products.id })
        .from(products)
        .where(and(eq(products.sku, input.sku), sql`${products.id} <> ${id}`));
      if (existing) throw new AppError(409, "DUPLICATE_SKU", "Ya existe un producto con ese SKU");
    }

    const [updated] = await db
      .update(products)
      .set({
        ...input,
        price: input.price !== undefined ? input.price.toFixed(2) : undefined,
        cost: input.cost !== undefined ? input.cost.toFixed(2) : undefined,
        imageUrl: input.imageUrl === "" ? null : input.imageUrl,
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();
    if (!updated) throw new AppError(404, "NOT_FOUND", "Producto no encontrado");
    res.json({ data: serializeProduct(updated) });
  }),
);

productsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const [updated] = await db
      .update(products)
      .set({ status: "inactive", updatedAt: new Date() })
      .where(eq(products.id, id))
      .returning();
    if (!updated) throw new AppError(404, "NOT_FOUND", "Producto no encontrado");
    res.json({ data: serializeProduct(updated) });
  }),
);

/* CSV --------------------------------------------------------------- */

const CSV_HEADERS = [
  "sku",
  "name",
  "category",
  "brand",
  "description",
  "price",
  "cost",
  "stock",
  "min_stock",
  "unit",
  "image_url",
  "status",
];

productsRouter.get(
  "/export/csv",
  asyncHandler(async (req, res) => {
    const query = parse(productQuerySchema, req.query);
    const where = buildFilters(query);
    const rows = await db.select().from(products).where(where).orderBy(asc(products.name));
    const categories = await db.select().from(productCategories);
    const categoryMap = new Map(categories.map((category) => [category.id, category.name]));

    const csv = toCsv(
      CSV_HEADERS,
      rows.map((row) => [
        row.sku,
        row.name,
        categoryMap.get(row.categoryId ?? "") ?? "",
        row.brand ?? "",
        row.description ?? "",
        row.price,
        row.cost,
        row.stock,
        row.minStock,
        row.unit,
        row.imageUrl ?? "",
        row.status,
      ]),
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="productos.csv"');
    res.send(csv);
  }),
);

productsRouter.get("/template/csv", (_req, res) => {
  const sample = [
    ["LIB-001", "Cuaderno profesional 100 hojas", "Papelería", "Marca Demo", "Cuaderno cosido", "18.50", "11.00", "40", "10", "unidad", "", "active"],
  ];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="plantilla-productos.csv"');
  res.send(toCsv(CSV_HEADERS, sample));
});

productsRouter.post(
  "/import/csv",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new AppError(422, "FILE_REQUIRED", "Adjunta un archivo CSV");

    const rows = parseCsv(req.file.buffer.toString("utf8"));
    if (rows.length < 2) throw new AppError(422, "EMPTY_FILE", "El archivo no tiene filas de datos");
    if (rows.length - 1 > 1000) {
      throw new AppError(422, "TOO_MANY_ROWS", "El archivo supera el límite de 1,000 filas");
    }

    const headers = rows[0].map((header) => header.toLowerCase().trim());
    const required = ["sku", "name", "price"];
    const missing = required.filter((header) => !headers.includes(header));
    if (missing.length) {
      throw new AppError(422, "INVALID_HEADERS", `Faltan columnas obligatorias: ${missing.join(", ")}`);
    }

    const categories = await db.select().from(productCategories);
    const categoryByName = new Map(categories.map((category) => [category.name.toLowerCase(), category.id]));
    const errors: { row: number; field: string; message: string }[] = [];
    const seenSkus = new Set<string>();
    const values: (typeof products.$inferInsert)[] = [];

    rows.slice(1).forEach((cells, index) => {
      const rowNumber = index + 2;
      const record: Record<string, string> = {};
      headers.forEach((header, columnIndex) => {
        record[header] = cells[columnIndex] ?? "";
      });

      if (record.sku && seenSkus.has(record.sku)) {
        errors.push({ row: rowNumber, field: "sku", message: "SKU duplicado dentro del archivo" });
        return;
      }

      const parsed = productInputSchema.safeParse({
        sku: record.sku,
        name: record.name,
        brand: record.brand || null,
        description: record.description || null,
        price: record.price,
        cost: record.cost || 0,
        stock: record.stock || 0,
        minStock: record.min_stock || 0,
        unit: record.unit || "unidad",
        imageUrl: record.image_url || null,
        status: record.status || "active",
      });

      if (!parsed.success) {
        parsed.error.issues.forEach((issue) => {
          errors.push({
            row: rowNumber,
            field: issue.path.join(".") || "fila",
            message: issue.message,
          });
        });
        return;
      }

      const categoryName = (record.category || "").toLowerCase();
      if (categoryName && !categoryByName.has(categoryName)) {
        errors.push({
          row: rowNumber,
          field: "category",
          message: `Categoría desconocida: ${record.category}`,
        });
        return;
      }

      seenSkus.add(record.sku);
      values.push({
        ...parsed.data,
        categoryId: categoryName ? categoryByName.get(categoryName) : null,
        price: parsed.data.price.toFixed(2),
        cost: parsed.data.cost.toFixed(2),
        imageUrl: parsed.data.imageUrl || null,
      });
    });

    if (values.length) {
      const existing = await db
        .select({ sku: products.sku })
        .from(products)
        .where(inArray(products.sku, values.map((value) => value.sku)));
      existing.forEach((row) => {
        errors.push({ row: 0, field: "sku", message: `El SKU ${row.sku} ya existe en el catálogo` });
      });
    }

    if (errors.length) {
      throw new AppError(422, "CSV_VALIDATION_ERROR", "El archivo tiene errores y no se importó", errors.map((error) => ({
        field: `fila ${error.row} · ${error.field}`,
        message: error.message,
      })));
    }

    await db.transaction(async (tx) => {
      await tx.insert(products).values(values);
    });

    res.status(201).json({ data: { imported: values.length } });
  }),
);

/* Image upload ------------------------------------------------------ */

productsRouter.post(
  "/upload/image",
  upload.single("image"),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new AppError(422, "FILE_REQUIRED", "Adjunta una imagen");
    const extension = req.file.mimetype === "image/png" ? "png" : req.file.mimetype === "image/webp" ? "webp" : "jpg";
    const filename = `${crypto.randomUUID()}.${extension}`;
    const directory = path.resolve(process.cwd(), config.uploadDir);
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, filename), req.file.buffer);
    res.status(201).json({ data: { url: `/uploads/${filename}` } });
  }),
);
