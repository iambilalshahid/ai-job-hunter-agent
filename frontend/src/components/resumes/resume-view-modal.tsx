import { FileTextIcon, XIcon } from "@animateicons/react/lucide";
import { useEffect } from "react";
import { useActivateResumeMutation, useResumeView } from "@/hooks/use-resumes";
import { resumeFileUrl } from "@/lib/api";
import { setViewingResumeId } from "@/store/resume-store";

export function ResumeViewModal() {
  const { viewingResume } = useResumeView();
  const activateMutation = useActivateResumeMutation();

  useEffect(() => {
    if (!viewingResume) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setViewingResumeId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewingResume]);

  if (!viewingResume) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`PDF preview: ${viewingResume.filename}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-4xl flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden max-h-[94vh]">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="shrink-0 text-success">
              <FileTextIcon size={18} color="currentColor" />
            </span>
            <span className="min-w-0 flex-1 truncate font-semibold text-foreground text-sm">
              {viewingResume.filename}
            </span>
            {viewingResume.isActive && (
              <span className="shrink-0 rounded-full bg-success/15 border border-success/20 px-2 py-0.5 text-[10px] font-semibold text-success">
                Active
              </span>
            )}
          </div>
          <button
            type="button"
            aria-label="Close PDF preview"
            onClick={() => setViewingResumeId(null)}
            className="shrink-0 text-muted-foreground hover:text-foreground rounded-lg p-1.5 hover:bg-muted cursor-pointer"
          >
            <XIcon size={16} color="currentColor" />
          </button>
        </div>

        <div className="flex-1 p-3 sm:p-4 bg-muted/40 overflow-hidden">
          <iframe
            src={viewingResume.cloudinaryUrl ?? resumeFileUrl(viewingResume.id)}
            title={viewingResume.filename}
            className="w-full h-[65vh] sm:h-[68vh] rounded-xl border border-border bg-background"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3.5 sm:px-6 bg-card">
          <span className="text-[11px] text-muted-foreground font-mono truncate">
            Uploaded {new Date(viewingResume.uploadedAt).toLocaleString()}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {!viewingResume.isActive && (
              <button
                type="button"
                disabled={activateMutation.isPending}
                onClick={() => activateMutation.mutate(viewingResume.id)}
                className="rounded-lg border border-border bg-muted px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted/80 disabled:opacity-50 cursor-pointer"
              >
                Set as Active
              </button>
            )}
            <button
              type="button"
              onClick={() => setViewingResumeId(null)}
              className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
