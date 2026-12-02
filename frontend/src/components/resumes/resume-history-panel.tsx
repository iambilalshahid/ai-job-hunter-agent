import Skeleton from "react-loading-skeleton";
import { Eye, FileText, Trash2 } from "lucide-react";
import {
  useActivateResumeMutation,
  useDeleteResumeMutation,
  useResumeView,
} from "@/hooks/use-resumes";
import { setViewingResumeId } from "@/store/resume-store";
import { ResumeSkillsEditor } from "./resume-skills-editor";

export function ResumeHistoryPanel() {
  const { resumes, isLoading } = useResumeView();
  const activateMutation = useActivateResumeMutation();
  const deleteMutation = useDeleteResumeMutation();

  return (
    <div className="rounded-2xl border border-border bg-card/40 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-foreground text-sm">Resume History</h2>
        <span className="text-xs text-muted-foreground font-mono">
          {isLoading ? <Skeleton width={50} /> : `${resumes.length} saved`}
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton count={3} height={60} className="rounded-xl mb-2" />
        </div>
      ) : resumes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
          No resumes uploaded yet. Upload a PDF to start.
        </div>
      ) : (
        <div className="space-y-2.5">
          {resumes.map((resume) => (
            <div
              key={resume.id}
              className="rounded-xl border border-border bg-muted p-3.5 hover:border-primary/40 transition"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
                    <FileText className="h-4 w-4 text-foreground" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground truncate">{resume.filename}</span>
                      {resume.isActive && (
                        <span className="rounded-full bg-success/15 border border-success/20 px-2 py-0.5 text-[10px] font-semibold text-success shrink-0">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">{new Date(resume.uploadedAt).toLocaleString()}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewingResumeId(resume.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" /> View
                </button>

                {!resume.isActive && (
                  <button
                    type="button"
                    disabled={activateMutation.isPending}
                    onClick={() => activateMutation.mutate(resume.id)}
                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition cursor-pointer"
                  >
                    Set Active
                  </button>
                )}

                <button
                  type="button"
                  title="Remove Resume"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(resume.id)}
                  className="rounded-lg border border-border bg-muted p-1.5 text-muted-foreground hover:text-destructive hover:border-destructive/30 transition cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              </div>

              <div className="mt-3 border-t border-border pt-3">
                <ResumeSkillsEditor resume={resume} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
