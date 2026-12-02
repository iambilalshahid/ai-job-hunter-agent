import Skeleton from "react-loading-skeleton";
import { CheckCircle2, RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLogoutWhatsappMutation, useWhatsappView } from "@/hooks/use-whatsapp";

export function ConnectionPanel() {
  const { data, isError, isLoading, refetch, isFetching } = useWhatsappView();
  const logoutMutation = useLogoutWhatsappMutation();

  return (
    <div className="rounded-2xl border border-border bg-card/40 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-foreground text-sm">Connection Status</h2>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            isError
              ? "bg-destructive/15 text-destructive border border-destructive/30"
              : isLoading
                ? "bg-muted text-muted-foreground border border-border"
                : data?.connected
                  ? "bg-success/15 text-success border border-success/30"
                  : "bg-warning/15 text-warning border border-warning/30"
          }`}
        >
          {isError
            ? "Worker Offline"
            : isLoading
              ? "Checking..."
              : data?.connected
                ? "Connected"
                : "Waiting for QR"}
        </span>
      </div>

      {isError ? (
        <div className="rounded-xl border border-destructive/25 bg-destructive/10 p-5 space-y-3 text-center">
          <WifiOff className="mx-auto size-6 text-destructive" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-destructive">WhatsApp Worker Offline</p>
            <p className="text-xs text-muted-foreground">
              Worker not responding on port 4001. Run{" "}
              <code className="text-foreground">cd whatsapp-worker &amp;&amp; bun start</code>
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`size-3.5 ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : data?.connected ? (
        <div className="rounded-xl border border-success/30 bg-muted/50 p-4 space-y-3">
          <div className="flex items-center gap-2 text-success text-xs font-medium">
            <CheckCircle2 className="h-4 w-4" />
            <span>WhatsApp Linked Device Active</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Your account is linked. Messages from selected channels will be forwarded to the ingestion pipeline.
          </p>
          <button
            type="button"
            disabled={logoutMutation.isPending}
            onClick={() => logoutMutation.mutate()}
            className="w-full rounded-lg border border-destructive/30 bg-destructive/10 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/20 transition cursor-pointer disabled:opacity-50"
          >
            {logoutMutation.isPending ? "Logging out..." : "Unlink / Logout"}
          </button>
        </div>
      ) : data?.qr ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card p-6 text-center">
          <div className="rounded-xl border border-border bg-white p-3 shadow-2xs">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(data.qr)}`}
              alt="WhatsApp QR"
              className="size-44 rounded"
            />
          </div>
          <ol className="w-full space-y-1.5 text-start text-xs text-muted-foreground">
            <li>1. Open WhatsApp on your phone</li>
            <li>2. Go to Settings → Linked Devices</li>
            <li>3. Tap Link a Device and scan this QR</li>
          </ol>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card p-6 text-center">
          <Skeleton height={180} width={180} className="rounded-xl" />
          <ol className="w-full space-y-1.5 text-start text-xs text-muted-foreground">
            <li>1. Open WhatsApp on your phone</li>
            <li>2. Go to Settings → Linked Devices</li>
            <li>3. Tap Link a Device and scan this QR</li>
          </ol>
        </div>
      )}
    </div>
  );
}
