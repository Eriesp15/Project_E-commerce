import { Router } from "express";
import { and, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { OPPORTUNITY_STAGES, periodQuerySchema } from "@business-hub/contracts";
import { db } from "../db/index.js";
import {
  activities,
  customers,
  opportunities,
  products,
  quoteItems,
  quotes,
} from "../db/schema.js";
import { asyncHandler, parse, todayISO } from "../lib/http.js";
import { toCsv } from "../lib/csv.js";
import { serializeQuote } from "../lib/serialize.js";

export const analyticsRouter = Router();

function resolvePeriod(query: ReturnType<typeof periodQuerySchema.parse>) {
  const now = new Date();
  const today = todayISO();
  if (query.period === "custom" && query.from && query.to) {
    return { from: query.from, to: query.to };
  }
  if (query.period === "month") {
    return { from: `${today.slice(0, 7)}-01`, to: today };
  }
  if (query.period === "quarter") {
    const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    return { from: start.toISOString().slice(0, 10), to: today };
  }
  return { from: `${now.getFullYear()}-01-01`, to: today };
}

analyticsRouter.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const query = parse(periodQuerySchema, req.query);
    const { from, to } = resolvePeriod(query);

    const [revenueRow] = await db
      .select({
        revenue: sql<string>`coalesce(sum(${quotes.total}), 0)`,
        acceptedCount: sql<number>`count(*)`,
      })
      .from(quotes)
      .where(
        and(eq(quotes.status, "accepted"), gte(quotes.issueDate, from), lte(quotes.issueDate, to)),
      );

    const [issuedRow] = await db
      .select({
        sentCount: sql<number>`count(*) filter (where ${quotes.status} = 'sent')`,
        acceptedCount: sql<number>`count(*) filter (where ${quotes.status} = 'accepted')`,
        rejectedCount: sql<number>`count(*) filter (where ${quotes.status} = 'rejected')`,
        draftCount: sql<number>`count(*) filter (where ${quotes.status} = 'draft')`,
      })
      .from(quotes)
      .where(and(gte(quotes.issueDate, from), lte(quotes.issueDate, to)));

    const [pipelineRow] = await db
      .select({
        openCount: sql<number>`count(*) filter (where ${opportunities.stage} not in ('won','lost'))`,
        openAmount: sql<string>`coalesce(sum(${opportunities.amount}) filter (where ${opportunities.stage} not in ('won','lost')), 0)`,
        wonCount: sql<number>`count(*) filter (where ${opportunities.stage} = 'won')`,
        wonAmount: sql<string>`coalesce(sum(${opportunities.amount}) filter (where ${opportunities.stage} = 'won'), 0)`,
        lostCount: sql<number>`count(*) filter (where ${opportunities.stage} = 'lost')`,
      })
      .from(opportunities);

    const [customerRow] = await db
      .select({
        active: sql<number>`count(*) filter (where ${customers.status} = 'active')`,
        total: count(),
      })
      .from(customers);

    const [stockRow] = await db
      .select({ lowStock: sql<number>`count(*) filter (where ${products.stock} <= ${products.minStock})` })
      .from(products)
      .where(eq(products.status, "active"));

    const [activityRow] = await db
      .select({
        pending: sql<number>`count(*) filter (where ${activities.completedAt} is null)`,
        overdue: sql<number>`count(*) filter (where ${activities.completedAt} is null and ${activities.dueAt} < now())`,
      })
      .from(activities);

    const monthly = await db.execute(sql`
      select to_char(date_trunc('month', ${quotes.issueDate}), 'YYYY-MM') as month,
             coalesce(sum(${quotes.total}), 0) as total
      from ${quotes}
      where ${quotes.status} = 'accepted'
        and ${quotes.issueDate} >= date_trunc('month', current_date) - interval '11 months'
      group by 1
      order by 1
    `);

    const monthMap = new Map(
      (monthly.rows as { month: string; total: string }[]).map((row) => [row.month, Number(row.total)]),
    );
    const series: { month: string; label: string; total: number }[] = [];
    const cursor = new Date();
    cursor.setDate(1);
    for (let i = 11; i >= 0; i -= 1) {
      const date = new Date(cursor.getFullYear(), cursor.getMonth() - i, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      series.push({
        month: key,
        label: date.toLocaleDateString("es-BO", { month: "short" }),
        total: monthMap.get(key) ?? 0,
      });
    }

    const pipelineRows = await db
      .select({
        stage: opportunities.stage,
        total: count(),
        amount: sql<string>`coalesce(sum(${opportunities.amount}), 0)`,
      })
      .from(opportunities)
      .groupBy(opportunities.stage);
    const pipelineMap = new Map(pipelineRows.map((row) => [row.stage, row]));
    const pipeline = OPPORTUNITY_STAGES.map((stage) => ({
      stage,
      count: Number(pipelineMap.get(stage)?.total ?? 0),
      amount: Number(pipelineMap.get(stage)?.amount ?? 0),
    }));

    const topProducts = await db.execute(sql`
      select p.id, p.name, coalesce(sum(qi.line_total), 0) as total, coalesce(sum(qi.quantity), 0) as quantity
      from ${quoteItems} qi
      join ${quotes} q on q.id = qi.quote_id
      left join ${products} p on p.id = qi.product_id
      where q.status = 'accepted' and q.issue_date between ${from} and ${to}
      group by p.id, p.name
      order by total desc
      limit 5
    `);

    const topCustomers = await db.execute(sql`
      select c.id, c.name, coalesce(sum(q.total), 0) as total, count(*) as quote_count
      from ${quotes} q
      join ${customers} c on c.id = q.customer_id
      where q.status = 'accepted' and q.issue_date between ${from} and ${to}
      group by c.id, c.name
      order by total desc
      limit 5
    `);

    const recentQuotes = await db
      .select({ quote: quotes, customerName: customers.name })
      .from(quotes)
      .leftJoin(customers, eq(quotes.customerId, customers.id))
      .orderBy(desc(quotes.createdAt))
      .limit(6);

    const accepted = Number(issuedRow?.acceptedCount ?? 0);
    const issued = accepted + Number(issuedRow?.sentCount ?? 0) + Number(issuedRow?.rejectedCount ?? 0);
    const won = Number(pipelineRow?.wonCount ?? 0);
    const lost = Number(pipelineRow?.lostCount ?? 0);

    res.json({
      data: {
        period: { from, to },
        revenue: Number(revenueRow?.revenue ?? 0),
        acceptedQuotes: accepted,
        sentQuotes: Number(issuedRow?.sentCount ?? 0),
        draftQuotes: Number(issuedRow?.draftCount ?? 0),
        openPipeline: Number(pipelineRow?.openAmount ?? 0),
        openOpportunities: Number(pipelineRow?.openCount ?? 0),
        wonOpportunities: won,
        wonAmount: Number(pipelineRow?.wonAmount ?? 0),
        lostOpportunities: lost,
        activeCustomers: Number(customerRow?.active ?? 0),
        totalCustomers: Number(customerRow?.total ?? 0),
        lowStock: Number(stockRow?.lowStock ?? 0),
        pendingActivities: Number(activityRow?.pending ?? 0),
        overdueActivities: Number(activityRow?.overdue ?? 0),
        acceptanceRate: issued > 0 ? accepted / issued : null,
        winRate: won + lost > 0 ? won / (won + lost) : null,
        monthly: series,
        pipeline,
        topProducts: (topProducts.rows as { id: string; name: string; total: string; quantity: string }[]).map(
          (row) => ({ id: row.id, name: row.name ?? "Sin producto", total: Number(row.total), quantity: Number(row.quantity) }),
        ),
        topCustomers: (topCustomers.rows as { id: string; name: string; total: string; quote_count: string }[]).map(
          (row) => ({ id: row.id, name: row.name, total: Number(row.total), quoteCount: Number(row.quote_count) }),
        ),
        recentQuotes: recentQuotes.map((row) => ({
          ...serializeQuote(row.quote),
          customerName: row.customerName,
        })),
      },
    });
  }),
);

analyticsRouter.get(
  "/export",
  asyncHandler(async (req, res) => {
    const query = parse(periodQuerySchema, req.query);
    const { from, to } = resolvePeriod(query);
    const rows = await db.execute(sql`
      select q.number, c.name as customer, q.issue_date, q.status, q.total
      from ${quotes} q
      join ${customers} c on c.id = q.customer_id
      where q.issue_date between ${from} and ${to}
      order by q.issue_date desc
    `);
    const csv = toCsv(
      ["numero", "cliente", "fecha_emision", "estado", "total"],
      (rows.rows as Record<string, unknown>[]).map((row) => [
        row.number,
        row.customer,
        row.issue_date,
        row.status,
        row.total,
      ]),
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="reporte-${from}-${to}.csv"`);
    res.send(csv);
  }),
);
