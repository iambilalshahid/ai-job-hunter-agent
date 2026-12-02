import type { ErrorComponentProps } from "@tanstack/react-router";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ErrorComponent({ error, reset }: ErrorComponentProps) {
  return (
    <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-6 space-y-3">
      <div className="flex items-center gap-2 text-destructive">
        <AlertCircle className="h-4 w-4" />
        <h2 className="text-sm font-semibold">Something went wrong</h2>
      </div>
      <p className="text-xs text-muted-foreground">
        {error instanceof Error ? error.message : String(error)}
      </p>
      <Button
        type="button"
        onClick={reset}
        className="rounded-lg border border-border bg-muted px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
      >
        Try again
      </Button>
    </div>
  );
}
