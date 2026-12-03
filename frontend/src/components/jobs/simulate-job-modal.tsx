import { useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { ImagePlus, Loader2, Sparkles, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useState } from "react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { simulateJob } from "@/lib/api";
import { queryKeys } from "@/lib/query-options";

export function SimulateJobModal({
  open,
  onOpenChange,
  onSimulated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSimulated: (jobId: number) => void;
}) {
  const queryClient = useQueryClient();
  const [rawText, setRawText] = useState("");
  const [imageBase64, setImageBase64] = useState<string | undefined>();
  const [imageMimeType, setImageMimeType] = useState<string | undefined>();
  const [imageName, setImageName] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      simulateJob({
        rawText: rawText.trim() || undefined,
        imageBase64,
        imageMimeType,
      }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.allJobs });
      toast.success("Job simulated and scored by Gemini AI");
      const newId = data.job?.id ?? data.id;
      setRawText("");
      setImageBase64(undefined);
      setImageMimeType(undefined);
      setImageName(null);
      onOpenChange(false);
      if (typeof newId === "number") {
        onSimulated(newId);
      }
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Failed to simulate job");
    },
  });

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    setImageBase64(btoa(binary));
    setImageMimeType(file.type || "image/png");
    setImageName(file.name);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-xs" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-background p-6 shadow-2xl outline-none space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <DialogPrimitive.Title className="text-base font-semibold text-foreground flex items-center gap-2">
                <Sparkles className="size-4 text-primary" aria-hidden="true" />
                Test / Simulate Job
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="text-xs text-muted-foreground">
                Paste a WhatsApp job message or upload a flyer image to test Gemini AI scoring.
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Close">
                <X className="size-4" />
              </Button>
            </DialogPrimitive.Close>
          </div>

          <div className="relative space-y-4 overflow-hidden rounded-lg">
            {mutation.isPending && (
              <motion.div
                aria-hidden="true"
                initial={{ y: "-100%" }}
                animate={{ y: "200%" }}
                transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
                className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-linear-to-b from-transparent via-primary/20 to-transparent"
              />
            )}
            <label className="grid gap-1.5 text-xs font-medium text-foreground">
              WhatsApp Job Text
              <Textarea
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste job posting text here..."
                className="text-xs leading-relaxed"
              />
            </label>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-foreground">
                Or Upload Job Flyer Image (VLM)
              </span>
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground hover:border-primary/50 hover:text-foreground transition-colors">
                <span className="inline-flex items-center gap-2 truncate">
                  <ImagePlus className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  {imageName ?? "Choose PNG/JPG flyer image..."}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleFileChange(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <DialogPrimitive.Close asChild>
              <Button type="button" variant="outline" size="sm">
                Cancel
              </Button>
            </DialogPrimitive.Close>
            <Button
              type="button"
              size="sm"
              disabled={mutation.isPending || (!rawText.trim() && !imageBase64)}
              onClick={() => mutation.mutate()}
            >
              {mutation.isPending ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  Scoring...
                </>
              ) : (
                <>
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  Run Simulation
                </>
              )}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
