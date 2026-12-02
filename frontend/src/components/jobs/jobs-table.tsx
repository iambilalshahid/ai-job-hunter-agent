import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Building2, Eye, Lock, Mail, MailCheck, MapPin, Sparkles } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useJobsUrlState } from "@/hooks/use-jobs-url-state";
import { useJobsView } from "@/hooks/use-jobs";
import { useResumeView } from "@/hooks/use-resumes";
import { getJobFit, isStatusLocked } from "@/lib/job-fit";
import type { Job } from "@/types";
import { FitBadge } from "./fit-badge";
import { StatusBadge } from "./status-badge";

const jobCol = createColumnHelper<Job>();

export function JobsTable() {
  const { jobs } = useJobsView();
  const { activeResume } = useResumeView();
  const { openJob } = useJobsUrlState();

  const columns = [
    jobCol.accessor("title", {
      header: "Role & Company",
      cell: (info) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-foreground flex items-center gap-2">
            <span>{info.getValue() ?? "Untitled Role"}</span>
            {info.row.original.matchScore && info.row.original.matchScore >= 80 && (
              <span className="inline-flex items-center gap-1 rounded bg-success/15 text-success px-1.5 py-0.2 text-[10px] font-semibold">
                <Sparkles className="h-2.5 w-2.5" /> High Match
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Building2 className="h-3 w-3 text-muted-foreground" />
            <span>{info.row.original.companyName ?? "Unknown Company"}</span>
            {info.row.original.location && (
              <>
                <span className="text-muted-foreground">•</span>
                <MapPin className="h-3 w-3 text-muted-foreground" />
                <span>{info.row.original.location}</span>
              </>
            )}
          </div>
        </div>
      ),
    }),
    jobCol.accessor("matchScore", {
      header: "Match",
      cell: (info) => (
        <div className="flex flex-col items-start gap-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-bold text-foreground">
              {info.getValue() !== null ? `${info.getValue()}%` : "—"}
            </span>
            {info.getValue() !== null && (
              <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden hidden sm:block">
                <div
                  className={`h-full rounded-full ${
                    info.getValue()! >= 80
                      ? "bg-success"
                      : info.getValue()! >= 60
                        ? "bg-warning"
                        : "bg-muted-foreground/40"
                  }`}
                  style={{ width: `${info.getValue()}%` }}
                />
              </div>
            )}
          </div>
          <FitBadge job={info.row.original} activeResume={activeResume} />
        </div>
      ),
    }),
    jobCol.accessor("status", {
      header: "Status",
      cell: (info) => <StatusBadge status={info.getValue()} />,
    }),
    jobCol.accessor("applyEmail", {
      header: "Apply Target",
      cell: (info) => (
        <span className="font-mono text-xs text-foreground">
          {info.getValue() ?? <span className="text-muted-foreground italic">No email found</span>}
        </span>
      ),
    }),
    jobCol.display({
      id: "actions",
      header: "",
      cell: (info) => {
        const job = info.row.original;
        const fit = getJobFit(job, activeResume);
        const sendLocked = fit.locked || isStatusLocked(job);
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openJob(job.id)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-muted px-2.5 py-1.5 text-[11px] font-medium text-foreground transition hover:bg-muted hover:text-foreground"
            >
              <Eye className="h-3.5 w-3.5" /> View
            </button>
            {job.applyEmail && !sendLocked ? (
              <button
                type="button"
                onClick={() => openJob(job.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 shadow-sm cursor-pointer"
              >
                <Mail className="h-3.5 w-3.5" /> Apply
              </button>
            ) : job.status === "APPLIED" ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                <MailCheck className="h-3.5 w-3.5" /> Applied
              </span>
            ) : sendLocked ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                <Lock className="h-3.5 w-3.5" /> Locked
              </span>
            ) : null}
          </div>
        );
      },
    }),
  ];

  const table = useReactTable({ data: jobs, columns, getCoreRowModel: getCoreRowModel() });

  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card/40">
      <Table className="w-full text-start text-sm">
        <TableHeader className="border-b border-border text-xs text-muted-foreground bg-muted/40">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="border-0">
              {headerGroup.headers.map((header) => (
                <TableHead key={header.id} className="px-5 py-3.5 font-medium text-muted-foreground">
                  {flexRender(header.column.columnDef.header, header.getContext())}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody className="divide-y divide-border">
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} className="hover:bg-card/60 transition border-border">
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} className="px-5 py-3.5">
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
