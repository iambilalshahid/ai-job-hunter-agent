import {createFileRoute} from "@tanstack/react-router";
import {ErrorComponent} from "@/components/layout/error-component";
import {PendingComponent} from "@/components/layout/pending-component";
import {applicationsOptions} from "@/lib/query-options";
import {ApplicationsPage} from "@/pages/applications-page";

export const Route = createFileRoute("/applications")({
  loader: ({context}) => context.queryClient.ensureQueryData(applicationsOptions),
  component: ApplicationsPage,
  pendingComponent: PendingComponent,
  errorComponent: ErrorComponent,
});
