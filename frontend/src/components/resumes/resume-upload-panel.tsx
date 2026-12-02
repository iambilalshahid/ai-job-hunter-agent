import { useStore } from "@tanstack/react-store";
import { Upload } from "lucide-react";
import { useSelectResumeFile, useUploadResumeMutation } from "@/hooks/use-resumes";
import { resumeStore } from "@/store/resume-store";

export function ResumeUploadPanel() {
  const uploadMutation = useUploadResumeMutation();
  const selectFile = useSelectResumeFile();
  const uploadInputNonce = useStore(resumeStore, (s) => s.uploadInputNonce);

  return (
    <div className="rounded-2xl border border-border bg-card/40 p-5 space-y-4">
      <div>
        <h2 className="font-semibold text-foreground text-sm">Upload New Resume</h2>
        <p className="text-xs text-muted-foreground mt-0.5">PDF format, up to 10MB</p>
      </div>

      <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/60 p-6 text-center hover:border-border transition cursor-pointer group">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted border border-border group-hover:scale-105 transition">
          <Upload className="h-5 w-5 text-success" />
        </div>
        <span className="mt-3 text-xs font-semibold text-foreground">
          Click to browse or drop resume PDF
        </span>
        <span className="mt-1 text-[11px] text-muted-foreground">
          You will be able to preview it before saving
        </span>
        <input
          key={uploadInputNonce}
          type="file"
          accept=".pdf,application/pdf"
          disabled={uploadMutation.isPending}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void selectFile(file);
          }}
          className="hidden"
        />
      </label>
    </div>
  );
}
