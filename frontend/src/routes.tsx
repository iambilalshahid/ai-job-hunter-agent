import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
} from "@tanstack/react-router";
import { useStore } from "@tanstack/react-store";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Mail, RefreshCw, Send, X } from "lucide-react";
import {
  fetchApplications,
  fetchJobs,
  sendApplication,
  type Application,
  type Job,
} from "./lib/api";
import { setSelectedJob, setStatusFilter, uiStore } from "./lib/store";

const rootRoute = createRootRoute({
  component: () => (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <h1 className="text-lg font-semibold tracking-tight">AI Job Agent</h1>
          <nav className="flex gap-4 text-sm">
            <Link
              to="/"
              className="text-zinc-400 hover:text-white [&.active]:text-white [&.active]:font-medium"
            >
              Jobs
            </Link>
            <Link
              to="/applications"
              className="text-zinc-400 hover:text-white [&.active]:text-white [&.active]:font-medium"
            >
              Applications
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-6">
        <Outlet />
      </main>
    </div>
  ),
});

const jobCol = createColumnHelper<Job>();
const appCol = createColumnHelper<Application>();

const STATUS_BADGE: Record<string, string> = {
  NEW: "bg-blue-500/15 text-blue-300",
  PENDING: "bg-amber-500/15 text-amber-300",
  APPLIED: "bg-emerald-500/15 text-emerald-300",
  SENT: "bg-emerald-500/15 text-emerald-300",
  SKIPPED: "bg-zinc-700/40 text-zinc-400",
  FAILED: "bg-red-500/15 text-red-300",
};

function JobsPage() {
  const statusFilter = useStore(uiStore, (s) => s.statusFilter);
  const selectedJob = useStore(uiStore, (s) => s.selectedJob);
  const queryClient = useQueryClient();

  const { data: jobs = [], isLoading, refetch, isFetching } = useQuery({
    queryKey: ["jobs", statusFilter],
    queryFn: () => fetchJobs(statusFilter),
  });

  const columns = [
    jobCol.accessor("title", {
      header: "Role",
      cell: (info) => (
        <div>
          <div className="font-medium text-zinc-100">{info.getValue() ?? "Untitled"}</div>
          <div className="text-xs text-zinc-400">{info.row.original.companyName ?? "—"}</div>
        </div>
      ),
    }),
    jobCol.accessor("source", {
      header: "Source",
      cell: (info) => <span className="text-xs text-zinc-400">{info.getValue()}</span>,
    }),
    jobCol.accessor("matchScore", {
      header: "Score",
      cell: (info) => (
        <span className="font-mono text-sm">
          {info.getValue() !== null ? `${info.getValue()}%` : "—"}
        </span>
      ),
    }),
    jobCol.accessor("status", {
      header: "Status",
      cell: (info) => (
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[info.getValue()] ?? "bg-zinc-800 text-zinc-300"}`}
        >
          {info.getValue()}
        </span>
      ),
    }),
    jobCol.accessor("applyEmail", {
      header: "Apply Email",
      cell: (info) => <span className="text-xs text-zinc-300">{info.getValue() ?? "—"}</span>,
    }),
    jobCol.display({
      id: "actions",
      header: "",
      cell: (info) =>
        info.row.original.applyEmail && info.row.original.status !== "APPLIED" ? (
          <button
            onClick={() => setSelectedJob(info.row.original)}
            className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-900 hover:bg-white"
          >
            <Mail className="h-3.5 w-3.5" /> Apply
          </button>
        ) : null,
    }),
  ];

  const table = useReactTable({ data: jobs, columns, getCoreRowModel: getCoreRowModel() });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {["ALL", "NEW", "PENDING", "APPLIED", "SKIPPED", "FAILED"].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                statusFilter === s
                  ? "bg-zinc-100 text-zinc-900"
                  : "bg-zinc-900 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-900/50">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} className="px-4 py-3 font-medium">
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-zinc-800/70">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                  Loading jobs...
                </td>
              </tr>
            ) : jobs.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                  No jobs found.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-zinc-900">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedJob && (
        <SendEmailModal
          job={selectedJob}
          onClose={() => setSelectedJob(null)}
          onSent={() => {
            setSelectedJob(null);
            queryClient.invalidateQueries({ queryKey: ["jobs"] });
            queryClient.invalidateQueries({ queryKey: ["applications"] });
          }}
        />
      )}
    </div>
  );
}

function SendEmailModal({
  job,
  onClose,
  onSent,
}: {
  job: Job;
  onClose: () => void;
  onSent: () => void;
}) {
  const [subject, setSubject] = useState(
    `Application for ${job.title ?? "Developer Role"}${job.companyName ? ` - ${job.companyName}` : ""}`,
  );
  const [body, setBody] = useState(
    `Hi Hiring Team,\n\nI am writing to apply for the ${job.title ?? "position"} at ${job.companyName ?? "your company"}.\n\nBest regards`,
  );

  const mutation = useMutation({
    mutationFn: () => sendApplication(job.id, subject, body),
    onSuccess: onSent,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-zinc-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Apply to {job.applyEmail}</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3">
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-600"
          />
          <textarea
            rows={6}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-zinc-600"
          />
          {mutation.error && (
            <p className="text-xs text-red-400">{mutation.error.message}</p>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-md px-3 py-1.5 text-sm text-zinc-400 hover:text-white"
          >
            Cancel
          </button>
          <button
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-sm font-medium text-zinc-900 hover:bg-white disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {mutation.isPending ? "Sending..." : "Send Email"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ApplicationsPage() {
  const { data: apps = [], isLoading } = useQuery({
    queryKey: ["applications"],
    queryFn: fetchApplications,
  });

  const columns = [
    appCol.accessor("toEmail", { header: "To" }),
    appCol.accessor("subject", { header: "Subject" }),
    appCol.accessor("status", {
      header: "Status",
      cell: (info) => (
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[info.getValue()] ?? "bg-zinc-800 text-zinc-300"}`}
        >
          {info.getValue()}
        </span>
      ),
    }),
    appCol.accessor("sentAt", {
      header: "Sent At",
      cell: (info) =>
        info.getValue() ? new Date(info.getValue()!).toLocaleString() : "—",
    }),
  ];

  const table = useReactTable({ data: apps, columns, getCoreRowModel: getCoreRowModel() });

  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-900/50">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-zinc-800 text-xs uppercase text-zinc-400">
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((h) => (
                <th key={h.id} className="px-4 py-3 font-medium">
                  {flexRender(h.column.columnDef.header, h.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody className="divide-y divide-zinc-800/70">
          {isLoading ? (
            <tr>
              <td colSpan={4} className="px-4 py-8 text-center text-zinc-500">
                Loading applications...
              </td>
            </tr>
          ) : apps.length === 0 ? (
            <tr>
              <td colSpan={4} className="px-4 py-8 text-center text-zinc-500">
                No applications sent yet.
              </td>
            </tr>
          ) : (
            table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="hover:bg-zinc-900">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: JobsPage,
});

const applicationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/applications",
  component: ApplicationsPage,
});

const routeTree = rootRoute.addChildren([indexRoute, applicationsRoute]);
export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
