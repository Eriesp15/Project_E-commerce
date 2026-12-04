import { Router } from "express";
import { and, count, desc, eq, gte, ilike, lte, or, sql } from "drizzle-orm";
import {
  idParamSchema,
  quoteInputSchema,
  quoteQuerySchema,
  quoteStatusSchema,
} from "@business-hub/contracts";
import { z } from "zod";
import { db } from "../db/index.js";
import { customers, products, quoteItems, quotes } from "../db/schema.js";
import { AppError, addDaysISO, asyncHandler, pageMeta, parse, todayISO } from "../lib/http.js";
import { computeTotals, lineTotal, round2 } from "../lib/money.js";
import { serializeQuote, serializeQuoteItem } from "../lib/serialize.js";

export const quotesRouter = Router();

async function nextQuoteNumber(): Promise<string> {
  const result = await db.execute(sql`select nextval('quote_number_seq') as value`);
  const value = Number((result.rows[0] as { value: string | number }).value);
  return `COT-${new Date().getFullYear()}-${String(value).padStart(4, "0")}`;
}

async function loadQuote(id: string) {
  const [quote] = await db.select().from(quotes).where(eq(quotes.id, id));
  if (!quote) throw new AppError(404, "NOT_FOUND", "Cotización no encontrada");
  const items = await db
    .select()
    .from(quoteItems)
    .where(eq(quoteItems.quoteId, id))
    .orderBy(quoteItems.position);
  return { quote, items };
}

quotesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = parse(quoteQuerySchema, req.query);
    const filters = [];
    if (query.status === "expired") {
      filters.push(and(eq(quotes.status, "sent"), lte(quotes.validUntil, todayISO()))!);
    } else if (query.status) {
      filters.push(eq(quotes.status, query.status));
    }
    if (query.customerId) filters.push(eq(quotes.customerId, query.customerId));
    if (query.from) filters.push(gte(quotes.issueDate, query.from));
    if (query.to) filters.push(lte(quotes.issueDate, query.to));
    if (query.q) {
      const term = `%${query.q}%`;
      filters.push(or(ilike(quotes.number, term), ilike(customers.name, term))!);
    }
    const where = filters.length ? and(...filters) : undefined;

    const rows = await db
      .select({ quote: quotes, customerName: customers.name })
      .from(quotes)
      .leftJoin(customers, eq(quotes.customerId, customers.id))
      .where(where)
      .orderBy(desc(quotes.issueDate), desc(quotes.createdAt))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize);

    const [{ total }] = await db
      .select({ total: count() })
      .from(quotes)
      .leftJoin(customers, eq(quotes.customerId, customers.id))
      .where(where);

    res.json({
      data: rows.map((row) => ({
        ...serializeQuote(row.quote),
        customerName: row.customerName,
      })),
      meta: pageMeta(query.page, query.pageSize, Number(total)),
    });
  }),
);

quotesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const { quote, items } = await loadQuote(id);
    const [customer] = await db.select().from(customers).where(eq(customers.id, quote.customerId));
    res.json({ data: { ...serializeQuote(quote, items), customer } });
  }),
);

quotesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = parse(quoteInputSchema, req.body);
    const [customer] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.id, input.customerId));
    if (!customer) throw new AppError(422, "INVALID_CUSTOMER", "El cliente no existe");

    const issueDate = input.issueDate || todayISO();
    const validUntil = input.validUntil || addDaysISO(15);
    if (validUntil < issueDate) {
      throw new AppError(422, "INVALID_DATE", "La fecha de validez no puede ser anterior a la emisión");
    }

    const totals = computeTotals(input.items, input.taxRate);
    const number = await nextQuoteNumber();

    const created = await db.transaction(async (tx) => {
      const [quote] = await tx
        .insert(quotes)
        .values({
          number,
          customerId: input.customerId,
          opportunityId: input.opportunityId ?? null,
          issueDate,
          validUntil,
          status: "draft",
          subtotal: totals.subtotal,
          taxRate: round2(input.taxRate),
          taxAmount: totals.taxAmount,
          total: totals.total,
          notes: input.notes ?? null,
          createdBy: req.user?.id ?? null,
        })
        .returning();

      await tx.insert(quoteItems).values(
        input.items.map((item, index) => ({
          quoteId: quote.id,
          productId: item.productId ?? null,
          description: item.description,
          quantity: item.quantity.toFixed(2),
          unitPrice: item.unitPrice.toFixed(2),
          discountPercent: item.discountPercent.toFixed(2),
          lineTotal: lineTotal(item),
          position: index,
        })),
      );

      const items = await tx.select().from(quoteItems).where(eq(quoteItems.quoteId, quote.id));
      return { quote, items };
    });

    res.status(201).json({ data: serializeQuote(created.quote, created.items) });
  }),
);

quotesRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const { quote } = await loadQuote(id);
    if (quote.status !== "draft") {
      throw new AppError(409, "QUOTE_LOCKED", "Solo se pueden editar cotizaciones en borrador");
    }

    const input = parse(quoteInputSchema.partial(), req.body);
    if (input.validUntil && input.validUntil < (input.issueDate || quote.issueDate)) {
      throw new AppError(422, "INVALID_DATE", "La fecha de validez no puede ser anterior a la emisión");
    }

    const currentItems = await db.select().from(quoteItems).where(eq(quoteItems.quoteId, id));
    const moneyItems =
      input.items ??
      currentItems.map((item) => ({
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountPercent: item.discountPercent,
      }));
    const taxRate = input.taxRate ?? Number(quote.taxRate);
    const totals = computeTotals(moneyItems, taxRate);

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(quotes)
        .set({
          customerId: input.customerId,
          opportunityId: input.opportunityId === undefined ? undefined : input.opportunityId,
          issueDate: input.issueDate,
          validUntil: input.validUntil === undefined ? undefined : input.validUntil,
          taxRate: round2(taxRate),
          subtotal: totals.subtotal,
          taxAmount: totals.taxAmount,
          total: totals.total,
          notes: input.notes,
          updatedAt: new Date(),
        })
        .where(eq(quotes.id, id))
        .returning();

      if (input.items) {
        await tx.delete(quoteItems).where(eq(quoteItems.quoteId, id));
        await tx.insert(quoteItems).values(
          input.items.map((item, index) => ({
            quoteId: id,
            productId: item.productId ?? null,
            description: item.description,
            quantity: item.quantity.toFixed(2),
            unitPrice: item.unitPrice.toFixed(2),
            discountPercent: item.discountPercent.toFixed(2),
            lineTotal: lineTotal(item),
            position: index,
          })),
        );
      }

      const items = await tx.select().from(quoteItems).where(eq(quoteItems.quoteId, id));
      return { row, items };
    });

    res.json({ data: serializeQuote(updated.row, updated.items) });
  }),
);

quotesRouter.post(
  "/:id/status",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const { status } = parse(z.object({ status: quoteStatusSchema }), req.body);
    const { quote } = await loadQuote(id);

    const allowed: Record<string, string[]> = {
      draft: ["sent"],
      sent: ["accepted", "rejected"],
      accepted: [],
      rejected: [],
    };
    if (!allowed[quote.status]?.includes(status)) {
      throw new AppError(
        409,
        "INVALID_TRANSITION",
        `No se puede pasar de ${quote.status} a ${status}`,
      );
    }

    const [updated] = await db
      .update(quotes)
      .set({ status, updatedAt: new Date() })
      .where(eq(quotes.id, id))
      .returning();
    const items = await db.select().from(quoteItems).where(eq(quoteItems.quoteId, id));
    res.json({ data: serializeQuote(updated, items) });
  }),
);

quotesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const { quote } = await loadQuote(id);
    if (quote.status !== "draft") {
      throw new AppError(409, "QUOTE_LOCKED", "Solo se pueden eliminar cotizaciones en borrador");
    }
    await db.delete(quotes).where(eq(quotes.id, id));
    res.json({ data: { ok: true } });
  }),
);

quotesRouter.get(
  "/:id/print",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const { quote, items } = await loadQuote(id);
    const [customer] = await db.select().from(customers).where(eq(customers.id, quote.customerId));
    res.json({
      data: {
        company: {
          name: "Business Hub",
          tagline: "Soluciones comerciales",
          address: "Av. Principal 1200, Santa Cruz de la Sierra",
          phone: "+591 3 555 0100",
          email: "ventas@businesshub.demo",
          taxId: "1023456789",
        },
        quote: serializeQuote(quote, items),
        customer,
      },
    });
  }),
);

/* Product lookup for quote builder ---------------------------------- */

quotesRouter.get(
  "/catalog/products",
  asyncHandler(async (req, res) => {
    const q = String(req.query.q ?? "");
    const term = `%${q}%`;
    const rows = await db
      .select({
        id: products.id,
        sku: products.sku,
        name: products.name,
        price: products.price,
        stock: products.stock,
        unit: products.unit,
      })
      .from(products)
      .where(
        and(
          eq(products.status, "active"),
          or(ilike(products.name, term), ilike(products.sku, term)),
        ),
      )
      .limit(20);
    res.json({ data: rows.map((row) => ({ ...row, price: Number(row.price) })) });
  }),
);
