import crypto from "node:crypto";
import { hash } from "bcryptjs";
import { sql } from "drizzle-orm";
import { db, pool } from "./index.js";
import {
  activities,
  contacts,
  customers,
  opportunities,
  productCategories,
  products,
  quoteItems,
  quotes,
  users,
} from "./schema.js";
import { computeTotals, lineTotal } from "../lib/money.js";

/* Deterministic pseudo-random --------------------------------------- */
function createRandom(seed: number) {
  let value = seed;
  return () => {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = createRandom(2026);
const pick = <T,>(items: T[]): T => items[Math.floor(random() * items.length)] as T;
const between = (min: number, max: number) => Math.round(min + random() * (max - min));

const now = new Date();
const isoDate = (date: Date) => date.toISOString().slice(0, 10);
const monthDate = (offset: number, day = 12) =>
  new Date(now.getFullYear(), now.getMonth() - offset, Math.min(day, 28));
const daysFromNow = (days: number, hour = 10) => {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date;
};

/* Users ------------------------------------------------------------- */
const usersSeed = [
  {
    id: crypto.randomUUID(),
    name: "Alejandra Ríos",
    email: "admin@businesshub.demo",
    passwordHash: "",
    role: "admin",
  },
  {
    id: crypto.randomUUID(),
    name: "Marco Salazar",
    email: "ventas@businesshub.demo",
    passwordHash: "",
    role: "sales",
  },
];
const admin = usersSeed[0]!;

/* Categories -------------------------------------------------------- */
const categorySeed = [
  ["Papelería", "Cuadernos, hojas, agendas y artículos de escritura."],
  ["Escritorio", "Organizadores, grapadoras, perforadoras y accesorios."],
  ["Tecnología", "Periféricos, almacenamiento y accesorios tecnológicos."],
  ["Mobiliario", "Sillas, escritorios y archivadores para oficina."],
  ["Impresión", "Tóner, tinta, papel fotográfico y suministros."],
  ["Arte y diseño", "Marcadores, pinturas, bocetos y materiales creativos."],
  ["Empaque", "Cajas, bolsas, cintas y materiales de embalaje."],
  ["Limpieza", "Artículos de aseo y cuidado para oficinas."],
] as const;

const categories = categorySeed.map(([name, description]) => ({
  id: crypto.randomUUID(),
  name,
  slug: name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, ""),
  description,
  status: "active" as const,
}));

const categoryId = (name: string) => categories.find((category) => category.name === name)!.id;

/* Products ---------------------------------------------------------- */
type ProductSeed = [string, string, string, number, number, number, number, string];
const productSeed: ProductSeed[] = [
  ["Cuaderno profesional 100 hojas", "Papelería", "Norma", 18.5, 11, 64, 15, "unidad"],
  ["Cuaderno espiral A4 200 hojas", "Papelería", "Norma", 32, 19.5, 42, 12, "unidad"],
  ["Agenda ejecutiva 2026", "Papelería", "Artesco", 58, 34, 18, 8, "unidad"],
  ["Resma papel bond A4 75 g", "Papelería", "Report", 39.9, 28, 90, 25, "resma"],
  ["Set de bolígrafos tinta azul x12", "Papelería", "Bic", 24, 14, 120, 30, "set"],
  ["Lápiz grafito HB x12", "Papelería", "Faber-Castell", 15.5, 8, 8, 20, "set"],
  ["Marcadores permanentes x4", "Papelería", "Sharpie", 28, 16, 36, 10, "set"],
  ["Corrector líquido 18 ml", "Papelería", "Pelikan", 9.5, 4.5, 55, 15, "unidad"],
  ["Grapadora metálica grande", "Escritorio", "Maped", 46, 27, 22, 6, "unidad"],
  ["Perforadora 2 huecos", "Escritorio", "Artesco", 52, 31, 14, 5, "unidad"],
  ["Organizador de documentos 6 divisiones", "Escritorio", "Fellowes", 68, 41, 9, 4, "unidad"],
  ["Bandeja apilable para escritorio", "Escritorio", "3M", 39, 22, 26, 8, "unidad"],
  ["Clips mariposa x50", "Escritorio", "Norma", 12, 6, 150, 40, "caja"],
  ["Cinta adhesiva transparente x6", "Escritorio", "Scotch", 21, 12, 48, 12, "paquete"],
  ["Tijera escolar 21 cm", "Escritorio", "Maped", 17.5, 9, 33, 10, "unidad"],
  ["Mouse inalámbrico ergonómico", "Tecnología", "Logitech", 145, 96, 24, 6, "unidad"],
  ["Teclado inalámbrico español", "Tecnología", "Logitech", 210, 148, 12, 4, "unidad"],
  ["Memoria USB 64 GB", "Tecnología", "Kingston", 62, 38, 40, 10, "unidad"],
  ["Disco externo SSD 1 TB", "Tecnología", "Samsung", 780, 610, 6, 3, "unidad"],
  ["Hub USB-C 7 puertos", "Tecnología", "Anker", 235, 160, 15, 5, "unidad"],
  ["Cargador universal 65 W", "Tecnología", "Anker", 260, 185, 4, 6, "unidad"],
  ["Silla ergonómica malla", "Mobiliario", "Ergostar", 890, 640, 8, 3, "unidad"],
  ["Escritorio modular 120 cm", "Mobiliario", "OfficeLine", 1250, 920, 5, 2, "unidad"],
  ["Archivador metálico 4 cajones", "Mobiliario", "Fellowes", 980, 720, 3, 2, "unidad"],
  ["Reposapiés ajustable", "Mobiliario", "Ergostar", 190, 120, 11, 4, "unidad"],
  ["Lámpara LED de escritorio", "Mobiliario", "Philips", 175, 108, 17, 5, "unidad"],
  ["Tóner láser negro", "Impresión", "HP", 420, 305, 10, 4, "unidad"],
  ["Cartucho de tinta color", "Impresión", "Epson", 185, 128, 7, 5, "unidad"],
  ["Papel fotográfico A4 x50", "Impresión", "Epson", 68, 42, 21, 8, "paquete"],
  ["Tóner compatible 85A", "Impresión", "OfficePro", 310, 210, 0, 3, "unidad"],
  ["Set marcadores acrílicos x24", "Arte y diseño", "Arteza", 148, 92, 16, 5, "set"],
  ["Bloc de bocetos A3", "Arte y diseño", "Canson", 56, 33, 24, 8, "unidad"],
  ["Acuarelas profesionales x12", "Arte y diseño", "Winsor", 195, 128, 9, 4, "set"],
  ["Regla metálica 50 cm", "Arte y diseño", "Maped", 22, 12, 38, 10, "unidad"],
  ["Caja corrugada mediana x10", "Empaque", "BoxPack", 42, 25, 70, 20, "paquete"],
  ["Cinta de embalaje x6", "Empaque", "Scotch", 34, 19, 52, 15, "paquete"],
  ["Bolsa kraft con asa x25", "Empaque", "EcoBag", 38, 22, 6, 12, "paquete"],
  ["Film alveolar 500 mm", "Empaque", "BoxPack", 64, 39, 18, 6, "rollo"],
  ["Limpiador multiusos 5 L", "Limpieza", "Ayudín", 45, 28, 32, 10, "bidón"],
  ["Papel toalla institucional x12", "Limpieza", "Scott", 58, 36, 44, 15, "paquete"],
  ["Gel antibacterial 1 L", "Limpieza", "AlcoholPro", 39, 23, 0, 10, "unidad"],
];

const productRows = productSeed.map(([name, category, brand, price, cost, stock, minStock, unit], index) => ({
  id: crypto.randomUUID(),
  sku: `BH-${String(index + 1).padStart(3, "0")}`,
  name,
  categoryId: categoryId(category),
  brand,
  description: `${name} de la línea ${brand}. Producto de demostración para el catálogo comercial.`,
  price: price.toFixed(2),
  cost: cost.toFixed(2),
  stock,
  minStock,
  unit,
  status: "active" as const,
  attributes: { demo: true },
}));

/* Customers --------------------------------------------------------- */
const customerSeed: [string, "company" | "person", string, string, string, string][] = [
  ["Andes Constructora SRL", "company", "1023456789", "compras@andesconstructora.demo", "Santa Cruz", "Referido"],
  ["Colegio San Rafael", "company", "1034567890", "administracion@sanrafael.demo", "Santa Cruz", "Feria educativa"],
  ["Universidad del Valle", "company", "1045678901", "logistica@universidaddelvalle.demo", "La Paz", "Sitio web"],
  ["Consultora Meridiano", "company", "1056789012", "compras@meridiano.demo", "Santa Cruz", "LinkedIn"],
  ["Estudio Diseño Norte", "company", "1067890123", "hola@disenonorte.demo", "Cochabamba", "Referido"],
  ["Distribuidora El Sol", "company", "1078901234", "ventas@elsol.demo", "Santa Cruz", "Llamada en frío"],
  ["Clínica Santa Clara", "company", "1089012345", "abastecimiento@santaclara.demo", "Santa Cruz", "Sitio web"],
  ["Hotel Los Cedros", "company", "1090123456", "operaciones@loscedros.demo", "Sucre", "Feria"],
  ["Estudio Jurídico Paredes", "company", "1101234567", "contacto@paredes.demo", "La Paz", "Referido"],
  ["Agencia Creativa Pixel", "company", "1112345678", "cuentas@pixel.demo", "Santa Cruz", "Instagram"],
  ["Fundación Semilla", "company", "1123456789", "proyectos@semilla.demo", "Cochabamba", "Alianza"],
  ["Constructora Horizonte", "company", "1134567890", "compras@horizonte.demo", "Santa Cruz", "Llamada en frío"],
  ["María Fernanda Quiroga", "person", "4567890", "mf.quiroga@correo.demo", "Santa Cruz", "Referido"],
  ["Jorge Alberto Vaca", "person", "5678901", "jvaca@correo.demo", "La Paz", "Sitio web"],
  ["Lucía Moreno", "person", "6789012", "lucia.moreno@correo.demo", "Cochabamba", "Instagram"],
  ["Diego Aramayo", "person", "7890123", "diego.aramayo@correo.demo", "Tarija", "Feria"],
  ["Valeria Suárez", "person", "8901234", "valeria.suarez@correo.demo", "Santa Cruz", "Referido"],
  ["Rodrigo Peña", "person", "9012345", "rodrigo.pena@correo.demo", "Sucre", "Llamada en frío"],
  ["Camila Ortiz", "person", "1234567", "camila.ortiz@correo.demo", "La Paz", "Sitio web"],
  ["Sebastián Rojas", "person", "2345678", "sebastian.rojas@correo.demo", "Santa Cruz", "Alianza"],
];

const customerRows = customerSeed.map(([name, type, taxId, email, city, source], index) => ({
  id: crypto.randomUUID(),
  type,
  name,
  taxId,
  email,
  phone: `+591 7${between(1000000, 9999999)}`,
  address: `Av. ${pick(["Principal", "Central", "Los Álamos", "El Bosque", "Cañada"])} ${between(100, 2500)}`,
  city,
  status: index === 18 ? ("inactive" as const) : ("active" as const),
  source,
  ownerId: index % 3 === 0 ? usersSeed[1]!.id : admin.id,
}));

const contactRows = customerRows.flatMap((customer, index) => {
  const firstNames = ["Ana", "Luis", "Carla", "Pedro", "Sofía", "Miguel"];
  const lastNames = ["Gutiérrez", "Mamani", "Vargas", "Flores", "Céspedes", "Zeballos"];
  const base = {
    customerId: customer.id,
    position: pick(["Gerente de compras", "Administrador", "Encargado de logística", "Director"]),
    email: customer.email,
    phone: customer.phone,
  };
  const primary = {
    id: crypto.randomUUID(),
    ...base,
    name: `${pick(firstNames)} ${pick(lastNames)}`,
    isPrimary: true,
  };
  if (index % 4 === 0) {
    return [
      primary,
      {
        id: crypto.randomUUID(),
        ...base,
        name: `${pick(firstNames)} ${pick(lastNames)}`,
        position: "Asistente administrativo",
        isPrimary: false,
      },
    ];
  }
  return [primary];
});

/* Opportunities ----------------------------------------------------- */
const stagePlan = [
  "new",
  "contacted",
  "qualified",
  "proposal",
  "negotiation",
  "won",
  "lost",
] as const;
const probabilityByStage: Record<string, number> = {
  new: 10,
  contacted: 25,
  qualified: 45,
  proposal: 65,
  negotiation: 80,
  won: 100,
  lost: 0,
};

const opportunityRows = Array.from({ length: 25 }, (_, index) => {
  const customer = customerRows[index % customerRows.length]!;
  const stage = stagePlan[index % stagePlan.length]!;
  const amount = between(4500, 85000);
  return {
    id: crypto.randomUUID(),
    customerId: customer.id,
    title: `${pick(["Compra anual", "Reposición de", "Proyecto de", "Suministro de"])} ${pick(["papelería", "equipos de oficina", "mobiliario", "material de impresión", "insumos escolares"])}`,
    amount: amount.toFixed(2),
    stage,
    probability: probabilityByStage[stage] ?? 10,
    expectedCloseDate: isoDate(daysFromNow(between(-30, 90))),
    source: pick(["Referido", "Sitio web", "Llamada en frío", "Feria", "LinkedIn"]),
    ownerId: index % 2 === 0 ? admin.id : usersSeed[1]!.id,
  };
});

/* Quotes ------------------------------------------------------------ */
const quoteStatuses = [
  "accepted",
  "accepted",
  "accepted",
  "accepted",
  "accepted",
  "accepted",
  "accepted",
  "accepted",
  "sent",
  "sent",
  "sent",
  "sent",
  "draft",
  "draft",
  "draft",
  "rejected",
  "rejected",
  "rejected",
] as const;

const quoteRows: (typeof quotes.$inferInsert)[] = [];
const quoteItemRows: (typeof quoteItems.$inferInsert)[] = [];

quoteStatuses.forEach((status, index) => {
  const customer = customerRows[index % customerRows.length]!;
  const issue = monthDate(index, 8 + (index % 12));
  const validUntil = new Date(issue);
  validUntil.setDate(validUntil.getDate() + 15);

  const items = Array.from({ length: between(2, 4) }, () => {
    const product = pick(productRows);
    const quantity = between(1, 12);
    const unitPrice = Number(product.price);
    const discountPercent = pick([0, 0, 5, 10]);
    const item = { quantity, unitPrice, discountPercent };
    return { product, item };
  });

  const totals = computeTotals(
    items.map((entry) => entry.item),
    13,
  );
  const quoteId = crypto.randomUUID();
  quoteRows.push({
    id: quoteId,
    number: `COT-${issue.getFullYear()}-${String(index + 1).padStart(4, "0")}`,
    customerId: customer.id,
    issueDate: isoDate(issue),
    validUntil: isoDate(validUntil),
    status,
    subtotal: totals.subtotal,
    taxRate: "13.00",
    taxAmount: totals.taxAmount,
    total: totals.total,
    notes: index % 3 === 0 ? "Incluye entrega sin costo dentro de la ciudad." : null,
    createdBy: index % 2 === 0 ? admin.id : usersSeed[1]!.id,
  });

  items.forEach((entry, position) => {
    quoteItemRows.push({
      id: crypto.randomUUID(),
      quoteId,
      productId: entry.product.id,
      description: entry.product.name,
      quantity: entry.item.quantity.toFixed(2),
      unitPrice: entry.item.unitPrice.toFixed(2),
      discountPercent: entry.item.discountPercent.toFixed(2),
      lineTotal: lineTotal(entry.item),
      position,
    });
  });
});

/* Activities -------------------------------------------------------- */
const activityTypes = ["call", "email", "meeting", "task", "note"] as const;
const activitySubjects = [
  "Llamar para confirmar interés",
  "Enviar cotización actualizada",
  "Reunión de seguimiento",
  "Preparar muestra de productos",
  "Registrar acuerdo de compra",
  "Confirmar fecha de entrega",
];
const activityRows = Array.from({ length: 22 }, (_, index) => {
  const customer = customerRows[index % customerRows.length]!;
  const dueDays = [-8, -4, -1, 0, 1, 3, 6, 10][index % 8]!;
  return {
    id: crypto.randomUUID(),
    customerId: customer.id,
    userId: index % 2 === 0 ? admin.id : usersSeed[1]!.id,
    type: activityTypes[index % activityTypes.length]!,
    subject: activitySubjects[index % activitySubjects.length]!,
    notes: "Actividad de demostración vinculada al seguimiento comercial.",
    dueAt: daysFromNow(dueDays, 9 + (index % 8)),
    completedAt: index % 5 === 0 ? daysFromNow(dueDays - 1) : null,
  };
});

/* Run --------------------------------------------------------------- */
export async function runSeed() {
  const passwordHash = await hash("Demo2026!", 12);
  usersSeed.forEach((user) => {
    user.passwordHash = passwordHash;
  });

  await db.transaction(async (tx) => {
    await tx.execute(
      sql`truncate table ${activities}, ${quoteItems}, ${quotes}, ${opportunities}, ${contacts}, ${customers}, ${products}, ${productCategories}, ${users} restart identity cascade`,
    );
    await tx.execute(sql`alter sequence quote_number_seq restart with 1000`);

    await tx.insert(users).values(usersSeed);
    await tx.insert(productCategories).values(categories);
    await tx.insert(products).values(productRows);
    await tx.insert(customers).values(customerRows);
    await tx.insert(contacts).values(contactRows);
    await tx.insert(opportunities).values(opportunityRows);
    await tx.insert(quotes).values(quoteRows);
    await tx.insert(quoteItems).values(quoteItemRows);
    await tx.insert(activities).values(activityRows);
  });

  console.log(
    `Seed listo: ${usersSeed.length} usuarios, ${categories.length} categorías, ${productRows.length} productos, ${customerRows.length} clientes, ${opportunityRows.length} oportunidades, ${quoteRows.length} cotizaciones.`,
  );
  console.log("Usuario demo: admin@businesshub.demo / Demo2026!");
}

const isDirectRun = process.argv[1]?.replace(/\\/g, "/").endsWith("src/db/seed.ts");

if (isDirectRun) {
  runSeed()
    .then(async () => {
      await pool.end();
    })
    .catch(async (error) => {
      console.error("Error sembrando la base de datos:", error);
      await pool.end();
      process.exit(1);
    });
}
