import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, FileText, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { QuoteStatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState, PageLoader } from "@/components/shared/states";
import { api, qs } from "@/lib/api";
import { currency, formatDate } from "@/lib/format";

type Quote = {
  id: string;
  number: string;
  customerId: string;
  customerName: string | null;
  issueDate: string;
  validUntil: string | null;
  status: string;
  displayStatus: string;
  total: number;
  expired: boolean;
};

export function QuotesPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const customerId = searchParams.get("customerId") ?? "";

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["quotes", page, q, status, customerId],
    queryFn: () =>
      api.getPaged<Quote>(`/quotes${qs({ page, pageSize: 10, q, status, customerId })}`),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cotizaciones"
        description="Crea propuestas, controla su estado y genera documentos listos para imprimir."
        actions={
          <Button onClick={() => navigate("/cotizaciones/nueva")}>
            <Plus className="size-4" /> Nueva cotización
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
            <Input
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
              placeholder="Buscar por número o cliente..."
              className="pl-9"
            />
          </div>
          <NativeSelect
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="sm:w-44"
          >
            <option value="">Todos los estados</option>
            <option value="draft">Borradores</option>
            <option value="sent">Enviadas</option>
            <option value="accepted">Aceptadas</option>
            <option value="rejected">Rechazadas</option>
            <option value="expired">Vencidas</option>
          </NativeSelect>
        </div>
      </Card>

      {isLoading ? (
        <PageLoader rows={4} />
      ) : isError || !data ? (
        <ErrorState onRetry={() => refetch()} />
      ) : data.data.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title="No hay cotizaciones"
            description="Crea una nueva cotización para comenzar a registrar propuestas comerciales."
            action={
              <Button onClick={() => navigate("/cotizaciones/nueva")}>
                <Plus className="size-4" /> Nueva cotización
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead className="hidden md:table-cell">Emisión</TableHead>
                <TableHead className="hidden lg:table-cell">Validez</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((quote) => (
                <TableRow key={quote.id}>
                  <TableCell>
                    <Link
                      to={`/cotizaciones/${quote.id}`}
                      className="font-medium text-brand-700 hover:underline"
                    >
                      {quote.number}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-ink-900">{quote.customerName ?? "—"}</p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{formatDate(quote.issueDate)}</TableCell>
                  <TableCell className="hidden lg:table-cell">{formatDate(quote.validUntil)}</TableCell>
                  <TableCell>
                    <QuoteStatusBadge status={quote.displayStatus} />
                  </TableCell>
                  <TableCell className="text-right font-medium text-ink-900">
                    {currency(quote.total)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-col items-center justify-between gap-3 border-t border-black/5 px-4 py-3 sm:flex-row">
            <p className="text-xs text-ink-600">
              {data.meta.total} cotizaciones · página {data.meta.page} de {data.meta.totalPages}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                <ChevronLeft className="size-4" /> Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.meta.totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Siguiente <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
