import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import { PageHeader } from "@/components/shared/page-header";
import { ErrorState, PageLoader } from "@/components/shared/states";
import { api } from "@/lib/api";
import { currencyDetailed } from "@/lib/format";

type CustomerOption = { id: string; name: string };
type ProductOption = {
  id: string;
  sku: string;
  name: string;
  price: number;
  stock: number;
  unit: string;
};

type QuoteLine = {
  key: string;
  productId: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
};

type QuoteDetail = {
  id: string;
  number: string;
  customerId: string;
  issueDate: string;
  validUntil: string | null;
  taxRate: number;
  notes: string | null;
  status: string;
  items: {
    productId: string | null;
    description: string;
    quantity: number;
    unitPrice: number;
    discountPercent: number;
  }[];
};

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const newLine = (): QuoteLine => ({
  key: crypto.randomUUID(),
  productId: null,
  description: "",
  quantity: 1,
  unitPrice: 0,
  discountPercent: 0,
});

export function QuoteFormPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [customerId, setCustomerId] = useState(searchParams.get("customerId") ?? "");
  const [issueDate, setIssueDate] = useState(today());
  const [validUntil, setValidUntil] = useState(addDays(15));
  const [taxRate, setTaxRate] = useState(13);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<QuoteLine[]>([newLine()]);
  const [productToAdd, setProductToAdd] = useState("");

  const { data: customers } = useQuery({
    queryKey: ["customers", "options"],
    queryFn: () => api.getPaged<CustomerOption>("/customers?pageSize=100"),
  });

  const { data: products } = useQuery({
    queryKey: ["products", "options"],
    queryFn: () => api.getPaged<ProductOption>("/products?pageSize=100&status=active"),
  });

  const { data: quote, isLoading, isError, refetch } = useQuery({
    queryKey: ["quote", id],
    queryFn: () => api.get<QuoteDetail>(`/quotes/${id}`),
    enabled: isEdit,
  });

  useEffect(() => {
    if (!quote) return;
    setCustomerId(quote.customerId);
    setIssueDate(quote.issueDate);
    setValidUntil(quote.validUntil ?? addDays(15));
    setTaxRate(quote.taxRate);
    setNotes(quote.notes ?? "");
    setLines(
      quote.items.map((item) => ({
        key: crypto.randomUUID(),
        productId: item.productId,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discountPercent: item.discountPercent,
      })),
    );
  }, [quote]);

  const totals = useMemo(() => {
    const subtotal = lines.reduce((acc, line) => {
      const gross = line.quantity * line.unitPrice;
      return acc + gross * (1 - line.discountPercent / 100);
    }, 0);
    const tax = subtotal * (taxRate / 100);
    return { subtotal, tax, total: subtotal + tax };
  }, [lines, taxRate]);

  const updateLine = (key: string, patch: Partial<QuoteLine>) => {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  };

  const addProduct = (productId: string) => {
    const product = products?.data.find((item) => item.id === productId);
    if (!product) return;
    setLines((current) => [
      ...current.filter((line) => line.description || line.productId),
      {
        key: crypto.randomUUID(),
        productId: product.id,
        description: product.name,
        quantity: 1,
        unitPrice: product.price,
        discountPercent: 0,
      },
    ]);
    setProductToAdd("");
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!customerId) throw new Error("Selecciona un cliente");
      const validLines = lines.filter((line) => line.description.trim() && line.quantity > 0);
      if (validLines.length === 0) throw new Error("Agrega al menos un ítem con descripción y cantidad");

      const payload = {
        customerId,
        issueDate,
        validUntil,
        taxRate,
        notes,
        items: validLines.map((line) => ({
          productId: line.productId,
          description: line.description,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          discountPercent: line.discountPercent,
        })),
      };

      return isEdit
        ? api.patch<{ id: string }>(`/quotes/${id}`, payload)
        : api.post<{ id: string }>("/quotes", payload);
    },
    onSuccess: (result) => {
      toast.success(isEdit ? "Cotización actualizada" : "Cotización creada");
      queryClient.invalidateQueries({ queryKey: ["quotes"] });
      navigate(`/cotizaciones/${result.id ?? id}`);
    },
    onError: (error: { message?: string }) => toast.error(error.message ?? "No se pudo guardar la cotización"),
  });

  if (isEdit && isLoading) return <PageLoader />;
  if (isEdit && (isError || !quote)) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" asChild className="-ml-2">
        <Link to="/cotizaciones">
          <ArrowLeft className="size-4" /> Cotizaciones
        </Link>
      </Button>

      <PageHeader
        title={isEdit ? `Editar ${quote?.number}` : "Nueva cotización"}
        description="Selecciona el cliente, agrega productos y ajusta cantidades, descuentos e impuestos."
      />

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Datos generales</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="quote-customer">Cliente</Label>
                <NativeSelect
                  id="quote-customer"
                  value={customerId}
                  onChange={(event) => setCustomerId(event.target.value)}
                >
                  <option value="">Selecciona un cliente</option>
                  {customers?.data.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="issueDate">Fecha de emisión</Label>
                <Input
                  id="issueDate"
                  type="date"
                  value={issueDate}
                  onChange={(event) => setIssueDate(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="validUntil">Válida hasta</Label>
                <Input
                  id="validUntil"
                  type="date"
                  value={validUntil}
                  onChange={(event) => setValidUntil(event.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Ítems</CardTitle>
              <div className="flex items-center gap-2">
                <NativeSelect
                  value={productToAdd}
                  onChange={(event) => addProduct(event.target.value)}
                  className="w-56"
                >
                  <option value="">Agregar producto...</option>
                  {products?.data.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} · {currencyDetailed(product.price)}
                    </option>
                  ))}
                </NativeSelect>
                <Button variant="outline" size="sm" onClick={() => setLines((current) => [...current, newLine()])}>
                  <Plus className="size-4" /> Línea
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {lines.map((line, index) => {
                const lineTotal = line.quantity * line.unitPrice * (1 - line.discountPercent / 100);
                return (
                  <div key={line.key} className="rounded-xl border border-black/5 bg-cream-50/60 p-3">
                    <div className="flex items-start gap-2">
                      <span className="mt-2 text-xs font-medium text-ink-400">{index + 1}</span>
                      <div className="flex-1 space-y-2">
                        <Input
                          value={line.description}
                          onChange={(event) => updateLine(line.key, { description: event.target.value })}
                          placeholder="Descripción del ítem"
                        />
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div>
                            <Label className="text-[11px] text-ink-400">Cantidad</Label>
                            <Input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={line.quantity}
                              onChange={(event) =>
                                updateLine(line.key, { quantity: Number(event.target.value) })
                              }
                            />
                          </div>
                          <div>
                            <Label className="text-[11px] text-ink-400">Precio unit.</Label>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={line.unitPrice}
                              onChange={(event) =>
                                updateLine(line.key, { unitPrice: Number(event.target.value) })
                              }
                            />
                          </div>
                          <div>
                            <Label className="text-[11px] text-ink-400">Desc. %</Label>
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              value={line.discountPercent}
                              onChange={(event) =>
                                updateLine(line.key, { discountPercent: Number(event.target.value) })
                              }
                            />
                          </div>
                          <div>
                            <Label className="text-[11px] text-ink-400">Total</Label>
                            <div className="flex h-10 items-center rounded-lg bg-white px-3 text-sm font-medium text-ink-900 ring-1 ring-black/5">
                              {currencyDetailed(lineTotal)}
                            </div>
                          </div>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="mt-6 text-ink-400 hover:text-danger"
                        onClick={() =>
                          setLines((current) =>
                            current.length === 1 ? [newLine()] : current.filter((item) => item.key !== line.key),
                          )
                        }
                        aria-label="Eliminar ítem"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notas</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Condiciones, tiempo de entrega, observaciones..."
              />
            </CardContent>
          </Card>
        </div>

        <div>
          <Card className="sticky top-24">
            <CardHeader>
              <CardTitle>Resumen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-600">Subtotal</span>
                <span className="font-medium text-ink-900">{currencyDetailed(totals.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="text-ink-600">Impuesto (%)</span>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={taxRate}
                  onChange={(event) => setTaxRate(Number(event.target.value))}
                  className="h-8 w-24 text-right"
                />
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-600">Impuesto</span>
                <span className="font-medium text-ink-900">{currencyDetailed(totals.tax)}</span>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink-900">Total</span>
                <span className="text-xl font-semibold text-brand-700">{currencyDetailed(totals.total)}</span>
              </div>
              <p className="text-xs text-ink-400">
                El servidor recalcula los totales con precisión decimal al guardar.
              </p>
              <Button className="w-full" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
                <Save className="size-4" />
                {mutation.isPending ? "Guardando..." : isEdit ? "Guardar cambios" : "Crear cotización"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
