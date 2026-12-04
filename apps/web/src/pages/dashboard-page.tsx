import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  ArcElement,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarClock,
  FileText,
  Package,
  Plus,
  Target,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import type { QuoteStatus } from "@business-hub/contracts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/shared/stat-card";
import { PageHeader } from "@/components/shared/page-header";
import { PageLoader, ErrorState } from "@/components/shared/states";
import { QuoteStatusBadge } from "@/components/shared/badges";
import { api } from "@/lib/api";
import { compactNumber, currency, formatDate, percent, STAGE_LABELS } from "@/lib/format";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  LineElement,
  PointElement,
  Filler,
  Tooltip,
  Legend,
);

type Summary = {
  period: { from: string; to: string };
  revenue: number;
  acceptedQuotes: number;
  sentQuotes: number;
  draftQuotes: number;
  openPipeline: number;
  openOpportunities: number;
  wonOpportunities: number;
  wonAmount: number;
  lostOpportunities: number;
  activeCustomers: number;
  totalCustomers: number;
  lowStock: number;
  pendingActivities: number;
  overdueActivities: number;
  acceptanceRate: number | null;
  winRate: number | null;
  monthly: { month: string; label: string; total: number }[];
  pipeline: { stage: string; count: number; amount: number }[];
  topProducts: { id: string; name: string; total: number; quantity: number }[];
  topCustomers: { id: string; name: string; total: number; quoteCount: number }[];
  recentQuotes: {
    id: string;
    number: string;
    customerName: string | null;
    issueDate: string;
    status: QuoteStatus;
    displayStatus: string;
    total: number;
  }[];
};

const stagePalette = ["#9aa5b1", "#2f5d7d", "#7c6bb0", "#b7791f", "#a16207", "#2f7d5b", "#b23a3a"];

