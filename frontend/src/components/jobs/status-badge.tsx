import { Badge } from "@/components/ui/badge";

export const STATUS_BADGE: Record<string, string> = {
  NEW: "bg-info/10 border-info/20 text-info",
  PENDING: "bg-warning/10 border-warning/20 text-warning",
  APPLIED: "bg-success/10 border-success/20 text-success",
  SENT: "bg-success/10 border-success/20 text-success",
  SKIPPED: "bg-muted/60 border-border text-muted-foreground",
  FAILED: "bg-destructive/10 border-destructive/20 text-destructive",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={`inline-block h-auto rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[status] ?? "bg-muted text-foreground"}`}
    >
      {status}
    </Badge>
  );
}
