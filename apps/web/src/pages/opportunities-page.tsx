import { useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  MoreHorizontal,
  Plus,
  Search,
  Target,
  TrendingUp,
  Trophy,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  OPPORTUNITY_STAGES,
  opportunityInputSchema,
  type OpportunityInput,
} from "@business-hub/contracts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { StageBadge } from "@/components/shared/badges";
import { PageLoader, ErrorState } from "@/components/shared/states";
import { api, qs } from "@/lib/api";
import { currency, formatDate, STAGE_LABELS } from "@/lib/format";

type Opportunity = {
  id: string;
  customerId: string;
  customerName: string | null;
  title: string;
  amount: number;
  stage: string;
  probability: number;
  expectedCloseDate: string | null;
  source: string | null;
};

type Pipeline = {
  stages: { stage: string; count: number; amount: number }[];
  openCount: number;
  openAmount: number;
  wonCount: number;
  lostCount: number;
};

type CustomerOption = { id: string; name: string };

const boardStages = OPPORTUNITY_STAGES.filter((stage) => stage !== "won" && stage !== "lost");

export function OpportunitiesPage() {
  const [q, setQ] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Opportunity | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["opportunities", q],
    queryFn: () => api.getPaged<Opportunity>(`/opportunities${qs({ pageSize: 100, q })}`),
  });

  const { data: pipeline } = useQuery({
    queryKey: ["opportunities", "pipeline"],
    queryFn: () => api.get<Pipeline>("/opportunities/pipeline"),
  });

  const { data: customers } = useQuery({
    queryKey: ["customers", "options"],
    queryFn: () => api.getPaged<CustomerOption>("/customers?pageSize=100"),
  });

  const moveStage = useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: string }) =>
      api.patch(`/opportunities/${id}`, { stage }),
    onSuccess: () => {
      toast.success("Etapa actualizada");
      queryClient.invalidateQueries({ queryKey: ["opportunities"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
    },
    onError: () => toast.error("No se pudo actualizar la etapa"),
  });

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  if (isLoading) return <PageLoader />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Oportunidades"
        description="Visualiza tu pipeline, prioriza negociaciones y registra el avance comercial."
        actions={
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nueva oportunidad
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pipeline abierto"
          value={currency(pipeline?.openAmount ?? 0)}
          hint={`${pipeline?.openCount ?? 0} oportunidades activas`}
          icon={Target}
          tone="brand"
        />
        <StatCard
          label="Ganadas"
          value={String(pipeline?.wonCount ?? 0)}
          hint="Oportunidades cerradas con éxito"
          icon={Trophy}
          tone="success"
        />
        <StatCard
          label="Perdidas"
          value={String(pipeline?.lostCount ?? 0)}
          hint="Oportunidades no concretadas"
          icon={XCircle}
          tone="warning"
        />
        <StatCard
          label="Etapas activas"
          value={String(boardStages.length)}
          hint="Nuevo → Negociación"
          icon={TrendingUp}
          tone="info"
        />
      </div>

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <Input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Buscar por título o cliente..."
            className="pl-9"
          />
        </div>
      </Card>

      <div className="grid gap-4 overflow-x-auto pb-2 lg:grid-cols-5">
        {boardStages.map((stage) => {
          const items = data.data.filter((opportunity) => opportunity.stage === stage);
          const total = items.reduce((acc, item) => acc + item.amount, 0);
          return (
            <div key={stage} className="min-w-[240px] rounded-2xl bg-cream-100/60 p-3">
              <div className="mb-3 flex items-center justify-between px-1">
                <div>
                  <p className="text-sm font-semibold text-ink-900">{STAGE_LABELS[stage]}</p>
                  <p className="text-xs text-ink-400">{items.length} · {currency(total)}</p>
                </div>
                <StageBadge stage={stage} />
              </div>
              <div className="space-y-2.5">
                {items.map((opportunity) => (
                  <Card key={opportunity.id} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(opportunity);
                          setFormOpen(true);
                        }}
                        className="min-w-0 text-left"
                      >
                        <p className="line-clamp-2 text-sm font-medium text-ink-900">
                          {opportunity.title}
                        </p>
                        <p className="mt-1 truncate text-xs text-ink-600">{opportunity.customerName}</p>
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="size-7 shrink-0">
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Mover a</DropdownMenuLabel>
                          {OPPORTUNITY_STAGES.filter((item) => item !== opportunity.stage).map((item) => (
                            <DropdownMenuItem
                              key={item}
                              onClick={() => moveStage.mutate({ id: opportunity.id, stage: item })}
                            >
                              {STAGE_LABELS[item]}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => {
                              setEditing(opportunity);
                              setFormOpen(true);
                            }}
                          >
                            Editar oportunidad
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-sm font-semibold text-ink-900">
                        {currency(opportunity.amount)}
                      </span>
                      <Badge variant="secondary">{opportunity.probability}%</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-ink-400">
                      Cierre: {formatDate(opportunity.expectedCloseDate)}
                    </p>
                  </Card>
                ))}
                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-black/10 px-3 py-6 text-center text-xs text-ink-400">
                    Sin oportunidades
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <OpportunityDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        opportunity={editing}
        customers={customers?.data ?? []}
        onSaved={() => {
          setFormOpen(false);
          queryClient.invalidateQueries({ queryKey: ["opportunities"] });
          queryClient.invalidateQueries({ queryKey: ["analytics"] });
        }}
      />
    </div>
  );
}

function OpportunityDialog({
  open,
  onOpenChange,
  opportunity,
  customers,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  opportunity: Opportunity | null;
  customers: CustomerOption[];
  onSaved: () => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<OpportunityInput>({
    resolver: zodResolver(opportunityInputSchema) as unknown as Resolver<OpportunityInput>,
    defaultValues: {
      customerId: "",
      title: "",
      amount: 0,
      stage: "new",
      probability: 10,
      expectedCloseDate: "",
      source: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    reset(
      opportunity
        ? {
            customerId: opportunity.customerId,
            title: opportunity.title,
            amount: opportunity.amount,
            stage: opportunity.stage as OpportunityInput["stage"],
            probability: opportunity.probability,
            expectedCloseDate: opportunity.expectedCloseDate ?? "",
            source: opportunity.source ?? "",
          }
        : {
            customerId: customers[0]?.id ?? "",
            title: "",
            amount: 0,
            stage: "new",
            probability: 10,
            expectedCloseDate: "",
            source: "",
          },
    );
  }, [open, opportunity, customers, reset]);

  const mutation = useMutation({
    mutationFn: (values: OpportunityInput) =>
      opportunity
        ? api.patch(`/opportunities/${opportunity.id}`, values)
        : api.post("/opportunities", values),
    onSuccess: () => {
      toast.success(opportunity ? "Oportunidad actualizada" : "Oportunidad creada");
      onSaved();
    },
    onError: (error: { message?: string }) => toast.error(error.message ?? "No se pudo guardar"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{opportunity ? "Editar oportunidad" : "Nueva oportunidad"}</DialogTitle>
          <DialogDescription>
            Asigna un cliente, monto estimado y etapa del proceso comercial.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="customerId">Cliente</Label>
            <NativeSelect id="customerId" {...register("customerId")}>
              <option value="">Selecciona un cliente</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </NativeSelect>
            {errors.customerId ? (
              <p className="text-xs text-danger">{errors.customerId.message}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="title">Título</Label>
            <Input id="title" placeholder="Compra anual de papelería" {...register("title")} />
            {errors.title ? <p className="text-xs text-danger">{errors.title.message}</p> : null}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="amount">Monto estimado (BOB)</Label>
              <Input id="amount" type="number" min="0" step="0.01" {...register("amount")} />
              {errors.amount ? <p className="text-xs text-danger">{errors.amount.message}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stage">Etapa</Label>
              <NativeSelect id="stage" {...register("stage")}>
                {OPPORTUNITY_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABELS[stage]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="probability">Probabilidad (%)</Label>
              <Input id="probability" type="number" min="0" max="100" {...register("probability")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="expectedCloseDate">Cierre estimado</Label>
              <Input id="expectedCloseDate" type="date" {...register("expectedCloseDate")} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="source">Origen</Label>
            <Input id="source" placeholder="Referido, sitio web..." {...register("source")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Guardando..." : opportunity ? "Guardar cambios" : "Crear oportunidad"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
