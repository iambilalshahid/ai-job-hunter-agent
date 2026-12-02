import { useState } from "react";
import { Loader2, Pencil, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUpdateResumeSkillsMutation } from "@/hooks/use-resumes";
import type { ResumeMeta } from "@/types";

const MAX_SKILLS = 25;
const MAX_SKILL_LENGTH = 40;

/** Trim, collapse spaces, drop empty values and case-insensitive duplicates. */
function normalizeSkills(skills: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const raw of skills) {
    const skill = raw.trim().replace(/\s+/g, " ").slice(0, MAX_SKILL_LENGTH);
    const key = skill.toLowerCase();
    if (!skill || seen.has(key)) continue;
    seen.add(key);
    normalized.push(skill);
    if (normalized.length === MAX_SKILLS) break;
  }

  return normalized;
}

function skillKey(skills: string[]): string {
  return normalizeSkills(skills)
    .map((skill) => skill.toLowerCase())
    .join("|");
}

function sameSkills(left: string[], right: string[]): boolean {
  return skillKey(left) === skillKey(right);
}

export function ResumeSkillsEditor({ resume }: { resume: ResumeMeta }) {
  const mutation = useUpdateResumeSkillsMutation();
  const storedSkills = normalizeSkills(resume.skills ?? []);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>(storedSkills);
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);

  const visibleSkills = editing ? draft : storedSkills;
  const dirty = !sameSkills(draft, storedSkills);

  const startEditing = () => {
    setDraft(storedSkills);
    setInput("");
    setInputError(null);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setInput("");
    setInputError(null);
  };

  const addSkill = () => {
    const [skill] = normalizeSkills([input]);
    if (!skill) {
      setInputError("Enter a skill name first.");
      return;
    }
    if (draft.some((item) => item.toLowerCase() === skill.toLowerCase())) {
      setInputError("That skill is already listed.");
      return;
    }
    if (draft.length >= MAX_SKILLS) {
      setInputError(`Keep it to ${MAX_SKILLS} skills or fewer.`);
      return;
    }
    setDraft([...draft, skill]);
    setInput("");
    setInputError(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground">Skills used for AI scoring</span>
        {!editing && (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-foreground underline underline-offset-4"
          >
            <Pencil className="h-3 w-3" aria-hidden="true" />
            {storedSkills.length > 0 ? "Edit skills" : "Add skills"}
          </button>
        )}
      </div>

      {visibleSkills.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5">
          {visibleSkills.map((skill, index) => (
            <li
              key={`${skill}-${index}`}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground"
            >
              {skill}
              {editing && (
                <button
                  type="button"
                  onClick={() => setDraft(draft.filter((_, itemIndex) => itemIndex !== index))}
                  aria-label={`Remove ${skill}`}
                  className="rounded-full p-0.5 text-muted-foreground hover:text-destructive"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          No skills yet. AI scoring cannot use this resume until skills are added.
        </p>
      )}

      {editing && (
        <div className="space-y-2 rounded-lg border border-border bg-background/60 p-2.5">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              addSkill();
            }}
            className="flex items-center gap-2"
          >
            <Input
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                setInputError(null);
              }}
              placeholder="Add skill (e.g. React)"
              aria-label="New skill"
              maxLength={MAX_SKILL_LENGTH}
              className="h-7 flex-1 rounded-md border border-border bg-muted px-2 py-1 text-[11px] text-foreground outline-none focus:border-ring"
            />
            <Button type="submit" variant="outline" size="xs" className="gap-1">
              <Plus className="h-3 w-3" /> Add
            </Button>
          </form>

          {inputError && <p className="text-[11px] text-destructive">{inputError}</p>}
          {mutation.error && (
            <p className="text-[11px] text-destructive">{mutation.error.message}</p>
          )}

          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" size="xs" onClick={cancelEditing}>
              Cancel
            </Button>
            <Button
              type="button"
              size="xs"
              disabled={!dirty || mutation.isPending}
              onClick={() => mutation.mutate({ id: resume.id, skills: draft }, { onSuccess: cancelEditing })}
              className="gap-1"
            >
              {mutation.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
              Save skills
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
