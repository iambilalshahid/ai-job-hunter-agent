import { useStore } from "@tanstack/react-store";
import { Briefcase } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/reui/alert";
import { useJobsView } from "@/hooks/use-jobs";
import { uiStore } from "@/store/ui-store";
import { JobsCards } from "./jobs-cards";
import { JobsSkeletons } from "./jobs-skeletons";
import { JobsTable } from "./jobs-table";

export function JobsBoard() {
  const { isLoading, jobs } = useJobsView();
  const viewMode = useStore(uiStore, (s) => s.viewMode);

  if (isLoading) return <JobsSkeletons />;

  if (jobs.length === 0) {
    return (
      <Alert className="flex-col items-center border-border bg-card/30 p-12 text-center">
        <Briefcase className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
        <AlertTitle className="text-sm font-semibold text-foreground">
          No job postings found
        </AlertTitle>
        <AlertDescription className="text-xs text-muted-foreground max-w-sm mx-auto">
          Make sure your WhatsApp channels are connected and saved. New messages will be ingested and scored automatically.
        </AlertDescription>
      </Alert>
    );
  }

  return viewMode === "grid" ? <JobsCards /> : <JobsTable />;
}
