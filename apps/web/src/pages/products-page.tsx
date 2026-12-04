import { useEffect, useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ImagePlus,
  MoreHorizontal,
  Package,
  Pencil,
  Plus,
  Search,
  Tags,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  productInputSchema,
  type ProductInput,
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
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ErrorState, PageLoader } from "@/components/shared/states";
import { StockBadge } from "@/components/shared/badges";
import { api, ApiError, downloadFile, qs } from "@/lib/api";
import { currency, currencyDetailed } from "@/lib/format";

type Product = {
  id: string;
  sku: string;
  name: string;
  categoryId: string | null;
  brand: string | null;
  description: string | null;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  unit: string;
  imageUrl: string | null;
  status: "active" | "inactive";
  lowStock: boolean;
};

type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  productCount: number;
};

export function ProductsPage() {
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [stock, setStock] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deactivating, setDeactivating] = useState<Product | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["products", page, q, categoryId, stock],
    queryFn: () =>
      api.getPaged<Product>(`/products${qs({ page, pageSize: 10, q, categoryId, stock })}`),
  });

  const { data: categories } = useQuery({
    queryKey: ["product-categories"],
    queryFn: () => api.get<Category[]>("/products/categories"),
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => api.delete(`/products/${id}`),
    onSuccess: () => {
      toast.success("Producto desactivado");
      setDeactivating(null);
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: () => toast.error("No se pudo desactivar el producto"),
  });

  const exportCsv = async () => {
    try {
      await downloadFile(`/products/export/csv${qs({ q, categoryId, stock })}`, "productos.csv");
      toast.success("Exportación generada");
    } catch {
      toast.error("No se pudo exportar el catálogo");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Productos"
        description="Catálogo comercial con precios, stock, alertas e importación de datos."
        actions={
          <>
            <Button variant="outline" onClick={() => setCategoriesOpen(true)}>
              <Tags className="size-4" /> Categorías
            </Button>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="size-4" /> Importar CSV
            </Button>
            <Button variant="outline" onClick={exportCsv}>
              <Download className="size-4" /> Exportar
            </Button>
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" /> Nuevo producto
            </Button>
          </>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
            <Input
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
              placeholder="Buscar por nombre, SKU o marca..."
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            <NativeSelect
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
                setPage(1);
              }}
              className="w-full sm:w-48"
            >
              <option value="">Todas las categorías</option>
              {categories?.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect
              value={stock}
              onChange={(event) => {
                setStock(event.target.value);
                setPage(1);
              }}
              className="w-full sm:w-40"
            >
              <option value="">Todo el stock</option>
              <option value="low">Stock bajo</option>
              <option value="out">Sin stock</option>
              <option value="ok">Disponible</option>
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
            icon={Package}
            title="Sin productos"
            description="Ajusta los filtros o agrega el primer producto al catálogo."
            action={
              <Button
                onClick={() => {
                  setEditing(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="size-4" /> Nuevo producto
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Producto</TableHead>
                <TableHead className="hidden md:table-cell">Categoría</TableHead>
                <TableHead>Precio</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead className="hidden sm:table-cell">Estado</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex size-10 items-center justify-center overflow-hidden rounded-xl bg-cream-100 text-ink-400">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="size-full object-cover" />
                        ) : (
                          <Package className="size-5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink-900">{product.name}</p>
                        <p className="text-xs text-ink-400">
                          {product.sku} · {product.brand ?? "Sin marca"}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {categories?.find((category) => category.id === product.categoryId)?.name ?? "—"}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-ink-900">{currency(product.price)}</p>
                    <p className="text-xs text-ink-400">Costo {currency(product.cost)}</p>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm text-ink-900">
                        {product.stock} {product.unit}
                      </span>
                      <StockBadge stock={product.stock} minStock={product.minStock} />
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Badge variant={product.status === "active" ? "success" : "secondary"}>
                      {product.status === "active" ? "Activo" : "Inactivo"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            setEditing(product);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="size-4" /> Editar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-danger focus:bg-danger-soft"
                          disabled={product.status === "inactive"}
                          onClick={() => setDeactivating(product)}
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
              {data.meta.total} productos · página {data.meta.page} de {data.meta.totalPages}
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

      <ProductFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        product={editing}
        categories={categories ?? []}
        onSaved={() => {
          setFormOpen(false);
          queryClient.invalidateQueries({ queryKey: ["products"] });
          queryClient.invalidateQueries({ queryKey: ["product-categories"] });
        }}
      />

      <CategoriesDialog
        open={categoriesOpen}
        onOpenChange={setCategoriesOpen}
        categories={categories ?? []}
        onChanged={() => {
          queryClient.invalidateQueries({ queryKey: ["product-categories"] });
          queryClient.invalidateQueries({ queryKey: ["products"] });
        }}
      />

      <ImportDialog open={importOpen} onOpenChange={setImportOpen} onImported={() => {
        queryClient.invalidateQueries({ queryKey: ["products"] });
        queryClient.invalidateQueries({ queryKey: ["product-categories"] });
      }} />

      <ConfirmDialog
        open={Boolean(deactivating)}
        onOpenChange={(open) => !open && setDeactivating(null)}
        title="Desactivar producto"
        description={`El producto "${deactivating?.name}" quedará inactivo y no se podrá seleccionar en nuevas cotizaciones. Su historial se conserva.`}
        confirmLabel="Desactivar"
        destructive
        loading={deactivate.isPending}
        onConfirm={() => deactivating && deactivate.mutate(deactivating.id)}
      />
    </div>
  );
}

const emptyProduct: ProductInput = {
  sku: "",
  name: "",
  categoryId: "",
  brand: "",
  description: "",
  price: 0,
  cost: 0,
  stock: 0,
  minStock: 0,
  unit: "unidad",
  imageUrl: "",
  status: "active",
};

function ProductFormDialog({
  open,
  onOpenChange,
  product,
  categories,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  categories: Category[];
  onSaved: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ProductInput>({
    resolver: zodResolver(productInputSchema) as unknown as Resolver<ProductInput>,
    defaultValues: emptyProduct,
  });

  const imageUrl = watch("imageUrl");

  useEffect(() => {
    if (!open) return;
    reset(
      product
        ? {
            sku: product.sku,
            name: product.name,
            categoryId: product.categoryId ?? "",
            brand: product.brand ?? "",
            description: product.description ?? "",
            price: product.price,
            cost: product.cost,
            stock: product.stock,
            minStock: product.minStock,
            unit: product.unit,
            imageUrl: product.imageUrl ?? "",
            status: product.status,
          }
        : emptyProduct,
    );
  }, [open, product, reset]);

  const mutation = useMutation({
    mutationFn: (values: ProductInput) =>
      product ? api.patch(`/products/${product.id}`, values) : api.post("/products", values),
    onSuccess: () => {
      toast.success(product ? "Producto actualizado" : "Producto creado");
      onSaved();
    },
    onError: (error: { message?: string }) => toast.error(error.message ?? "No se pudo guardar"),
  });

  const uploadImage = async (file: File) => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const result = await api.upload<{ url: string }>("/products/upload/image", formData);
      setValue("imageUrl", result.url);
      toast.success("Imagen cargada");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "No se pudo cargar la imagen");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{product ? "Editar producto" : "Nuevo producto"}</DialogTitle>
          <DialogDescription>
            Completa los datos del catálogo. El SKU debe ser único.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4">
          <div className="flex items-center gap-4 rounded-xl bg-cream-50 p-3">
            <div className="flex size-16 items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-black/5">
              {imageUrl ? (
                <img src={imageUrl} alt="Vista previa" className="size-full object-cover" />
              ) : (
                <Package className="size-6 text-ink-400" />
              )}
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-ink-900">Imagen del producto</p>
              <p className="text-xs text-ink-600">JPG, PNG o WebP · máximo 2 MB</p>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) uploadImage(file);
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus className="size-4" /> {uploading ? "Subiendo..." : "Subir imagen"}
              </Button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sku">SKU</Label>
              <Input id="sku" placeholder="BH-001" {...register("sku")} />
              {errors.sku ? <p className="text-xs text-danger">{errors.sku.message}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="product-category">Categoría</Label>
              <NativeSelect id="product-category" {...register("categoryId")}>
                <option value="">Sin categoría</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="product-name">Nombre</Label>
            <Input id="product-name" placeholder="Cuaderno profesional 100 hojas" {...register("name")} />
            {errors.name ? <p className="text-xs text-danger">{errors.name.message}</p> : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="brand">Marca</Label>
              <Input id="brand" placeholder="Marca" {...register("brand")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="unit">Unidad</Label>
              <Input id="unit" placeholder="unidad" {...register("unit")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="price">Precio de venta (BOB)</Label>
              <Input id="price" type="number" min="0" step="0.01" {...register("price")} />
              {errors.price ? <p className="text-xs text-danger">{errors.price.message}</p> : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cost">Costo (BOB)</Label>
              <Input id="cost" type="number" min="0" step="0.01" {...register("cost")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="stock">Stock actual</Label>
              <Input id="stock" type="number" min="0" {...register("stock")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="minStock">Stock mínimo</Label>
              <Input id="minStock" type="number" min="0" {...register("minStock")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Descripción</Label>
            <Textarea id="description" placeholder="Descripción del producto..." {...register("description")} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="product-status">Estado</Label>
            <NativeSelect id="product-status" {...register("status")}>
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
            </NativeSelect>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Guardando..." : product ? "Guardar cambios" : "Crear producto"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CategoriesDialog({
  open,
  onOpenChange,
  categories,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  onChanged: () => void;
}) {
  const [name, setName] = useState("");
  const create = useMutation({
    mutationFn: () => api.post("/products/categories", { name }),
    onSuccess: () => {
      toast.success("Categoría creada");
      setName("");
      onChanged();
    },
    onError: (error: { message?: string }) => toast.error(error.message ?? "No se pudo crear"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Categorías</DialogTitle>
          <DialogDescription>Organiza el catálogo por familias de productos.</DialogDescription>
        </DialogHeader>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim().length >= 2) create.mutate();
          }}
        >
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nueva categoría" />
          <Button type="submit" disabled={create.isPending || name.trim().length < 2}>
            <Plus className="size-4" /> Agregar
          </Button>
        </form>
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {categories.map((category) => (
            <div key={category.id} className="flex items-center justify-between rounded-lg bg-cream-50 px-3 py-2">
              <span className="text-sm text-ink-900">{category.name}</span>
              <Badge variant="secondary">{category.productCount} productos</Badge>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ImportDialog({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<{ field: string; message: string }[]>([]);

  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Selecciona un archivo");
      const formData = new FormData();
      formData.append("file", file);
      return api.upload<{ imported: number }>("/products/import/csv", formData);
    },
    onSuccess: (result) => {
      toast.success(`${result.imported} productos importados`);
      setFile(null);
      setErrors([]);
      onImported();
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      if (error instanceof ApiError) {
        setErrors(error.details ?? []);
        toast.error(error.message);
      } else {
        toast.error("No se pudo importar el archivo");
      }
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Importar productos</DialogTitle>
          <DialogDescription>
            Carga un CSV con las columnas sku, name, category, brand, description, price, cost,
            stock, min_stock, unit, image_url y status. La importación es atómica.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Button variant="outline" asChild>
            <a href="/api/products/template/csv" download>
              <Download className="size-4" /> Descargar plantilla
            </a>
          </Button>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-black/15 bg-cream-50 px-4 py-8 text-center">
            <Upload className="mb-2 size-6 text-ink-400" />
            <span className="text-sm font-medium text-ink-900">
              {file ? file.name : "Selecciona un archivo CSV"}
            </span>
            <span className="mt-1 text-xs text-ink-600">Máximo 5 MB y 1,000 filas</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => {
                setErrors([]);
                setFile(event.target.files?.[0] ?? null);
              }}
            />
          </label>

          {errors.length > 0 ? (
            <div className="max-h-40 overflow-y-auto rounded-lg border border-danger/20 bg-danger-soft p-3 text-xs text-danger">
              {errors.map((error, index) => (
                <p key={index}>
                  <strong>{error.field}:</strong> {error.message}
                </p>
              ))}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!file || upload.isPending} onClick={() => upload.mutate()}>
            {upload.isPending ? "Importando..." : "Importar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
