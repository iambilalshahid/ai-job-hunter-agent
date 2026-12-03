import { CopyIcon, Trash2Icon, UploadIcon, VideoIcon } from "@animateicons/react/lucide";
import { useRef } from "react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import {
  useDeleteIntroVideoMutation,
  useUploadIntroVideoMutation,
} from "@/hooks/use-resumes";
import type { ResumeMeta } from "@/types";

export function IntroVideoCard({ resume }: { resume: ResumeMeta }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadMutation = useUploadIntroVideoMutation();
  const deleteMutation = useDeleteIntroVideoMutation();

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      toast.error("Video must be 50MB or smaller");
      return;
    }
    uploadMutation.mutate(
      { id: resume.id, file },
      {
        onSuccess: () => toast.success("Intro video uploaded to Cloudinary"),
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : "Failed to upload intro video"),
      },
    );
  };

  const handleCopy = () => {
    if (!resume.introVideoUrl) return;
    void navigator.clipboard.writeText(resume.introVideoUrl);
    toast.success("Intro video link copied");
  };

  return (
    <section className="cb-pane rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
            <VideoIcon size={16} color="currentColor" />
            Intro Video (Pitch)
          </h3>
          <p className="text-xs text-muted-foreground">
            Gemini automatically includes this Cloudinary link in your tailored job emails.
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="video/*,.mp4,.webm,.mov"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      {resume.introVideoUrl ? (
        <div className="space-y-3">
          <video
            src={resume.introVideoUrl}
            controls
            playsInline
            className="w-full max-h-72 rounded-xl border border-border bg-black/90"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
              <CopyIcon size={14} color="currentColor" />
              Copy Link
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploadMutation.isPending}
              onClick={() => inputRef.current?.click()}
            >
              <UploadIcon size={14} color="currentColor" />
              {uploadMutation.isPending ? "Uploading..." : "Replace"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={deleteMutation.isPending}
              onClick={() =>
                deleteMutation.mutate(resume.id, {
                  onSuccess: () => toast.success("Intro video removed"),
                })
              }
              className="text-destructive hover:text-destructive"
            >
              <Trash2Icon size={14} color="currentColor" />
              Delete
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploadMutation.isPending}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-background/40 p-8 text-center transition-colors hover:border-primary/50 hover:bg-muted/30"
        >
          <UploadIcon size={20} color="currentColor" />
          <p className="text-xs font-medium text-foreground">
            {uploadMutation.isPending
              ? "Uploading intro video..."
              : "Drop your intro video here or click to browse"}
          </p>
          <p className="text-[11px] text-muted-foreground">MP4, WebM, MOV up to 50MB</p>
        </button>
      )}
    </section>
  );
}
