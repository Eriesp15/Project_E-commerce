import { Router } from "express";
import { and, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import {
  OPPORTUNITY_STAGES,
  idParamSchema,
  opportunityInputSchema,
  opportunityQuerySchema,
} from "@business-hub/contracts";
import { db } from "../db/index.js";
import { customers, opportunities } from "../db/schema.js";
import { AppError, asyncHandler, pageMeta, parse } from "../lib/http.js";
import { serializeOpportunity } from "../lib/serialize.js";

export const opportunitiesRouter = Router();

opportunitiesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = parse(opportunityQuerySchema, req.query);
    const filters = [];
    if (query.stage) filters.push(eq(opportunities.stage, query.stage));
    if (query.customerId) filters.push(eq(opportunities.customerId, query.customerId));
    if (query.q) {
      const term = `%${query.q}%`;
      filters.push(or(ilike(opportunities.title, term), ilike(customers.name, term))!);
    }
    const where = filters.length ? and(...filters) : undefined;

    const base = db
      .select({ opportunity: opportunities, customerName: customers.name })
      .from(opportunities)
      .leftJoin(customers, eq(opportunities.customerId, customers.id))
      .where(where)
      .orderBy(desc(opportunities.createdAt))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize);

    const [{ total }] = await db
      .select({ total: count() })
      .from(opportunities)
      .leftJoin(customers, eq(opportunities.customerId, customers.id))
      .where(where);

    const rows = await base;
    res.json({
      data: rows.map((row) => ({
        ...serializeOpportunity(row.opportunity),
        customerName: row.customerName,
      })),
      meta: pageMeta(query.page, query.pageSize, Number(total)),
    });
  }),
);

opportunitiesRouter.get(
  "/pipeline",
  asyncHandler(async (_req, res) => {
    const rows = await db
      .select({
        stage: opportunities.stage,
        total: count(),
        amount: sql<string>`coalesce(sum(${opportunities.amount}), 0)`,
      })
      .from(opportunities)
      .groupBy(opportunities.stage);

    const map = new Map(rows.map((row) => [row.stage, row]));
    const stages = OPPORTUNITY_STAGES.map((stage) => {
      const row = map.get(stage);
      return {
        stage,
        count: Number(row?.total ?? 0),
        amount: Number(row?.amount ?? 0),
      };
    });
    const open = stages.filter((stage) => stage.stage !== "won" && stage.stage !== "lost");
    res.json({
      data: {
        stages,
        openCount: open.reduce((acc, stage) => acc + stage.count, 0),
        openAmount: open.reduce((acc, stage) => acc + stage.amount, 0),
        wonCount: stages.find((stage) => stage.stage === "won")?.count ?? 0,
        lostCount: stages.find((stage) => stage.stage === "lost")?.count ?? 0,
      },
    });
  }),
);

opportunitiesRouter.get(
  "/summary",
  asyncHandler(async (_req, res) => {
    const [row] = await db
      .select({
        openCount: sql<number>`count(*) filter (where ${opportunities.stage} not in ('won','lost'))`,
        openAmount: sql<string>`coalesce(sum(${opportunities.amount}) filter (where ${opportunities.stage} not in ('won','lost')), 0)`,
        wonCount: sql<number>`count(*) filter (where ${opportunities.stage} = 'won')`,
        wonAmount: sql<string>`coalesce(sum(${opportunities.amount}) filter (where ${opportunities.stage} = 'won'), 0)`,
        lostCount: sql<number>`count(*) filter (where ${opportunities.stage} = 'lost')`,
      })
      .from(opportunities);
    res.json({
      data: {
        openCount: Number(row?.openCount ?? 0),
        openAmount: Number(row?.openAmount ?? 0),
        wonCount: Number(row?.wonCount ?? 0),
        wonAmount: Number(row?.wonAmount ?? 0),
        lostCount: Number(row?.lostCount ?? 0),
      },
    });
  }),
);

opportunitiesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = parse(opportunityInputSchema, req.body);
    const [customer] = await db
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.id, input.customerId));
    if (!customer) throw new AppError(422, "INVALID_CUSTOMER", "El cliente no existe");

    const probability =
      input.stage === "won" ? 100 : input.stage === "lost" ? 0 : input.probability;

    const [created] = await db
      .insert(opportunities)
      .values({
        ...input,
        amount: input.amount.toFixed(2),
        probability,
        expectedCloseDate: input.expectedCloseDate || null,
        ownerId: input.ownerId ?? req.user?.id ?? null,
      })
      .returning();
    res.status(201).json({ data: serializeOpportunity(created) });
  }),
);

opportunitiesRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const input = parse(opportunityInputSchema.partial(), req.body);
    const probability =
      input.stage === "won" ? 100 : input.stage === "lost" ? 0 : input.probability;

    const [updated] = await db
      .update(opportunities)
      .set({
        ...input,
        amount: input.amount !== undefined ? input.amount.toFixed(2) : undefined,
        probability,
        expectedCloseDate:
          input.expectedCloseDate === "" ? null : input.expectedCloseDate,
        updatedAt: new Date(),
      })
      .where(eq(opportunities.id, id))
      .returning();
    if (!updated) throw new AppError(404, "NOT_FOUND", "Oportunidad no encontrada");
    res.json({ data: serializeOpportunity(updated) });
  }),
);

opportunitiesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const [deleted] = await db.delete(opportunities).where(eq(opportunities.id, id)).returning();
    if (!deleted) throw new AppError(404, "NOT_FOUND", "Oportunidad no encontrada");
    res.json({ data: { ok: true } });
  }),
);
