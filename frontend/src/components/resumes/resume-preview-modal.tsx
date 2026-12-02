import { Check, FileText, RefreshCw, X } from "lucide-react";
import {
  useCancelResumePreview,
  useResumeView,
  useUploadResumeMutation,
} from "@/hooks/use-resumes";

export function ResumePreviewModal() {
  const { selectedFile } = useResumeView();
  const uploadMutation = useUploadResumeMutation();
  const cancelPreview = useCancelResumePreview();

  if (!selectedFile) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl flex flex-col rounded-2xl border border-border bg-muted shadow-2xl overflow-hidden max-h-[92vh]">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-success" />
            <span className="font-semibold text-foreground text-sm truncate max-w-md">
              Preview: {selectedFile.file.name}
            </span>
            <span className="text-xs text-muted-foreground font-mono">
              ({(selectedFile.file.size / 1024).toFixed(1)} KB)
            </span>
          </div>
          <button
            type="button"
            onClick={cancelPreview}
            className="text-muted-foreground hover:text-foreground rounded-lg p-1.5 hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 p-4 bg-muted overflow-hidden">
          <iframe
            src={selectedFile.url}
            title="PDF Preview"
            className="w-full h-[62vh] rounded-xl border border-border bg-muted"
          />
        </div>

        <div className="flex items-center justify-between border-t border-border px-6 py-4 bg-muted">
          <p className="text-xs text-muted-foreground">
            Click <span className="text-foreground font-medium">Save Resume</span> to store and activate this CV.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelPreview}
              disabled={uploadMutation.isPending}
              className="rounded-lg border border-border bg-muted px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={uploadMutation.isPending}
              onClick={() =>
                uploadMutation.mutate({
                  filename: selectedFile.file.name,
                  contentBase64: selectedFile.base64,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer shadow-md"
            >
              {uploadMutation.isPending ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" /> Save Resume
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
