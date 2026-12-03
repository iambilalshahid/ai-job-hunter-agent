import { Dialog as DialogPrimitive } from "radix-ui";
import { useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Eye,
  FileText,
  FolderGit2,
  History,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "@/lib/toast";
import { IntroVideoCard } from "@/components/resumes/intro-video-card";
import { ResumePreviewModal } from "@/components/resumes/resume-preview-modal";
import { ResumeSkillsEditor } from "@/components/resumes/resume-skills-editor";
import { ResumeUploadPanel } from "@/components/resumes/resume-upload-panel";
import { ResumeViewModal } from "@/components/resumes/resume-view-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RiseTitle } from "@/components/ui/motion-primitives";
import { ShinyText } from "@/components/ui/spaceship";
import { Textarea } from "@/components/ui/textarea";
import {
  useActivateResumeMutation,
  useDeleteResumeMutation,
  useReanalyzeResumeMutation,
  useResumeStatusQuery,
  useResumeView,
  useUpdateResumeProfileMutation,
  useUpdateResumeSkillsMutation,
} from "@/hooks/use-resumes";
import { setViewingResumeId } from "@/store/resume-store";
import type { ResumeExperience } from "@/types";

const EXTRACTION_STEPS = [
  "Reading PDF",
  "Extracting Intro & Summary",
  "Detecting Experience & Companies",
  "Fetching Company Logos",
  "Extracting Projects & Certificates",
  "Inferring Skills",
] as const;

export function ResumesPage() {
  const { resumes, activeResume, isLoading } = useResumeView();
  const [historyOpen, setHistoryOpen] = useState(false);

  const isExtracting =
    activeResume?.extractionStatus === "pending" ||
    activeResume?.extractionStatus === "processing";

  const statusQuery = useResumeStatusQuery(activeResume?.id, Boolean(isExtracting));
  const activateMutation = useActivateResumeMutation();
  const deleteMutation = useDeleteResumeMutation();
  const profileMutation = useUpdateResumeProfileMutation();
  const skillsMutation = useUpdateResumeSkillsMutation();
  const reanalyzeMutation = useReanalyzeResumeMutation();

  const [introSummary, setIntroSummary] = useState("");
  const [primaryRole, setPrimaryRole] = useState("");
  const [experiences, setExperiences] = useState<ResumeExperience[]>([]);

  useEffect(() => {
    if (!activeResume) return;
    setIntroSummary(activeResume.introSummary ?? "");
    setPrimaryRole(activeResume.primaryRole ?? "");
    setExperiences(activeResume.experiences ?? []);
  }, [activeResume]);

  const handleSaveProfile = () => {
    if (!activeResume) return;
    profileMutation.mutate(
      {
        id: activeResume.id,
        profile: {
          introSummary: introSummary.trim() || null,
          primaryRole: primaryRole.trim() || null,
          experiences,
        },
      },
      {
        onSuccess: () => toast.success("Resume profile updated"),
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : "Failed to save profile"),
      },
    );
  };

  const handlePromoteSkill = (skill: string) => {
    if (!activeResume) return;
    const current = activeResume.skills ?? [];
    if (current.some((s) => s.toLowerCase() === skill.toLowerCase())) return;
    skillsMutation.mutate(
      { id: activeResume.id, skills: [...current, skill] },
      {
        onSuccess: () => toast.success(`Added "${skill}" to confirmed skills`),
      },
    );
  };

  const activeStepIndex = (() => {
    const step = statusQuery.data?.step ?? activeResume?.extractionStep ?? "";
    const idx = EXTRACTION_STEPS.findIndex((s) =>
      step.toLowerCase().includes(s.toLowerCase().split(" ")[0] ?? ""),
    );
    return idx >= 0 ? idx : 0;
  })();

  return (
    <>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <RiseTitle
              text="Resume Intelligence"
              className="text-2xl font-semibold text-foreground"
            />
            <p className="text-sm text-muted-foreground">
              Unified active CV profile, AI-extracted experience, and skill matching.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5"
            >
              <History className="size-3.5" aria-hidden="true" />
              History ({resumes.length})
            </Button>
          </div>
        </div>

        <ResumeUploadPanel />

        {isLoading ? (
          <div className="rounded-xl border border-border bg-card p-6 space-y-4">
            <div className="h-5 w-48 animate-pulse rounded bg-muted" />
            <div className="h-24 w-full animate-pulse rounded-lg bg-muted" />
          </div>
        ) : !activeResume ? (
          <div className="rounded-xl border border-border bg-card p-10 text-center space-y-2">
            <FileText className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium text-foreground">No active resume</p>
            <p className="text-xs text-muted-foreground">
              Upload a PDF above to start AI skill &amp; experience extraction.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {isExtracting && (
              <section className="rounded-xl border border-primary/30 bg-card p-6 space-y-4">
                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                  <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
                  <ShinyText text="Gemini ADK Extraction Pipeline Running..." />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {EXTRACTION_STEPS.map((label, idx) => {
                    const done = idx < activeStepIndex;
                    const current = idx === activeStepIndex;
                    return (
                      <div
                        key={label}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                          done
                            ? "border-success/30 bg-success/10 text-success"
                            : current
                              ? "border-primary/40 bg-primary/10 text-foreground font-medium"
                              : "border-border bg-background text-muted-foreground"
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                        ) : current ? (
                          <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
                        ) : (
                          <span className="size-1.5 rounded-full bg-muted-foreground/40" />
                        )}
                        <span className="truncate">{label}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Active Resume Header + Intro Summary */}
            <section className="rounded-xl border border-border bg-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
                    <FileText className="size-5 text-primary" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="truncate text-sm font-semibold text-foreground">
                        {activeResume.filename}
                      </h2>
                      <span className="rounded-full border border-success/30 bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">
                        Active
                      </span>
                    </div>
                    <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      Uploaded {new Date(activeResume.uploadedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {activeResume.cloudinaryUrl ? (
                    <a
                      href={activeResume.cloudinaryUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                    >
                      <Eye className="size-3.5" aria-hidden="true" />
                      View PDF
                    </a>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setViewingResumeId(activeResume.id)}
                    >
                      <Eye className="size-3.5" aria-hidden="true" />
                      View PDF
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={profileMutation.isPending}
                    onClick={handleSaveProfile}
                  >
                    <Save className="size-3.5" aria-hidden="true" />
                    {profileMutation.isPending ? "Saving..." : "Save Profile"}
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-medium text-foreground">
                  Primary Role
                  <Input
                    value={primaryRole}
                    onChange={(e) => setPrimaryRole(e.target.value)}
                    placeholder="e.g. Full-Stack TypeScript Engineer"
                    className="h-9 text-xs"
                  />
                </label>
                <div className="grid gap-1.5 text-xs font-medium text-foreground">
                  <span>Experience</span>
                  <div className="flex h-9 items-center rounded-lg border border-border bg-muted/40 px-3 font-mono text-xs tabular-nums text-foreground">
                    {activeResume.yearsOfExperience !== null &&
                    activeResume.yearsOfExperience !== undefined
                      ? `${activeResume.yearsOfExperience} years`
                      : "Not detected"}
                  </div>
                </div>
              </div>

              <label className="grid gap-1.5 text-xs font-medium text-foreground">
                Intro &amp; Role Summary
                <Textarea
                  rows={3}
                  value={introSummary}
                  onChange={(e) => setIntroSummary(e.target.value)}
                  placeholder="Concise professional summary extracted from your CV..."
                  className="text-xs leading-relaxed"
                />
              </label>
            </section>

            {/* Intro Video (Pitch) */}
            <IntroVideoCard resume={activeResume} />

            {/* Experience Timeline */}
            {!isExtracting && !activeResume.introSummary && experiences.length === 0 ? (
              <section className="rounded-xl border border-dashed border-border bg-card p-6 text-center space-y-3">
                <Sparkles className="mx-auto size-6 text-primary" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    Experience &amp; Summary Not Extracted Yet
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Run Gemini AI extraction on this PDF to populate your timeline, projects, and suggested skills.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={reanalyzeMutation.isPending}
                  onClick={() =>
                    reanalyzeMutation.mutate(activeResume.id, {
                      onSuccess: () => toast.success("Gemini resume analysis started"),
                      onError: (err) =>
                        toast.error(err instanceof Error ? err.message : "Failed to start analysis"),
                    })
                  }
                  className="inline-flex items-center gap-1.5"
                >
                  {reanalyzeMutation.isPending ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      Starting...
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-3.5" aria-hidden="true" />
                      Analyze Resume with Gemini
                    </>
                  )}
                </Button>
              </section>
            ) : experiences.length > 0 ? (
              <section className="rounded-xl border border-border bg-card p-6 space-y-4">
                <h3 className="text-sm font-semibold tracking-tight text-foreground">
                  Experience Timeline
                </h3>
                <div className="space-y-4">
                  {experiences.map((exp, idx) => (
                    <div
                      key={`${exp.company}-${idx}`}
                      className="rounded-lg border border-border bg-background/50 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {exp.companyLogoUrl ? (
                            <img
                              src={exp.companyLogoUrl}
                              alt={exp.company}
                              className="size-9 rounded-lg border border-border object-contain bg-card p-1"
                            />
                          ) : (
                            <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-muted font-mono text-xs font-semibold text-foreground">
                              {exp.company.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-medium text-foreground">{exp.role}</p>
                            <p className="text-xs text-muted-foreground">{exp.company}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Input
                            value={exp.startDate ?? ""}
                            onChange={(e) => {
                              const next = [...experiences];
                              next[idx] = { ...exp, startDate: e.target.value };
                              setExperiences(next);
                            }}
                            placeholder="Start"
                            className="h-7 w-24 font-mono text-[11px]"
                          />
                          <span className="text-xs text-muted-foreground">—</span>
                          <Input
                            value={exp.endDate ?? ""}
                            onChange={(e) => {
                              const next = [...experiences];
                              next[idx] = { ...exp, endDate: e.target.value };
                              setExperiences(next);
                            }}
                            placeholder="Present"
                            className="h-7 w-24 font-mono text-[11px]"
                          />
                        </div>
                      </div>

                      <Textarea
                        rows={2}
                        value={exp.description ?? ""}
                        onChange={(e) => {
                          const next = [...experiences];
                          next[idx] = { ...exp, description: e.target.value };
                          setExperiences(next);
                        }}
                        placeholder="Role highlights..."
                        className="text-xs leading-relaxed"
                      />
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Projects & Certificates */}
            {(activeResume.projects?.length || activeResume.certificates?.length) ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {activeResume.projects && activeResume.projects.length > 0 && (
                  <section className="rounded-xl border border-border bg-card p-6 space-y-3">
                    <h3 className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
                      <FolderGit2 className="size-4 text-primary" aria-hidden="true" />
                      Projects
                    </h3>
                    <div className="space-y-2.5">
                      {activeResume.projects.map((proj) => (
                        <div
                          key={proj.name}
                          className="rounded-lg border border-border bg-background/50 p-3 space-y-1.5"
                        >
                          <p className="text-xs font-medium text-foreground">{proj.name}</p>
                          {proj.description && (
                            <p className="text-[11px] text-muted-foreground line-clamp-2">
                              {proj.description}
                            </p>
                          )}
                          {proj.techStack && proj.techStack.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {proj.techStack.map((tech) => (
                                <span
                                  key={tech}
                                  className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                                >
                                  {tech}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {activeResume.certificates && activeResume.certificates.length > 0 && (
                  <section className="rounded-xl border border-border bg-card p-6 space-y-3">
                    <h3 className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
                      <Award className="size-4 text-primary" aria-hidden="true" />
                      Certificates &amp; Milestones
                    </h3>
                    <div className="space-y-2.5">
                      {activeResume.certificates.map((cert) => (
                        <div
                          key={cert.name}
                          className="rounded-lg border border-border bg-background/50 p-3 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="text-xs font-medium text-foreground">{cert.name}</p>
                            {cert.issuer && (
                              <p className="text-[11px] text-muted-foreground">{cert.issuer}</p>
                            )}
                          </div>
                          {cert.year && (
                            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                              {cert.year}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            ) : null}

            {/* Two-Tier Skills Section */}
            <section className="rounded-xl border border-border bg-card p-6 space-y-5">
              <div className="space-y-1">
                <h3 className="text-sm font-semibold tracking-tight text-foreground">
                  Confirmed CV Skills
                </h3>
                <p className="text-xs text-muted-foreground">
                  Used directly by Gemini AI when scoring incoming job postings.
                </p>
              </div>
              <ResumeSkillsEditor resume={activeResume} />

              {activeResume.suggestedSkills && activeResume.suggestedSkills.length > 0 && (
                <div className="pt-4 border-t border-border space-y-2.5">
                  <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                    AI-Suggested Skills (Inferred from your projects)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeResume.suggestedSkills.map((skill) => {
                      const alreadyConfirmed = (activeResume.skills ?? []).some(
                        (s) => s.toLowerCase() === skill.toLowerCase(),
                      );
                      if (alreadyConfirmed) return null;
                      return (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => handlePromoteSkill(skill)}
                          className="inline-flex items-center gap-1 rounded-full border border-dashed border-border bg-background px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground transition-colors cursor-pointer"
                        >
                          <Plus className="size-3" aria-hidden="true" />
                          {skill}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* History Drawer */}
      <DialogPrimitive.Root open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-xs" />
          <DialogPrimitive.Content className="fixed inset-y-0 end-0 z-50 flex w-full max-w-md flex-col border-s border-border bg-background p-6 shadow-2xl outline-none">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <DialogPrimitive.Title className="text-base font-semibold text-foreground">
                Resume History ({resumes.length})
              </DialogPrimitive.Title>
              <DialogPrimitive.Close asChild>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Close history">
                  <X className="size-4" />
                </Button>
              </DialogPrimitive.Close>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
              {resumes.map((resume) => (
                <div
                  key={resume.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">
                      {resume.filename}
                    </p>
                    <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {new Date(resume.uploadedAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {resume.isActive ? (
                      <span className="rounded-full border border-success/30 bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">
                        Active
                      </span>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={activateMutation.isPending}
                        onClick={() => activateMutation.mutate(resume.id)}
                      >
                        Set Active
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(resume.id)}
                      aria-label={`Delete ${resume.filename}`}
                    >
                      <Trash2 className="size-3.5 text-muted-foreground hover:text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <ResumePreviewModal />
      <ResumeViewModal />
    </>
  );
}
