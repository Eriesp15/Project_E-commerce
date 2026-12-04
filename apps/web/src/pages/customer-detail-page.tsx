import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Target,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { contactInputSchema, type ContactInput } from "@business-hub/contracts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { StageBadge, QuoteStatusBadge, ActivityTypeBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState, PageLoader } from "@/components/shared/states";
import { CustomerFormDialog } from "@/pages/customers-page";
import { api } from "@/lib/api";
import { currency, formatDate, formatDateTime, CUSTOMER_TYPE_LABELS } from "@/lib/format";

type Contact = {
  id: string;
  name: string;
  position: string | null;
  email: string | null;
  phone: string | null;
  isPrimary: boolean;
};

type CustomerDetail = {
  id: string;
  type: "company" | "person";
  name: string;
  taxId: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  source: string | null;
  status: "active" | "inactive";
  createdAt: string;
  contacts: Contact[];
  opportunities: {
    id: string;
    title: string;
    stage: string;
    amount: number;
    expectedCloseDate: string | null;
  }[];
  quotes: {
    id: string;
    number: string;
    issueDate: string;
    status: string;
    displayStatus: string;
    total: number;
  }[];
  activities: {
    id: string;
    type: string;
    subject: string;
    dueAt: string | null;
    completedAt: string | null;
    overdue: boolean;
  }[];
};

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["customer", id],
    queryFn: () => api.get<CustomerDetail>(`/customers/${id}`),
    enabled: Boolean(id),
  });

  if (isLoading) return <PageLoader />;
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />;

  const openOpportunities = data.opportunities.filter(
    (opportunity) => opportunity.stage !== "won" && opportunity.stage !== "lost",
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-sm text-ink-600">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/crm">
            <ArrowLeft className="size-4" /> Clientes
          </Link>
        </Button>
      </div>

      <PageHeader
        title={data.name}
        description={`${CUSTOMER_TYPE_LABELS[data.type]} · ${data.city ?? "Sin ciudad"} · Cliente desde ${formatDate(data.createdAt)}`}
        actions={
          <>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="size-4" /> Editar
            </Button>
            <Button onClick={() => navigate(`/cotizaciones/nueva?customerId=${data.id}`)}>
              <Plus className="size-4" /> Nueva cotización
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={data.status === "active" ? "success" : "secondary"}>
          {data.status === "active" ? "Activo" : "Inactivo"}
        </Badge>
        {data.taxId ? <Badge variant="outline">NIT {data.taxId}</Badge> : null}
        {data.source ? <Badge variant="secondary">Origen: {data.source}</Badge> : null}
        <Badge variant="outline">{data.contacts.length} contactos</Badge>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.6fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Información de contacto</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <Building2 className="mt-0.5 size-4 text-ink-400" />
                <div>
                  <p className="text-xs text-ink-400">Razón social / documento</p>
                  <p className="text-ink-900">{data.name}</p>
                  <p className="text-xs text-ink-600">{data.taxId ?? "Sin documento"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 size-4 text-ink-400" />
                <div>
                  <p className="text-xs text-ink-400">Correo</p>
                  <p className="text-ink-900">{data.email ?? "—"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 size-4 text-ink-400" />
                <div>
                  <p className="text-xs text-ink-400">Teléfono</p>
                  <p className="text-ink-900">{data.phone ?? "—"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 text-ink-400" />
                <div>
                  <p className="text-xs text-ink-400">Dirección</p>
                  <p className="text-ink-900">{data.address ?? "—"}</p>
                  <p className="text-xs text-ink-600">{data.city ?? ""}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Contactos</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setContactOpen(true)}>
                <Plus className="size-4" /> Agregar
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.contacts.length === 0 ? (
                <p className="py-4 text-center text-sm text-ink-600">Sin contactos registrados.</p>
              ) : (
                data.contacts.map((contact) => (
                  <div key={contact.id} className="flex items-start gap-3 rounded-xl bg-cream-50 p-3">
                    <div className="flex size-9 items-center justify-center rounded-full bg-white text-ink-600 ring-1 ring-black/5">
                      <UserRound className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-ink-900">{contact.name}</p>
                        {contact.isPrimary ? <Badge variant="default">Principal</Badge> : null}
                      </div>
                      <p className="text-xs text-ink-600">{contact.position ?? "Sin cargo"}</p>
                      <p className="mt-0.5 truncate text-xs text-ink-400">
                        {contact.email ?? "—"} · {contact.phone ?? "—"}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Actividades recientes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.activities.length === 0 ? (
                <p className="py-4 text-center text-sm text-ink-600">Sin actividades registradas.</p>
              ) : (
                data.activities.slice(0, 6).map((activity) => (
                  <div key={activity.id} className="flex items-start gap-3">
                    <div className="mt-0.5 flex size-8 items-center justify-center rounded-lg bg-cream-100 text-ink-600">
                      <CalendarClock className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink-900">{activity.subject}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <ActivityTypeBadge type={activity.type} />
                        <span className="text-xs text-ink-400">{formatDateTime(activity.dueAt)}</span>
                        {activity.completedAt ? (
                          <Badge variant="success">Completada</Badge>
                        ) : activity.overdue ? (
                          <Badge variant="danger">Vencida</Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Oportunidades</CardTitle>
              <Badge variant="secondary">{openOpportunities.length} abiertas</Badge>
            </CardHeader>
            <CardContent className="pt-0">
              {data.opportunities.length === 0 ? (
                <EmptyState
                  icon={Target}
                  title="Sin oportunidades"
                  description="Registra una oportunidad para dar seguimiento a este cliente."
                  className="py-8"
                />
              ) : (
                <div className="divide-y divide-black/5">
                  {data.opportunities.map((opportunity) => (
                    <div key={opportunity.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink-900">{opportunity.title}</p>
                        <p className="text-xs text-ink-400">
                          Cierre estimado: {formatDate(opportunity.expectedCloseDate)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-sm font-medium text-ink-900">
                          {currency(opportunity.amount)}
                        </span>
                        <StageBadge stage={opportunity.stage} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Cotizaciones</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link to={`/cotizaciones?customerId=${data.id}`}>Ver todas</Link>
              </Button>
            </CardHeader>
            <CardContent className="pt-0">
              {data.quotes.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="Sin cotizaciones"
                  description="Crea la primera cotización para este cliente."
                  className="py-8"
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Número</TableHead>
                      <TableHead>Emisión</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.quotes.map((quote) => (
                      <TableRow key={quote.id}>
                        <TableCell>
                          <Link
                            to={`/cotizaciones/${quote.id}`}
                            className="font-medium text-brand-700 hover:underline"
                          >
                            {quote.number}
                          </Link>
                        </TableCell>
                        <TableCell>{formatDate(quote.issueDate)}</TableCell>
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
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <CustomerFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        customer={{
          ...data,
          createdAt: data.createdAt,
        }}
        onSaved={() => {
          setEditOpen(false);
          queryClient.invalidateQueries({ queryKey: ["customer", id] });
          queryClient.invalidateQueries({ queryKey: ["customers"] });
        }}
      />

      <ContactDialog
        open={contactOpen}
        onOpenChange={setContactOpen}
        customerId={data.id}
        onSaved={() => {
          setContactOpen(false);
          queryClient.invalidateQueries({ queryKey: ["customer", id] });
        }}
      />
    </div>
  );
}

function ContactDialog({
  open,
  onOpenChange,
  customerId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  onSaved: () => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ContactInput>({
    resolver: zodResolver(contactInputSchema) as unknown as Resolver<ContactInput>,
    defaultValues: { name: "", position: "", email: "", phone: "", isPrimary: false },
  });

  const mutation = useMutation({
    mutationFn: (values: ContactInput) => api.post(`/customers/${customerId}/contacts`, values),
    onSuccess: () => {
      toast.success("Contacto agregado");
      reset();
      onSaved();
    },
    onError: () => toast.error("No se pudo agregar el contacto"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo contacto</DialogTitle>
          <DialogDescription>Agrega una persona de contacto para este cliente.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="contact-name">Nombre</Label>
            <Input id="contact-name" placeholder="Nombre completo" {...register("name")} />
            {errors.name ? <p className="text-xs text-danger">{errors.name.message}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="contact-position">Cargo</Label>
            <Input id="contact-position" placeholder="Gerente de compras" {...register("position")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="contact-email">Correo</Label>
              <Input id="contact-email" type="email" {...register("email")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-phone">Teléfono</Label>
              <Input id="contact-phone" {...register("phone")} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-700">
            <Checkbox
              checked={watch("isPrimary")}
              onCheckedChange={(checked) => setValue("isPrimary", Boolean(checked))}
            />
            Marcar como contacto principal
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Guardando..." : "Agregar contacto"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
