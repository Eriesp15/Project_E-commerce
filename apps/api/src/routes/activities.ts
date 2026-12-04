import { Router } from "express";
import { and, count, desc, eq, ilike, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import {
  activityInputSchema,
  activityQuerySchema,
  idParamSchema,
} from "@business-hub/contracts";
import { db } from "../db/index.js";
import { activities, customers } from "../db/schema.js";
import { AppError, asyncHandler, pageMeta, parse } from "../lib/http.js";
import { serializeActivity } from "../lib/serialize.js";

export const activitiesRouter = Router();

activitiesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = parse(activityQuerySchema, req.query);
    const filters = [];
    if (query.customerId) filters.push(eq(activities.customerId, query.customerId));
    if (query.status === "pending") filters.push(isNull(activities.completedAt));
    if (query.status === "completed") filters.push(isNotNull(activities.completedAt));
    if (query.status === "overdue") {
      filters.push(and(isNull(activities.completedAt), lt(activities.dueAt, new Date()))!);
    }
    if (query.q) {
      const term = `%${query.q}%`;
      filters.push(or(ilike(activities.subject, term), ilike(activities.notes, term))!);
    }
    const where = filters.length ? and(...filters) : undefined;

    const rows = await db
      .select({ activity: activities, customerName: customers.name })
      .from(activities)
      .leftJoin(customers, eq(activities.customerId, customers.id))
      .where(where)
      .orderBy(desc(activities.createdAt))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize);

    const [{ total }] = await db.select({ total: count() }).from(activities).where(where);

    res.json({
      data: rows.map((row) => ({
        ...serializeActivity(row.activity),
        customerName: row.customerName,
      })),
      meta: pageMeta(query.page, query.pageSize, Number(total)),
    });
  }),
);

activitiesRouter.get(
  "/summary",
  asyncHandler(async (_req, res) => {
    const [row] = await db
      .select({
        pending: sql<number>`count(*) filter (where ${activities.completedAt} is null)`,
        overdue: sql<number>`count(*) filter (where ${activities.completedAt} is null and ${activities.dueAt} < now())`,
      })
      .from(activities);
    res.json({
      data: {
        pending: Number(row?.pending ?? 0),
        overdue: Number(row?.overdue ?? 0),
      },
    });
  }),
);

activitiesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = parse(activityInputSchema, req.body);
    const [created] = await db
      .insert(activities)
      .values({
        ...input,
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
        userId: req.user?.id ?? null,
      })
      .returning();
    res.status(201).json({ data: serializeActivity(created) });
  }),
);

activitiesRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const input = parse(activityInputSchema.partial(), req.body);
    const [updated] = await db
      .update(activities)
      .set({
        ...input,
        dueAt: input.dueAt === undefined ? undefined : input.dueAt ? new Date(input.dueAt) : null,
      })
      .where(eq(activities.id, id))
      .returning();
    if (!updated) throw new AppError(404, "NOT_FOUND", "Actividad no encontrada");
    res.json({ data: serializeActivity(updated) });
  }),
);

activitiesRouter.post(
  "/:id/complete",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const [updated] = await db
      .update(activities)
      .set({ completedAt: new Date() })
      .where(eq(activities.id, id))
      .returning();
    if (!updated) throw new AppError(404, "NOT_FOUND", "Actividad no encontrada");
    res.json({ data: serializeActivity(updated) });
  }),
);

activitiesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = parse(idParamSchema, req.params);
    const [deleted] = await db.delete(activities).where(eq(activities.id, id)).returning();
    if (!deleted) throw new AppError(404, "NOT_FOUND", "Actividad no encontrada");
    res.json({ data: { ok: true } });
  }),
);
