import { Link } from "@tanstack/react-router";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

export function NotFound() {
  return (
    <div className="rounded-xl border border-border bg-card/30 p-12 text-center space-y-3">
      <FileQuestion className="h-8 w-8 text-muted-foreground mx-auto" />
      <h2 className="text-sm font-semibold text-foreground">Page not found</h2>
      <p className="text-xs text-muted-foreground">That route does not exist in the job agent dashboard.</p>
      <Button asChild className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90">
        <Link to="/" preload="intent">Back to Jobs</Link>
      </Button>
    </div>
  );
}
