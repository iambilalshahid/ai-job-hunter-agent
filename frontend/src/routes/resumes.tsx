import {createFileRoute} from "@tanstack/react-router";
import {ErrorComponent} from "@/components/layout/error-component";
import {PendingComponent} from "@/components/layout/pending-component";
import {resumesOptions} from "@/lib/query-options";
import {ResumesPage} from "@/pages/resumes-page";

export const Route = createFileRoute("/resumes")({
  loader: ({context}) => context.queryClient.ensureQueryData(resumesOptions),
  component: ResumesPage,
  pendingComponent: PendingComponent,
  errorComponent: ErrorComponent,
});
