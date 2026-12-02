import {createFileRoute, notFound} from "@tanstack/react-router";
import {ErrorComponent} from "@/components/layout/error-component";
import {PendingComponent} from "@/components/layout/pending-component";
import {jobOptions} from "@/lib/query-options";
import {JobDetailPage} from "@/pages/job-detail-page";

export const Route = createFileRoute("/jobs/$jobId")({
  loader: ({context, params}) => {
    const id = Number.parseInt(params.jobId, 10);
    if (!Number.isFinite(id) || id <= 0) throw notFound();
    return context.queryClient.ensureQueryData(jobOptions(id));
  },
  component: JobDetailRoute,
  pendingComponent: PendingComponent,
  errorComponent: ErrorComponent,
});

function JobDetailRoute() {
  const {jobId} = Route.useParams();
  const id = Number.parseInt(jobId, 10);
  if (!Number.isFinite(id) || id <= 0) throw notFound();
  return <JobDetailPage jobId={id} />;
}
