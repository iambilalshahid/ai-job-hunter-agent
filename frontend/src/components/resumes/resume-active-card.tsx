import Skeleton from "react-loading-skeleton";
import { FileText } from "lucide-react";
import { useResumeView } from "@/hooks/use-resumes";
import { setViewingResumeId } from "@/store/resume-store";
import { ResumeSkillsEditor } from "./resume-skills-editor";

export function ResumeActiveCard() {
  const { isLoading, activeResume } = useResumeView();

  return (
    <div className="rounded-2xl border border-success/30 bg-card/40 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-success font-medium">Currently Active Resume</span>
        <span className="rounded-full bg-success/15 border border-success/20 px-2 py-0.5 text-[10px] font-semibold text-success">
          AUTO-APPLY
        </span>
      </div>

      {isLoading ? (
        <Skeleton height={40} className="rounded-lg" />
      ) : activeResume ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted p-3">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="h-5 w-5 text-success shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-foreground truncate">{activeResume.filename}</div>
              <div className="text-[10px] text-muted-foreground">
                Uploaded {new Date(activeResume.uploadedAt).toLocaleDateString()}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setViewingResumeId(activeResume.id)}
            className="text-xs text-foreground hover:text-foreground font-medium underline underline-offset-4 cursor-pointer"
          >
            View
          </button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground italic">No active resume configured yet.</p>
      )}

      {activeResume && (
        <div className="border-t border-border pt-3">
          <ResumeSkillsEditor resume={activeResume} />
        </div>
      )}
    </div>
  );
}
