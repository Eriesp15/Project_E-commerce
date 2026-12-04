import { Router } from "express";
import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import {
  contactInputSchema,
  customerInputSchema,
  customerQuerySchema,
  idParamSchema,
  paginationSchema,
} from "@business-hub/contracts";
import { db } from "../db/index.js";
import { activities, contacts, customers, opportunities, quotes } from "../db/schema.js";
import { AppError, asyncHandler, pageMeta, parse } from "../lib/http.js";
import { serializeActivity, serializeOpportunity, serializeQuote } from "../lib/serialize.js";

export const customersRouter = Router();

async function findCustomer(id: string) {
  const [customer] = await db.select().from(customers).where(eq(customers.id, id));
  if (!customer) throw new AppError(404, "NOT_FOUND", "Cliente no encontrado");
  return customer;
}

customersRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { page, pageSize, q, status, type } = parse(customerQuerySchema, req.query);
    const filters = [];
    if (status) filters.push(eq(customers.status, status));
    if (type) filters.push(eq(customers.type, type));
    if (q) {
      const term = `%${q}%`;
      filters.push(
        or(ilike(customers.name, term), ilike(customers.taxId, term), ilike(customers.email, term))!,
      );
    }
    const where = filters.length ? and(...filters) : undefined;

    const [rows, [{ total }]] = await Promise.all([
      db
        .select()
        .from(customers)
        .where(where)
        .orderBy(desc(customers.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ total: count() }).from(customers).where(where),
    ]);

    res.json({ data: rows, meta: pageMeta(page, pageSize, Number(total)) });
  }),
);

customersRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = parse(customerInputSchema, req.body);
    if (input.taxId) {
      const [existing] = await db
        .select({ id: customers.id })
        .from(customers)
        .where(eq(customers.taxId, input.taxId));
      if (existing) {
        throw new AppError(409, "DUPLICATE_TAX_ID", "Ya existe un cliente con ese NIT/documento");
      }
    }
    const [created] = await db
      .insert(customers)
      .values({
        ...input,
        email: input.email || null,
        ownerId: input.ownerId ?? req.user?.id ?? null,
      })
      .returning();
    res.status(201).json({ data: created });
  }),
);

customersRouter.get(
  "/summary",
  asyncHandler(async (_req, res) => {
    const [row] = await db
      .select({
        total: count(),
        active: sql<number>`count(*) filter (where ${customers.status} = 'active')`,
        companies: sql<number>`count(*) filter (where ${customers.type} = 'company')`,
        people: sql<number>`count(*) filter (where ${customers.type} = 'person')`,
      })
      .from(customers);
    res.json({
      data: {
        total: Number(row?.total ?? 0),
        active: Number(row?.active ?? 0),
        companies: Number(row?.companies ?? 0),
        people: Number(row?.people ?? 0),
      },
    });
  }),
);

customersRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const customer = await findCustomer(id);

    const [customerContacts, customerOpportunities, customerQuotes, customerActivities] =
      await Promise.all([
        db
          .select()
          .from(contacts)
          .where(eq(contacts.customerId, id))
          .orderBy(desc(contacts.isPrimary), asc(contacts.name)),
        db
          .select()
          .from(opportunities)
          .where(eq(opportunities.customerId, id))
          .orderBy(desc(opportunities.createdAt)),
        db.select().from(quotes).where(eq(quotes.customerId, id)).orderBy(desc(quotes.issueDate)),
        db
          .select()
          .from(activities)
          .where(eq(activities.customerId, id))
          .orderBy(desc(activities.createdAt))
          .limit(20),
      ]);

    res.json({
      data: {
        ...customer,
        contacts: customerContacts,
        opportunities: customerOpportunities.map(serializeOpportunity),
        quotes: customerQuotes.map((quote) => serializeQuote(quote)),
        activities: customerActivities.map(serializeActivity),
      },
    });
  }),
);

customersRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    await findCustomer(id);
    const input = parse(customerInputSchema.partial(), req.body);

    if (input.taxId) {
      const [existing] = await db
        .select({ id: customers.id })
        .from(customers)
        .where(and(eq(customers.taxId, input.taxId), sql`${customers.id} <> ${id}`));
      if (existing) {
        throw new AppError(409, "DUPLICATE_TAX_ID", "Ya existe un cliente con ese NIT/documento");
      }
    }

    const [updated] = await db
      .update(customers)
      .set({ ...input, email: input.email || null, updatedAt: new Date() })
      .where(eq(customers.id, id))
      .returning();
    res.json({ data: updated });
  }),
);

customersRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    await findCustomer(id);
    const [updated] = await db
      .update(customers)
      .set({ status: "inactive", updatedAt: new Date() })
      .where(eq(customers.id, id))
      .returning();
    res.json({ data: updated });
  }),
);

/* Contacts ---------------------------------------------------------- */

customersRouter.post(
  "/:id/contacts",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    await findCustomer(id);
    const input = parse(contactInputSchema, req.body);

    if (input.isPrimary) {
      await db.update(contacts).set({ isPrimary: false }).where(eq(contacts.customerId, id));
    }

    const [created] = await db
      .insert(contacts)
      .values({ ...input, customerId: id, email: input.email || null })
      .returning();
    res.status(201).json({ data: created });
  }),
);

customersRouter.patch(
  "/:id/contacts/:contactId",
  asyncHandler(async (req, res) => {
    const { id, contactId } = parse(
      idParamSchema.extend({ contactId: idParamSchema.shape.id }),
      req.params,
    );
    const input = parse(contactInputSchema.partial(), req.body);

    if (input.isPrimary) {
      await db.update(contacts).set({ isPrimary: false }).where(eq(contacts.customerId, id));
    }

    const [updated] = await db
      .update(contacts)
      .set({ ...input, email: input.email || null })
      .where(and(eq(contacts.id, contactId), eq(contacts.customerId, id)))
      .returning();
    if (!updated) throw new AppError(404, "NOT_FOUND", "Contacto no encontrado");
    res.json({ data: updated });
  }),
);

customersRouter.delete(
  "/:id/contacts/:contactId",
  asyncHandler(async (req, res) => {
    const { id, contactId } = parse(
      idParamSchema.extend({ contactId: idParamSchema.shape.id }),
      req.params,
    );
    const [deleted] = await db
      .delete(contacts)
      .where(and(eq(contacts.id, contactId), eq(contacts.customerId, id)))
      .returning();
    if (!deleted) throw new AppError(404, "NOT_FOUND", "Contacto no encontrado");
    res.json({ data: { ok: true } });
  }),
);

/* Activities of a customer ------------------------------------------ */

customersRouter.get(
  "/:id/activities",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const { page, pageSize } = parse(paginationSchema, req.query);
    await findCustomer(id);
    const where = eq(activities.customerId, id);
    const [rows, [{ total }]] = await Promise.all([
      db
        .select()
        .from(activities)
        .where(where)
        .orderBy(desc(activities.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ total: count() }).from(activities).where(where),
    ]);
    res.json({ data: rows.map(serializeActivity), meta: pageMeta(page, pageSize, Number(total)) });
  }),
);
