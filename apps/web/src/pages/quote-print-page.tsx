import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, PageLoader } from "@/components/shared/states";
import { api } from "@/lib/api";
import { currencyDetailed, formatDate } from "@/lib/format";

type PrintData = {
  company: {
    name: string;
    tagline: string;
    address: string;
    phone: string;
    email: string;
    taxId: string;
  };
  quote: {
    number: string;
    issueDate: string;
    validUntil: string | null;
    status: string;
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    total: number;
    notes: string | null;
    items: {
      id: string;
      description: string;
      quantity: number;
      unitPrice: number;
      discountPercent: number;
      lineTotal: number;
    }[];
  };
  customer: {
    name: string;
    taxId: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    city: string | null;
  };
};

export function QuotePrintPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["quote-print", id],
    queryFn: () => api.get<PrintData>(`/quotes/${id}/print`),
    enabled: Boolean(id),
  });

  if (isLoading) return <PageLoader />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="min-h-screen bg-cream-100 py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-5 flex max-w-3xl items-center justify-between px-4">
        <Button variant="outline" asChild>
          <Link to={`/cotizaciones/${id}`}>
            <ArrowLeft className="size-4" /> Volver
          </Link>
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="size-4" /> Imprimir / Guardar PDF
        </Button>
      </div>

      <div className="print-sheet mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-xl sm:p-12">
        <div className="flex flex-col gap-6 border-b border-black/10 pb-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-xl bg-brand-700 text-sm font-bold text-white">
                BH
              </div>
              <div>
                <p className="text-lg font-semibold text-ink-900">{data.company.name}</p>
                <p className="text-xs text-ink-600">{data.company.tagline}</p>
              </div>
            </div>
            <div className="mt-4 space-y-0.5 text-xs text-ink-600">
              <p>{data.company.address}</p>
              <p>{data.company.phone} · {data.company.email}</p>
              <p>NIT {data.company.taxId}</p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-widest text-ink-400">Cotización</p>
            <p className="mt-1 text-2xl font-semibold text-brand-700">{data.quote.number}</p>
            <div className="mt-3 space-y-0.5 text-xs text-ink-600">
              <p>Emisión: {formatDate(data.quote.issueDate)}</p>
              <p>Válida hasta: {formatDate(data.quote.validUntil)}</p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 py-8 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-ink-400">Cliente</p>
            <p className="mt-2 font-medium text-ink-900">{data.customer.name}</p>
            <div className="mt-1 space-y-0.5 text-sm text-ink-600">
              <p>{data.customer.taxId ?? "Sin documento"}</p>
              <p>{data.customer.email ?? ""}</p>
              <p>{data.customer.phone ?? ""}</p>
              <p>
                {data.customer.address ?? ""} {data.customer.city ?? ""}
              </p>
            </div>
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-widest text-ink-400">Resumen</p>
            <p className="mt-2 text-sm text-ink-600">
              {data.quote.items.length} ítems · Impuesto {data.quote.taxRate}%
            </p>
          </div>
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-black/10 text-left text-xs uppercase tracking-wide text-ink-400">
              <th className="py-3 pr-3 font-semibold">Descripción</th>
              <th className="px-2 py-3 text-right font-semibold">Cant.</th>
              <th className="px-2 py-3 text-right font-semibold">Precio</th>
              <th className="px-2 py-3 text-right font-semibold">Desc.</th>
              <th className="py-3 pl-3 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.quote.items.map((item) => (
              <tr key={item.id} className="border-b border-black/5">
                <td className="py-3 pr-3 text-ink-900">{item.description}</td>
                <td className="px-2 py-3 text-right text-ink-700">{item.quantity}</td>
                <td className="px-2 py-3 text-right text-ink-700">{currencyDetailed(item.unitPrice)}</td>
                <td className="px-2 py-3 text-right text-ink-700">{item.discountPercent}%</td>
                <td className="py-3 pl-3 text-right font-medium text-ink-900">
                  {currencyDetailed(item.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 flex justify-end">
          <div className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-600">Subtotal</span>
              <span className="text-ink-900">{currencyDetailed(data.quote.subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-600">Impuesto ({data.quote.taxRate}%)</span>
              <span className="text-ink-900">{currencyDetailed(data.quote.taxAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-black/10 pt-2 text-base font-semibold">
              <span className="text-ink-900">Total</span>
              <span className="text-brand-700">{currencyDetailed(data.quote.total)}</span>
            </div>
          </div>
        </div>

        {data.quote.notes ? (
          <div className="mt-8 rounded-xl bg-cream-50 p-4 text-sm text-ink-700">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Notas</p>
            <p className="mt-1">{data.quote.notes}</p>
          </div>
        ) : null}

        <p className="mt-10 border-t border-black/10 pt-4 text-center text-xs text-ink-400">
          Documento de demostración generado por Business Hub. Los datos son ficticios.
        </p>
      </div>
    </div>
  );
}
