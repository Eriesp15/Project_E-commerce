import { useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  ACTIVITY_TYPES,
  activityInputSchema,
  type ActivityInput,
} from "@business-hub/contracts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageLoader, ErrorState } from "@/components/shared/states";
import { ActivityTypeBadge } from "@/components/shared/badges";
import { api, qs } from "@/lib/api";
import { ACTIVITY_LABELS, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type Activity = {
  id: string;
  customerId: string | null;
  customerName: string | null;
  type: string;
  subject: string;
  notes: string | null;
  dueAt: string | null;
  completedAt: string | null;
  overdue: boolean;
};

type CustomerOption = { id: string; name: string };

const filters = [
  { value: "pending", label: "Pendientes" },
  { value: "overdue", label: "Vencidas" },
  { value: "completed", label: "Completadas" },
  { value: "", label: "Todas" },
];

export function ActivitiesPage() {
  const [status, setStatus] = useState("pending");
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["activities", status],
    queryFn: () => api.getPaged<Activity>(`/activities${qs({ pageSize: 100, status })}`),
  });

  const { data: summary } = useQuery({
    queryKey: ["activities", "summary"],
    queryFn: () => api.get<{ pending: number; overdue: number }>("/activities/summary"),
  });

  const { data: customers } = useQuery({
    queryKey: ["customers", "options"],
    queryFn: () => api.getPaged<CustomerOption>("/customers?pageSize=100"),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["activities"] });
    queryClient.invalidateQueries({ queryKey: ["analytics"] });
  };

  const complete = useMutation({
    mutationFn: (id: string) => api.post(`/activities/${id}/complete`),
    onSuccess: () => {
      toast.success("Actividad completada");
      invalidate();
    },
    onError: () => toast.error("No se pudo completar la actividad"),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/activities/${id}`),
    onSuccess: () => {
      toast.success("Actividad eliminada");
      invalidate();
    },
    onError: () => toast.error("No se pudo eliminar la actividad"),
  });

  if (isLoading) return <PageLoader />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Actividades"
        description="Agenda llamadas, correos, reuniones y tareas de seguimiento comercial."
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus className="size-4" /> Nueva actividad
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Pendientes"
          value={String(summary?.pending ?? 0)}
          hint="Actividades por completar"
          icon={Clock}
          tone="info"
        />
        <StatCard
          label="Vencidas"
          value={String(summary?.overdue ?? 0)}
          hint="Requieren atención inmediata"
          icon={CalendarClock}
          tone="warning"
        />
        <StatCard
          label="En esta vista"
          value={String(data.meta.total)}
          hint={`Filtro: ${filters.find((filter) => filter.value === status)?.label}`}
          icon={CheckCircle2}
          tone="success"
        />
      </div>

      <Card>
        <CardHeader className="gap-4 pb-4">
          <div className="flex flex-wrap gap-2">
            {filters.map((filter) => (
              <Button
                key={filter.value}
                variant={status === filter.value ? "default" : "outline"}
                size="sm"
                onClick={() => setStatus(filter.value)}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {data.data.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No hay actividades en esta vista"
              description="Crea una nueva actividad o cambia el filtro para ver más resultados."
              action={
                <Button onClick={() => setOpen(true)}>
                  <Plus className="size-4" /> Nueva actividad
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-black/5">
              {data.data.map((activity) => (
                <div key={activity.id} className="flex items-start gap-3 py-4">
                  <button
                    type="button"
                    onClick={() => !activity.completedAt && complete.mutate(activity.id)}
                    className="mt-0.5 text-ink-400 transition-colors hover:text-success"
                    aria-label="Completar actividad"
                  >
                    {activity.completedAt ? (
                      <CheckCircle2 className="size-5 text-success" />
                    ) : (
                      <Circle className="size-5" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          "text-sm font-medium text-ink-900",
                          activity.completedAt && "line-through text-ink-400",
                        )}
                      >
                        {activity.subject}
                      </p>
                      <ActivityTypeBadge type={activity.type} />
                      {!activity.completedAt && activity.overdue ? (
                        <Badge variant="danger">Vencida</Badge>
                      ) : null}
                      {activity.completedAt ? <Badge variant="success">Completada</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs text-ink-600">
                      {activity.customerName ?? "Sin cliente"} · {formatDateTime(activity.dueAt)}
                    </p>
                    {activity.notes ? (
                      <p className="mt-1 line-clamp-2 text-xs text-ink-400">{activity.notes}</p>
                    ) : null}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-ink-400 hover:text-danger"
                    onClick={() => remove.mutate(activity.id)}
                    aria-label="Eliminar actividad"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ActivityDialog
        open={open}
        onOpenChange={setOpen}
        customers={customers?.data ?? []}
        onSaved={() => {
          setOpen(false);
          invalidate();
        }}
      />
    </div>
  );
}

function ActivityDialog({
  open,
  onOpenChange,
  customers,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: CustomerOption[];
  onSaved: () => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ActivityInput>({
    resolver: zodResolver(activityInputSchema) as unknown as Resolver<ActivityInput>,
    defaultValues: {
      customerId: "",
      type: "task",
      subject: "",
      notes: "",
      dueAt: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    reset({
      customerId: customers[0]?.id ?? "",
      type: "task",
      subject: "",
      notes: "",
      dueAt: "",
    });
  }, [open, customers, reset]);

  const mutation = useMutation({
    mutationFn: (values: ActivityInput) => api.post("/activities", values),
    onSuccess: () => {
      toast.success("Actividad creada");
      onSaved();
    },
    onError: (error: { message?: string }) => toast.error(error.message ?? "No se pudo crear"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nueva actividad</DialogTitle>
          <DialogDescription>Registra el seguimiento que deseas realizar.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="activity-customer">Cliente</Label>
            <NativeSelect id="activity-customer" {...register("customerId")}>
              <option value="">Sin cliente</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="activity-type">Tipo</Label>
              <NativeSelect id="activity-type" {...register("type")}>
                {ACTIVITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {ACTIVITY_LABELS[type]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="activity-due">Fecha y hora</Label>
              <Input id="activity-due" type="datetime-local" {...register("dueAt")} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-subject">Asunto</Label>
            <Input id="activity-subject" placeholder="Llamar para confirmar interés" {...register("subject")} />
            {errors.subject ? <p className="text-xs text-danger">{errors.subject.message}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-notes">Notas</Label>
            <Textarea id="activity-notes" placeholder="Detalles de la actividad..." {...register("notes")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Guardando..." : "Crear actividad"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
