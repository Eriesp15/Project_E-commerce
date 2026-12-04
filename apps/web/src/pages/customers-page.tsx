import { useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  customerInputSchema,
  type CustomerInput,
  type CustomerType,
} from "@business-hub/contracts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState, PageLoader } from "@/components/shared/states";
import { api, qs } from "@/lib/api";
import { CUSTOMER_TYPE_LABELS, formatDate } from "@/lib/format";

export type Customer = {
  id: string;
  type: CustomerType;
  name: string;
  taxId: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  address: string | null;
  source: string | null;
  status: "active" | "inactive";
  createdAt: string;
};

type CustomersResponse = {
  data: Customer[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

const emptyValues: CustomerInput = {
  type: "company",
  name: "",
  taxId: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  source: "",
  status: "active",
};

export function CustomersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(searchParams.get("new") === "1");
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deactivating, setDeactivating] = useState<Customer | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => setPage(1), 250);
    return () => clearTimeout(timer);
  }, [q]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["customers", page, q, status, type],
    queryFn: () =>
      api.getPaged<Customer>(`/customers${qs({ page, pageSize: 10, q, status, type })}`),
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => api.delete(`/customers/${id}`),
    onSuccess: () => {
      toast.success("Cliente desactivado");
      setDeactivating(null);
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
    onError: () => toast.error("No se pudo desactivar el cliente"),
  });

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
    searchParams.delete("new");
    setSearchParams(searchParams, { replace: true });
  };

  const openEdit = (customer: Customer) => {
    setEditing(customer);
    setFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        description="Administra empresas y personas, sus datos de contacto y su historial comercial."
        actions={
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nuevo cliente
          </Button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Buscar por nombre, NIT o correo..."
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            <NativeSelect
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setPage(1);
              }}
              className="w-full sm:w-40"
            >
              <option value="">Todos los tipos</option>
              <option value="company">Empresas</option>
              <option value="person">Personas</option>
            </NativeSelect>
            <NativeSelect
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="w-full sm:w-40"
            >
              <option value="">Todos los estados</option>
              <option value="active">Activos</option>
              <option value="inactive">Inactivos</option>
            </NativeSelect>
          </div>
        </div>
      </Card>

      {isLoading ? (
        <PageLoader rows={4} />
      ) : isError || !data ? (
        <ErrorState onRetry={() => refetch()} />
      ) : data.data.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="No encontramos clientes"
            description="Ajusta los filtros o registra el primer cliente de tu cartera."
            action={
              <Button onClick={openNew}>
                <Plus className="size-4" /> Nuevo cliente
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead className="hidden md:table-cell">Contacto</TableHead>
                <TableHead className="hidden lg:table-cell">Ciudad</TableHead>
                <TableHead className="hidden sm:table-cell">Origen</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="hidden xl:table-cell">Alta</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((customer) => (
                <TableRow key={customer.id}>
                  <TableCell>
                    <Link to={`/crm/clientes/${customer.id}`} className="flex items-center gap-3">
                      <div className="flex size-9 items-center justify-center rounded-xl bg-cream-100 text-ink-600">
                        {customer.type === "company" ? (
                          <Building2 className="size-4" />
                        ) : (
                          <UserRound className="size-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink-900">{customer.name}</p>
                        <p className="text-xs text-ink-400">
                          {customer.taxId ?? "Sin documento"} · {CUSTOMER_TYPE_LABELS[customer.type]}
                        </p>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <p className="text-sm text-ink-700">{customer.email ?? "—"}</p>
                    <p className="text-xs text-ink-400">{customer.phone ?? "Sin teléfono"}</p>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{customer.city ?? "—"}</TableCell>
                  <TableCell className="hidden sm:table-cell">{customer.source ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={customer.status === "active" ? "success" : "secondary"}>
                      {customer.status === "active" ? "Activo" : "Inactivo"}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-xs text-ink-400">
                    {formatDate(customer.createdAt)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => navigate(`/crm/clientes/${customer.id}`)}>
                          Ver ficha
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => openEdit(customer)}>
                          <Pencil className="size-4" /> Editar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-danger focus:bg-danger-soft"
                          disabled={customer.status === "inactive"}
                          onClick={() => setDeactivating(customer)}
                        >
                          Desactivar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-black/5 px-4 py-3 sm:flex-row">
            <p className="text-xs text-ink-600">
              {data.meta.total} clientes · página {data.meta.page} de {data.meta.totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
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

      <CustomerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        customer={editing}
        onSaved={() => {
          setFormOpen(false);
          queryClient.invalidateQueries({ queryKey: ["customers"] });
        }}
      />

      <ConfirmDialog
        open={Boolean(deactivating)}
        onOpenChange={(open) => !open && setDeactivating(null)}
        title="Desactivar cliente"
        description={`El cliente "${deactivating?.name}" quedará inactivo y no aparecerá en los filtros por defecto. Su historial se conserva.`}
        confirmLabel="Desactivar"
        destructive
        loading={deactivate.isPending}
        onConfirm={() => deactivating && deactivate.mutate(deactivating.id)}
      />
    </div>
  );
}

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Customer | null;
  onSaved: () => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomerInput>({
    resolver: zodResolver(customerInputSchema) as unknown as Resolver<CustomerInput>,
    defaultValues: emptyValues,
  });

  useEffect(() => {
    if (!open) return;
    if (customer) {
      reset({
        type: customer.type,
        name: customer.name,
        taxId: customer.taxId ?? "",
        email: customer.email ?? "",
        phone: customer.phone ?? "",
        address: customer.address ?? "",
        city: customer.city ?? "",
        source: customer.source ?? "",
        status: customer.status,
      });
    } else {
      reset(emptyValues);
    }
  }, [open, customer, reset]);

  const mutation = useMutation({
    mutationFn: (values: CustomerInput) =>
      customer ? api.patch(`/customers/${customer.id}`, values) : api.post("/customers", values),
    onSuccess: () => {
      toast.success(customer ? "Cliente actualizado" : "Cliente creado");
      onSaved();
    },
    onError: (error: { message?: string }) => toast.error(error.message ?? "No se pudo guardar"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{customer ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
          <DialogDescription>
            Completa los datos comerciales. El NIT/documento debe ser único.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="type">Tipo de cliente</Label>
              <NativeSelect id="type" {...register("type")}>
                <option value="company">Empresa</option>
                <option value="person">Persona</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="status">Estado</Label>
              <NativeSelect id="status" {...register("status")}>
                <option value="active">Activo</option>
                <option value="inactive">Inactivo</option>
              </NativeSelect>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="name">Nombre o razón social</Label>
            <Input id="name" placeholder="Ej. Andes Constructora SRL" {...register("name")} />
            {errors.name ? <p className="text-xs text-danger">{errors.name.message}</p> : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="taxId">NIT / Documento</Label>
              <Input id="taxId" placeholder="1023456789" {...register("taxId")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="city">Ciudad</Label>
              <Input id="city" placeholder="Santa Cruz" {...register("city")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">Correo</Label>
              <Input id="email" type="email" placeholder="compras@empresa.com" {...register("email")} />
              {errors.email ? <p className="text-xs text-danger">{errors.email.message}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Teléfono</Label>
              <Input id="phone" placeholder="+591 700 00000" {...register("phone")} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="address">Dirección</Label>
              <Input id="address" placeholder="Av. Principal 1200" {...register("address")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="source">Origen del contacto</Label>
              <Input id="source" placeholder="Referido, sitio web..." {...register("source")} />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Guardando..." : customer ? "Guardar cambios" : "Crear cliente"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
