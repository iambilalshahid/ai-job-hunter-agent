import { useState } from "react";
import Skeleton from "react-loading-skeleton";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { RefreshCw, Send } from "lucide-react";
import { StatusBadge } from "@/components/jobs/status-badge";
import { FloatingSheet } from "@/components/ui/motion-primitives";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useApplicationsQuery } from "@/hooks/use-applications";
import type { Application } from "@/types";

const appCol = createColumnHelper<Application>();

export function ApplicationTable() {
  const { data: apps = [], isLoading, isFetching, refetch } = useApplicationsQuery();
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);

  const columns = [
    appCol.accessor("toEmail", {
      header: "Recipient",
      cell: (info) => <span className="font-mono text-xs text-foreground">{info.getValue()}</span>,
    }),
    appCol.accessor("subject", {
      header: "Subject",
      cell: (info) => (
        <span className="text-sm text-foreground font-medium line-clamp-1">{info.getValue()}</span>
      ),
    }),
    appCol.accessor("status", {
      header: "Status",
      cell: (info) => <StatusBadge status={info.getValue()} />,
    }),
    appCol.accessor("sentAt", {
      header: "Date Sent",
      cell: (info) => (
        <span className="text-xs text-muted-foreground">
          {info.getValue() ? new Date(info.getValue()!).toLocaleString() : "—"}
        </span>
      ),
    }),
  ];

  const table = useReactTable({ data: apps, columns, getCoreRowModel: getCoreRowModel() });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">Sent History</h2>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-1.5 text-xs font-medium text-foreground transition-transform duration-150 active:scale-[0.97] hover:bg-muted/80 cursor-pointer"
        >
          <RefreshCw className={`h-3 w-3 ${isFetching ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-border bg-card/40 p-4 space-y-3">
          <Skeleton count={4} height={44} className="rounded-lg mb-2" />
        </div>
      ) : apps.length === 0 ? (
        <div className="rounded-xl border border-border bg-card/30 p-12 text-center space-y-2">
          <Send className="h-8 w-8 text-muted-foreground mx-auto" />
          <h3 className="text-sm font-semibold text-foreground">No applications sent yet</h3>
          <p className="text-xs text-muted-foreground">
            Go to Jobs and click &quot;Apply&quot; on matching roles to dispatch emails.
          </p>
        </div>
      ) : (
        <div className="cb-pane overflow-x-auto rounded-2xl">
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
                <TableRow
                  key={row.id}
                  onClick={() => setSelectedApp(row.original)}
                  className="cursor-pointer hover:bg-muted/40 transition-colors border-border"
                >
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
      )}

      <FloatingSheet
        open={Boolean(selectedApp)}
        onOpenChange={(open) => {
          if (!open) setSelectedApp(null);
        }}
        title={selectedApp?.subject ?? "Application Details"}
      >
        {selectedApp && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 p-3.5">
              <div>
                <p className="text-[11px] text-muted-foreground">Recipient</p>
                <p className="font-mono text-xs text-foreground">{selectedApp.toEmail}</p>
              </div>
              <StatusBadge status={selectedApp.status} />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Sent Cover Email</p>
              <div className="whitespace-pre-wrap rounded-xl border border-border bg-card p-4 text-xs leading-relaxed text-foreground">
                {selectedApp.body}
              </div>
            </div>
          </div>
        )}
      </FloatingSheet>
    </div>
  );
}
