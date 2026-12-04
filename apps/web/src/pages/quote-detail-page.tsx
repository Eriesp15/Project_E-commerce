import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Pencil,
  Printer,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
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
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState, PageLoader } from "@/components/shared/states";
import { api } from "@/lib/api";
import { currencyDetailed, formatDate } from "@/lib/format";

type Quote = {
  id: string;
  number: string;
  customerId: string;
  issueDate: string;
  validUntil: string | null;
  status: string;
  displayStatus: string;
  subtotal: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  notes: string | null;
  expired: boolean;
  customer: {
    name: string;
    taxId: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    city: string | null;
  };
  items: {
    id: string;
    description: string;
    quantity: number;
    unitPrice: number;
    discountPercent: number;
    lineTotal: number;
  }[];
};

export function QuoteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["quote", id],
    queryFn: () => api.get<Quote>(`/quotes/${id}`),
    enabled: Boolean(id),
  });

  const changeStatus = useMutation({
    mutationFn: (status: string) => api.post(`/quotes/${id}/status`, { status }),
    onSuccess: () => {
      toast.success("Estado actualizado");
      queryClient.invalidateQueries({ queryKey: ["quote", id] });
      queryClient.invalidateQueries({ queryKey: ["quotes"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
    },
    onError: (error: { message?: string }) => toast.error(error.message ?? "No se pudo cambiar el estado"),
  });

  const remove = useMutation({
    mutationFn: () => api.delete(`/quotes/${id}`),
    onSuccess: () => {
      toast.success("Cotización eliminada");
      navigate("/cotizaciones");
    },
    onError: (error: { message?: string }) => toast.error(error.message ?? "No se pudo eliminar"),
  });

  if (isLoading) return <PageLoader />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2">
        <Link to="/cotizaciones">
          <ArrowLeft className="size-4" /> Cotizaciones
        </Link>
      </Button>

      <PageHeader
        title={data.number}
        description={`Emitida el ${formatDate(data.issueDate)} · Válida hasta ${formatDate(data.validUntil)}`}
        actions={
          <>
            {data.status === "draft" ? (
              <Button variant="outline" onClick={() => navigate(`/cotizaciones/${data.id}/editar`)}>
                <Pencil className="size-4" /> Editar
              </Button>
            ) : null}
            <Button variant="outline" asChild>
              <Link to={`/cotizaciones/${data.id}/imprimir`}>
                <Printer className="size-4" /> Imprimir / PDF
              </Link>
            </Button>
            {data.status === "draft" ? (
              <Button onClick={() => changeStatus.mutate("sent")} disabled={changeStatus.isPending}>
                <Send className="size-4" /> Enviar
              </Button>
            ) : null}
            {data.status === "sent" ? (
              <>
                <Button
                  variant="destructive"
                  onClick={() => changeStatus.mutate("rejected")}
                  disabled={changeStatus.isPending}
                >
                  <XCircle className="size-4" /> Rechazar
                </Button>
                <Button onClick={() => changeStatus.mutate("accepted")} disabled={changeStatus.isPending}>
                  <CheckCircle2 className="size-4" /> Aceptar
                </Button>
              </>
            ) : null}
            {data.status === "draft" ? (
              <Button variant="ghost" size="icon" onClick={() => setDeleteOpen(true)} aria-label="Eliminar">
                <Trash2 className="size-4 text-danger" />
              </Button>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <QuoteStatusBadge status={data.displayStatus} />
        {data.expired ? (
          <span className="text-xs text-warning">La fecha de validez ya pasó.</span>
        ) : null}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Detalle de la cotización</CardTitle>
            <span className="text-sm text-ink-600">{data.items.length} ítems</span>
          </CardHeader>
          <CardContent className="pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Descripción</TableHead>
                  <TableHead className="text-right">Cant.</TableHead>
                  <TableHead className="text-right">Precio</TableHead>
                  <TableHead className="text-right">Desc.</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium text-ink-900">{item.description}</TableCell>
                    <TableCell className="text-right">{item.quantity}</TableCell>
                    <TableCell className="text-right">{currencyDetailed(item.unitPrice)}</TableCell>
                    <TableCell className="text-right">{item.discountPercent}%</TableCell>
                    <TableCell className="text-right font-medium text-ink-900">
                      {currencyDetailed(item.lineTotal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {data.notes ? (
              <div className="mt-4 rounded-xl bg-cream-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Notas</p>
                <p className="mt-1 text-sm text-ink-700">{data.notes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium text-ink-900">{data.customer.name}</p>
              <p className="text-ink-600">{data.customer.taxId ?? "Sin documento"}</p>
              <p className="text-ink-600">{data.customer.email ?? "—"}</p>
              <p className="text-ink-600">{data.customer.phone ?? "—"}</p>
              <p className="text-ink-600">
                {data.customer.address ?? ""} {data.customer.city ?? ""}
              </p>
              <Button variant="link" className="h-auto p-0" asChild>
                <Link to={`/crm/clientes/${data.customerId}`}>Ver ficha del cliente</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Totales</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-600">Subtotal</span>
                <span className="font-medium text-ink-900">{currencyDetailed(data.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-600">Impuesto ({data.taxRate}%)</span>
                <span className="font-medium text-ink-900">{currencyDetailed(data.taxAmount)}</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink-900">Total</span>
                <span className="text-xl font-semibold text-brand-700">{currencyDetailed(data.total)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Eliminar cotización"
        description={`Se eliminará la cotización ${data.number} y sus ítems. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </div>
  );
}
