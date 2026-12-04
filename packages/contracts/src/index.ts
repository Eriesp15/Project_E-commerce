import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Shared primitives                                                   */
/* ------------------------------------------------------------------ */

export const idSchema = z.string().uuid();
export const idParamSchema = z.object({ id: idSchema });

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().optional(),
});

export type Pagination = z.infer<typeof paginationSchema>;

export type Paginated<T> = {
  data: T[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

export type ApiError = {
  error: { code: string; message: string; details?: { field: string; message: string }[] };
};

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

export const CUSTOMER_TYPES = ["company", "person"] as const;
export const CUSTOMER_STATUSES = ["active", "inactive"] as const;
export const OPPORTUNITY_STAGES = [
  "new",
  "contacted",
  "qualified",
  "proposal",
  "negotiation",
  "won",
  "lost",
] as const;
export const ACTIVITY_TYPES = ["call", "email", "meeting", "task", "note"] as const;
export const QUOTE_STATUSES = ["draft", "sent", "accepted", "rejected"] as const;
export const PRODUCT_STATUSES = ["active", "inactive"] as const;

export const customerTypeSchema = z.enum(CUSTOMER_TYPES);
export const customerStatusSchema = z.enum(CUSTOMER_STATUSES);
export const opportunityStageSchema = z.enum(OPPORTUNITY_STAGES);
export const activityTypeSchema = z.enum(ACTIVITY_TYPES);
export const quoteStatusSchema = z.enum(QUOTE_STATUSES);
export const productStatusSchema = z.enum(PRODUCT_STATUSES);

export type CustomerType = z.infer<typeof customerTypeSchema>;
export type OpportunityStage = z.infer<typeof opportunityStageSchema>;
export type QuoteStatus = z.infer<typeof quoteStatusSchema>;
export type ActivityType = z.infer<typeof activityTypeSchema>;

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export const loginSchema = z.object({
  email: z.string().trim().email("Ingresa un correo válido"),
  password: z.string().min(1, "Ingresa tu contraseña"),
});

export type LoginInput = z.infer<typeof loginSchema>;

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "sales";
};

/* ------------------------------------------------------------------ */
/* Customers                                                           */
/* ------------------------------------------------------------------ */

export const customerInputSchema = z.object({
  type: customerTypeSchema.default("company"),
  name: z.string().trim().min(2, "El nombre es obligatorio").max(160),
  taxId: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email("Correo inválido").optional().nullable().or(z.literal("")),
  phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(240).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  source: z.string().trim().max(80).optional().nullable(),
  status: customerStatusSchema.default("active"),
  ownerId: idSchema.optional().nullable(),
});

export const customerQuerySchema = paginationSchema.extend({
  status: customerStatusSchema.optional(),
  type: customerTypeSchema.optional(),
});

export type CustomerInput = z.infer<typeof customerInputSchema>;

export const contactInputSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio").max(120),
  position: z.string().trim().max(80).optional().nullable(),
  email: z.string().trim().email("Correo inválido").optional().nullable().or(z.literal("")),
  phone: z.string().trim().max(40).optional().nullable(),
  isPrimary: z.boolean().default(false),
});

export type ContactInput = z.infer<typeof contactInputSchema>;

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio").max(80),
  description: z.string().trim().max(240).optional().nullable(),
  status: productStatusSchema.default("active"),
});

export const productInputSchema = z.object({
  sku: z.string().trim().min(2, "El SKU es obligatorio").max(40),
  name: z.string().trim().min(2, "El nombre es obligatorio").max(160),
  categoryId: idSchema.optional().nullable(),
  brand: z.string().trim().max(80).optional().nullable(),
  description: z.string().trim().max(600).optional().nullable(),
  price: z.coerce.number().min(0, "El precio no puede ser negativo"),
  cost: z.coerce.number().min(0, "El costo no puede ser negativo").default(0),
  stock: z.coerce.number().int().min(0).default(0),
  minStock: z.coerce.number().int().min(0).default(0),
  unit: z.string().trim().max(20).default("unidad"),
  imageUrl: z.string().trim().max(500).optional().nullable(),
  status: productStatusSchema.default("active"),
});

export const productQuerySchema = paginationSchema.extend({
  categoryId: idSchema.optional(),
  status: productStatusSchema.optional(),
  stock: z.enum(["low", "out", "ok"]).optional(),
});

export type ProductInput = z.infer<typeof productInputSchema>;

/* ------------------------------------------------------------------ */
/* Opportunities                                                       */
/* ------------------------------------------------------------------ */

export const opportunityInputSchema = z.object({
  customerId: idSchema,
  title: z.string().trim().min(3, "El título es obligatorio").max(160),
  amount: z.coerce.number().min(0, "El monto no puede ser negativo"),
  stage: opportunityStageSchema.default("new"),
  probability: z.coerce.number().int().min(0).max(100).default(10),
  expectedCloseDate: z.string().optional().nullable(),
  source: z.string().trim().max(80).optional().nullable(),
  ownerId: idSchema.optional().nullable(),
});

export const opportunityQuerySchema = paginationSchema.extend({
  stage: opportunityStageSchema.optional(),
  customerId: idSchema.optional(),
});

export type OpportunityInput = z.infer<typeof opportunityInputSchema>;

/* ------------------------------------------------------------------ */
/* Activities                                                          */
/* ------------------------------------------------------------------ */

export const activityInputSchema = z.object({
  customerId: idSchema.optional().nullable(),
  opportunityId: idSchema.optional().nullable(),
  type: activityTypeSchema.default("task"),
  subject: z.string().trim().min(2, "El asunto es obligatorio").max(160),
  notes: z.string().trim().max(1000).optional().nullable(),
  dueAt: z.string().optional().nullable(),
});

export const activityQuerySchema = paginationSchema.extend({
  status: z.enum(["pending", "completed", "overdue"]).optional(),
  customerId: idSchema.optional(),
});

export type ActivityInput = z.infer<typeof activityInputSchema>;

/* ------------------------------------------------------------------ */
/* Quotes                                                              */
/* ------------------------------------------------------------------ */

export const quoteItemInputSchema = z.object({
  productId: idSchema.optional().nullable(),
  description: z.string().trim().min(2, "La descripción es obligatoria").max(240),
  quantity: z.coerce.number().positive("La cantidad debe ser mayor a 0"),
  unitPrice: z.coerce.number().min(0, "El precio no puede ser negativo"),
  discountPercent: z.coerce.number().min(0).max(100).default(0),
});

export const quoteInputSchema = z.object({
  customerId: idSchema,
  opportunityId: idSchema.optional().nullable(),
  issueDate: z.string().optional(),
  validUntil: z.string().optional().nullable(),
  taxRate: z.coerce.number().min(0).max(100).default(13),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z.array(quoteItemInputSchema).min(1, "Agrega al menos un ítem"),
});

export const quoteQuerySchema = paginationSchema.extend({
  status: z.enum([...QUOTE_STATUSES, "expired"]).optional(),
  customerId: idSchema.optional(),
  from: z.string().optional(),
  to: z.string().optional(),
});

export type QuoteInput = z.infer<typeof quoteInputSchema>;
export type QuoteItemInput = z.infer<typeof quoteItemInputSchema>;

/* ------------------------------------------------------------------ */
/* Analytics                                                           */
/* ------------------------------------------------------------------ */

export const periodQuerySchema = z.object({
  period: z.enum(["month", "quarter", "year", "custom"]).default("year"),
  from: z.string().optional(),
  to: z.string().optional(),
});

export type PeriodQuery = z.infer<typeof periodQuerySchema>;
