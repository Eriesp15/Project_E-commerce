import { Badge } from "@/components/ui/badge";
import {
  ACTIVITY_LABELS,
  QUOTE_STATUS_COLORS,
  QUOTE_STATUS_LABELS,
  STAGE_COLORS,
  STAGE_LABELS,
} from "@/lib/format";
import { cn } from "@/lib/utils";

export function StageBadge({ stage }: { stage: string }) {
  return (
    <Badge className={cn("border-0", STAGE_COLORS[stage] ?? "bg-cream-100 text-ink-600")}>
      {STAGE_LABELS[stage] ?? stage}
    </Badge>
  );
}

export function QuoteStatusBadge({ status }: { status: string }) {
  return (
    <Badge className={cn("border-0", QUOTE_STATUS_COLORS[status] ?? "bg-cream-100 text-ink-600")}>
      {QUOTE_STATUS_LABELS[status] ?? status}
    </Badge>
  );
}

export function ActivityTypeBadge({ type }: { type: string }) {
  return <Badge variant="secondary">{ACTIVITY_LABELS[type] ?? type}</Badge>;
}

export function StockBadge({ stock, minStock }: { stock: number; minStock: number }) {
  if (stock === 0) return <Badge variant="danger">Sin stock</Badge>;
  if (stock <= minStock) return <Badge variant="warning">Stock bajo</Badge>;
  return <Badge variant="success">Disponible</Badge>;
}
