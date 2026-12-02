import {createFileRoute, stripSearchParams} from "@tanstack/react-router";
import {z} from "zod";
import {ErrorComponent} from "@/components/layout/error-component";
import {PendingComponent} from "@/components/layout/pending-component";
import {jobsOptions} from "@/lib/query-options";
import {JobsPage} from "@/pages/jobs-page";

const jobsSearchSchema = z.object({
  status: z.enum(["ALL", "NEW", "PENDING", "APPLIED", "SKIPPED", "FAILED"]).catch("ALL").default("ALL"),
  job: z.number().int().positive().optional().catch(undefined),
  /** Legacy `?apply=` deep links still open the same drawer. */
  apply: z.number().int().positive().optional().catch(undefined),
});

const defaultJobsSearch = {status: "ALL" as const, job: undefined, apply: undefined};

export const Route = createFileRoute("/")({
  validateSearch: jobsSearchSchema,
  search: {middlewares: [stripSearchParams(defaultJobsSearch)]},
  loaderDeps: ({search}) => ({status: search.status}),
  loader: ({context, deps}) => context.queryClient.ensureQueryData(jobsOptions(deps.status)),
  component: JobsPage,
  pendingComponent: PendingComponent,
  errorComponent: ErrorComponent,
});