export function DashboardPage() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["analytics", "summary", "year"],
    queryFn: () => api.get<Summary>("/analytics/summary?period=year"),
  });

  if (isLoading) return <PageLoader />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const openStages = data.pipeline.filter((stage) => stage.stage !== "won" && stage.stage !== "lost");
  const pipelineMax = Math.max(...openStages.map((stage) => stage.amount), 1);
  const topMax = Math.max(...data.topProducts.map((product) => product.total), 1);
  const today = new Date().toLocaleDateString("es-BO", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard comercial"
        description={`Resumen de tu operación al ${today}. Datos de demostración.`}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("/crm?new=1")}>
              <Plus className="size-4" /> Nuevo cliente
            </Button>
            <Button onClick={() => navigate("/cotizaciones/nueva")}>
              <Plus className="size-4" /> Nueva cotización
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Ingresos aceptados"
          value={currency(data.revenue)}
          hint={`${data.acceptedQuotes} cotizaciones aceptadas`}
          icon={Wallet}
          tone="success"
        />
        <StatCard
          label="Pipeline abierto"
          value={currency(data.openPipeline)}
          hint={`${data.openOpportunities} oportunidades activas`}
          icon={Target}
          tone="brand"
        />
        <StatCard
          label="Clientes activos"
          value={String(data.activeCustomers)}
          hint={`${data.totalCustomers} clientes registrados`}
          icon={Users}
          tone="info"
        />
        <StatCard
          label="Tasa de aceptación"
          value={percent(data.acceptanceRate)}
          hint={`${data.sentQuotes} enviadas · ${data.draftQuotes} borradores`}
          icon={TrendingUp}
          tone="warning"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Ingresos por mes</CardTitle>
              <p className="text-sm text-ink-600">Cotizaciones aceptadas en los últimos 12 meses</p>
            </div>
            <Badge variant="secondary">{currency(data.revenue)} total</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <Bar
                data={{
                  labels: data.monthly.map((month) => month.label),
                  datasets: [
                    {
                      label: "Ingresos",
                      data: data.monthly.map((month) => month.total),
                      backgroundColor: "#8e1f2f",
                      hoverBackgroundColor: "#7c1a28",
                      borderRadius: 8,
                      maxBarThickness: 36,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        label: (context) => ` ${currency(context.parsed.y)}`,
                      },
                    },
                  },
                  scales: {
                    x: { grid: { display: false }, ticks: { color: "#9b8b8b" } },
                    y: {
                      grid: { color: "rgba(36,26,26,0.06)" },
                      ticks: {
                        color: "#9b8b8b",
                        callback: (value) => compactNumber(Number(value)),
                      },
                    },
                  },
                }}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pipeline por etapa</CardTitle>
            <p className="text-sm text-ink-600">Monto abierto por etapa del proceso</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-[150px]">
              <Doughnut
                data={{
                  labels: openStages.map((stage) => STAGE_LABELS[stage.stage] ?? stage.stage),
                  datasets: [
                    {
                      data: openStages.map((stage) => stage.amount),
                      backgroundColor: stagePalette.slice(0, openStages.length),
                      borderWidth: 0,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: "68%",
                  plugins: { legend: { display: false } },
                }}
              />
            </div>
            <div className="space-y-2.5">
              {openStages.map((stage, index) => (
                <div key={stage.stage} className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: stagePalette[index] }}
                    />
                    <span className="text-ink-700">{STAGE_LABELS[stage.stage] ?? stage.stage}</span>
                    <span className="text-xs text-ink-400">({stage.count})</span>
                  </div>
                  <span className="font-medium text-ink-900">{currency(stage.amount)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Cotizaciones recientes</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/cotizaciones">
                Ver todas <ArrowUpRight className="size-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="divide-y divide-black/5">
              {data.recentQuotes.map((quote) => (
                <Link
                  key={quote.id}
                  to={`/cotizaciones/${quote.id}`}
                  className="flex items-center gap-3 py-3 transition-colors hover:bg-cream-50"
                >
                  <div className="flex size-9 items-center justify-center rounded-lg bg-cream-100 text-ink-600">
                    <FileText className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink-900">{quote.number}</p>
                    <p className="truncate text-xs text-ink-600">{quote.customerName}</p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-sm font-medium text-ink-900">{currency(quote.total)}</p>
                    <p className="text-xs text-ink-400">{formatDate(quote.issueDate)}</p>
                  </div>
                  <QuoteStatusBadge status={quote.displayStatus} />
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Top productos</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/productos">Catálogo</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {data.topProducts.length === 0 ? (
                <p className="text-sm text-ink-600">Aún no hay ventas aceptadas en el período.</p>
              ) : (
                data.topProducts.map((product, index) => (
                  <div key={product.id ?? index}>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                      <span className="truncate text-ink-700">{product.name}</span>
                      <span className="shrink-0 font-medium text-ink-900">{currency(product.total)}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-cream-100">
                      <div
                        className="h-full rounded-full bg-brand-600"
                        style={{ width: `${Math.max(6, (product.total / topMax) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-warning/20 bg-warning-soft/40">
            <CardContent className="flex items-start gap-3 p-5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-warning">
                <Package className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="font-medium text-ink-900">Alertas de inventario</p>
                <p className="mt-0.5 text-sm text-ink-600">
                  {data.lowStock} productos están en o por debajo del stock mínimo.
                </p>
                <Button variant="link" className="mt-1 h-auto p-0" asChild>
                  <Link to="/productos?stock=low">Revisar productos</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start gap-3 p-5">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-800">
                <CalendarClock className="size-5" />
              </div>
              <div>
                <p className="font-medium text-ink-900">Seguimiento comercial</p>
                <p className="mt-0.5 text-sm text-ink-600">
                  {data.pendingActivities} actividades pendientes · {data.overdueActivities} vencidas.
                </p>
                <Button variant="link" className="mt-1 h-auto p-0" asChild>
                  <Link to="/crm/actividades">Ver agenda</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
