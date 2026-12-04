import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { Download, Target, TrendingUp, Trophy, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { PageLoader, ErrorState } from "@/components/shared/states";
import { api, downloadFile, qs } from "@/lib/api";
import { compactNumber, currency, percent, STAGE_LABELS } from "@/lib/format";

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
  openPipeline: number;
  openOpportunities: number;
  activeCustomers: number;
  lowStock: number;
  acceptanceRate: number | null;
  winRate: number | null;
  monthly: { month: string; label: string; total: number }[];
  pipeline: { stage: string; count: number; amount: number }[];
  topProducts: { id: string; name: string; total: number; quantity: number }[];
  topCustomers: { id: string; name: string; total: number; quoteCount: number }[];
};

const stagePalette = ["#9aa5b1", "#2f5d7d", "#7c6bb0", "#b7791f", "#a16207", "#2f7d5b", "#b23a3a"];

export function IntelligencePage() {
  const [period, setPeriod] = useState("year");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const queryString = qs({ period, from: period === "custom" ? from : "", to: period === "custom" ? to : "" });
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["analytics", "intelligence", period, from, to],
    queryFn: () => api.get<Summary>(`/analytics/summary${queryString}`),
  });

  const exportReport = async () => {
    try {
      await downloadFile(`/analytics/export${queryString}`, "reporte-comercial.csv");
      toast.success("Reporte exportado");
    } catch {
      toast.error("No se pudo exportar el reporte");
    }
  };

  const openStages = data?.pipeline.filter((stage) => stage.stage !== "won" && stage.stage !== "lost") ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inteligencia comercial"
        description="Analiza ingresos, conversión, pipeline y los productos y clientes que más aportan."
        actions={
          <Button variant="outline" onClick={exportReport}>
            <Download className="size-4" /> Exportar reporte
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-2">
            {[
              { value: "month", label: "Este mes" },
              { value: "quarter", label: "Últimos 3 meses" },
              { value: "year", label: "Este año" },
              { value: "custom", label: "Personalizado" },
            ].map((option) => (
              <Button
                key={option.value}
                variant={period === option.value ? "default" : "outline"}
                size="sm"
                onClick={() => setPeriod(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
          {period === "custom" ? (
            <div className="flex flex-1 flex-wrap items-center gap-2 lg:justify-end">
              <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="w-40" />
              <span className="text-sm text-ink-400">a</span>
              <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="w-40" />
            </div>
          ) : null}
        </div>
      </Card>

      {isLoading ? (
        <PageLoader />
      ) : isError || !data ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Ingresos aceptados"
              value={currency(data.revenue)}
              hint={`${data.acceptedQuotes} cotizaciones`}
              icon={Wallet}
              tone="success"
            />
            <StatCard
              label="Pipeline abierto"
              value={currency(data.openPipeline)}
              hint={`${data.openOpportunities} oportunidades`}
              icon={Target}
              tone="brand"
            />
            <StatCard
              label="Tasa de aceptación"
              value={percent(data.acceptanceRate)}
              hint="Cotizaciones aceptadas sobre emitidas"
              icon={TrendingUp}
              tone="info"
            />
            <StatCard
              label="Tasa de cierre"
              value={percent(data.winRate)}
              hint="Oportunidades ganadas sobre cerradas"
              icon={Trophy}
              tone="warning"
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
            <Card>
              <CardHeader>
                <CardTitle>Evolución de ingresos</CardTitle>
                <p className="text-sm text-ink-600">Últimos 12 meses de cotizaciones aceptadas</p>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <Line
                    data={{
                      labels: data.monthly.map((month) => month.label),
                      datasets: [
                        {
                          label: "Ingresos",
                          data: data.monthly.map((month) => month.total),
                          borderColor: "#8e1f2f",
                          backgroundColor: "rgba(142,31,47,0.12)",
                          fill: true,
                          tension: 0.35,
                          pointRadius: 3,
                          pointBackgroundColor: "#8e1f2f",
                        },
                      ],
                    }}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { display: false },
                        tooltip: { callbacks: { label: (context) => ` ${currency(context.parsed.y)}` } },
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
                <p className="text-sm text-ink-600">Distribución del monto abierto</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="h-[170px]">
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
                <div className="space-y-2">
                  {openStages.map((stage, index) => (
                    <div key={stage.stage} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ backgroundColor: stagePalette[index] }} />
                        <span className="text-ink-700">{STAGE_LABELS[stage.stage]}</span>
                      </div>
                      <span className="font-medium text-ink-900">{currency(stage.amount)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Top productos</CardTitle>
                <p className="text-sm text-ink-600">Por monto cotizado en el período</p>
              </CardHeader>
              <CardContent>
                {data.topProducts.length === 0 ? (
                  <p className="py-6 text-center text-sm text-ink-600">Sin datos para el período seleccionado.</p>
                ) : (
                  <div className="h-[280px]">
                    <Bar
                      data={{
                        labels: data.topProducts.map((product) =>
                          product.name.length > 24 ? `${product.name.slice(0, 24)}…` : product.name,
                        ),
                        datasets: [
                          {
                            data: data.topProducts.map((product) => product.total),
                            backgroundColor: "#8e1f2f",
                            borderRadius: 6,
                            maxBarThickness: 26,
                          },
                        ],
                      }}
                      options={{
                        indexAxis: "y",
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                          legend: { display: false },
                          tooltip: { callbacks: { label: (context) => ` ${currency(context.parsed.x)}` } },
                        },
                        scales: {
                          x: {
                            grid: { color: "rgba(36,26,26,0.06)" },
                            ticks: { color: "#9b8b8b", callback: (value) => compactNumber(Number(value)) },
                          },
                          y: { grid: { display: false }, ticks: { color: "#6b5b5b" } },
                        },
                      }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Top clientes</CardTitle>
                <p className="text-sm text-ink-600">Por ingresos aceptados en el período</p>
              </CardHeader>
              <CardContent className="space-y-4">
                {data.topCustomers.length === 0 ? (
                  <p className="py-6 text-center text-sm text-ink-600">Sin datos para el período seleccionado.</p>
                ) : (
                  data.topCustomers.map((customer, index) => (
                    <div key={customer.id ?? index} className="flex items-center gap-3">
                      <span className="flex size-7 items-center justify-center rounded-lg bg-cream-100 text-xs font-semibold text-ink-600">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink-900">{customer.name}</p>
                        <p className="text-xs text-ink-400">{customer.quoteCount} cotizaciones</p>
                      </div>
                      <span className="text-sm font-semibold text-ink-900">{currency(customer.total)}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
