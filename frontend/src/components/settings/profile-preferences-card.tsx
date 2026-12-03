import { MapPinIcon, SaveIcon, SlidersHorizontalIcon } from "@animateicons/react/lucide";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { GlideSelect } from "@/components/ui/glide-select";
import { EXPO, Segmented } from "@/components/ui/motion-primitives";
import { SpringCheck } from "@/components/ui/spring-check";
import {
  useProfilePreferencesQuery,
  useUpdateProfilePreferencesMutation,
} from "@/hooks/use-profile";
import type { LocationStrictness, SkillMatchStrictness } from "@/types";

const PAKISTAN_CITIES = [
  "Lahore",
  "Islamabad",
  "Rawalpindi",
  "Karachi",
  "Faisalabad",
  "Multan",
  "Peshawar",
  "Sialkot",
  "Gujranwala",
  "Quetta",
  "Hyderabad",
  "Bahawalpur",
  "Abbottabad",
] as const;

const SCORE_PRESETS = [
  { label: "Aggressive (40%)", value: 40 },
  { label: "Balanced (60%)", value: 60 },
  { label: "Selective (80%)", value: 80 },
] as const;

const SKILL_HELPER: Record<SkillMatchStrictness, string> = {
  flexible: "Matches related stacks and transferable skills.",
  balanced: "Requires core skills while allowing minor gaps.",
  strict: "Penalizes missing required skills heavily.",
};

export function ProfilePreferencesCard() {
  const { data: prefs, isLoading, isError } = useProfilePreferencesQuery();
  const mutation = useUpdateProfilePreferencesMutation();

  const [baseCity, setBaseCity] = useState("Lahore");
  const [preferredCities, setPreferredCities] = useState<string[]>(["Lahore"]);
  const [openToAnywhereInPakistan, setOpenToAnywhereInPakistan] = useState(false);
  const [openToRemote, setOpenToRemote] = useState(true);
  const [minMatchScore, setMinMatchScore] = useState(60);
  const [skillMatchStrictness, setSkillMatchStrictness] =
    useState<SkillMatchStrictness>("balanced");
  const [locationStrictness, setLocationStrictness] = useState<LocationStrictness>("soft");

  useEffect(() => {
    if (!prefs) return;
    setBaseCity(prefs.baseCity);
    setPreferredCities(prefs.preferredCities);
    setOpenToAnywhereInPakistan(prefs.openToAnywhereInPakistan);
    setOpenToRemote(prefs.openToRemote);
    setMinMatchScore(prefs.minMatchScore ?? 60);
    setSkillMatchStrictness(prefs.skillMatchStrictness ?? "balanced");
    setLocationStrictness(prefs.locationStrictness ?? "soft");
  }, [prefs]);

  const isDirty = useMemo(() => {
    if (!prefs) return false;
    return (
      baseCity !== prefs.baseCity ||
      openToAnywhereInPakistan !== prefs.openToAnywhereInPakistan ||
      openToRemote !== prefs.openToRemote ||
      minMatchScore !== (prefs.minMatchScore ?? 60) ||
      skillMatchStrictness !== (prefs.skillMatchStrictness ?? "balanced") ||
      locationStrictness !== (prefs.locationStrictness ?? "soft") ||
      JSON.stringify([...preferredCities].sort()) !==
        JSON.stringify([...prefs.preferredCities].sort())
    );
  }, [
    prefs,
    baseCity,
    preferredCities,
    openToAnywhereInPakistan,
    openToRemote,
    minMatchScore,
    skillMatchStrictness,
    locationStrictness,
  ]);

  const handleDiscard = () => {
    if (!prefs) return;
    setBaseCity(prefs.baseCity);
    setPreferredCities(prefs.preferredCities);
    setOpenToAnywhereInPakistan(prefs.openToAnywhereInPakistan);
    setOpenToRemote(prefs.openToRemote);
    setMinMatchScore(prefs.minMatchScore ?? 60);
    setSkillMatchStrictness(prefs.skillMatchStrictness ?? "balanced");
    setLocationStrictness(prefs.locationStrictness ?? "soft");
  };

  const togglePreferredCity = (city: string) => {
    setPreferredCities((prev) =>
      prev.includes(city) ? prev.filter((c) => c !== city) : [...prev, city],
    );
  };

  const handleSave = () => {
    mutation.mutate(
      {
        baseCity: baseCity.trim() || "Lahore",
        preferredCities,
        openToAnywhereInPakistan,
        openToRemote,
        minMatchScore,
        skillMatchStrictness,
        locationStrictness,
      },
      {
        onSuccess: (updated) => {
          const count = updated.reevaluatedCount;
          toast.success(
            typeof count === "number"
              ? `Preferences saved · ${count} jobs re-evaluated`
              : "Preferences saved",
          );
        },
        onError: (err) => {
          toast.error(err instanceof Error ? err.message : "Failed to save preferences");
        },
      },
    );
  };

  if (isLoading) {
    return (
      <section className="cb-pane rounded-2xl p-6">
        <div className="h-5 w-56 animate-pulse rounded bg-muted" />
        <div className="mt-4 h-28 w-full animate-pulse rounded-lg bg-muted" />
      </section>
    );
  }

  if (isError) {
    return (
      <section className="cb-pane rounded-2xl p-6">
        <p className="text-sm text-destructive">Failed to load location &amp; matching preferences.</p>
      </section>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Pakistan Location & Relocation Preferences */}
        <section className="cb-pane rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-medium tracking-tight text-foreground flex items-center gap-2">
                <MapPinIcon size={16} color="currentColor" />
                Pakistan Location &amp; Relocation Preferences
              </h2>
              <p className="text-sm text-muted-foreground">
                Used by Gemini AI scoring to evaluate city fit, relocation, and remote eligibility.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={mutation.isPending}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5"
            >
              <SaveIcon size={14} color="currentColor" />
              {mutation.isPending ? "Saving..." : "Save Preferences"}
            </Button>
          </div>

          <div className="grid gap-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5 text-xs font-medium text-foreground">
                <span>Base City</span>
                <GlideSelect
                  ariaLabel="Base City"
                  value={baseCity}
                  onChange={(val) => setBaseCity(val)}
                  options={PAKISTAN_CITIES.map((city) => ({ value: city, label: city }))}
                />
              </div>

              <div className="flex flex-col justify-end gap-3 text-xs">
                <SpringCheck
                  label="Open to Remote roles"
                  checked={openToRemote}
                  onChange={setOpenToRemote}
                />
                <SpringCheck
                  label="Open to anywhere in Pakistan (Willing to relocate)"
                  checked={openToAnywhereInPakistan}
                  onChange={setOpenToAnywhereInPakistan}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <div className="space-y-0.5">
                <span className="text-xs font-medium text-foreground">Location Enforcement</span>
                <p className="text-[11px] text-muted-foreground">
                  Choose whether non-matching cities are strictly filtered or softly penalized.
                </p>
              </div>
              <Segmented<LocationStrictness>
                layoutId="location-strictness-pill"
                value={locationStrictness}
                onChange={setLocationStrictness}
                options={[
                  { value: "strict", label: "Strict city filter" },
                  { value: "soft", label: "Soft preference" },
                ]}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">Preferred Cities</span>
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {preferredCities.length} selected
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {PAKISTAN_CITIES.map((city) => {
                  const selected = preferredCities.includes(city);
                  return (
                    <button
                      key={city}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => togglePreferredCity(city)}
                      className={`inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Matching & Auto-Skip Criteria */}
        <section className="cb-pane rounded-2xl p-6 space-y-6">
          <div className="space-y-1">
            <h2 className="text-base font-medium tracking-tight text-foreground flex items-center gap-2">
              <SlidersHorizontalIcon size={16} color="currentColor" />
              Matching &amp; Auto-Skip Criteria
            </h2>
            <p className="text-sm text-muted-foreground">
              Control the minimum match threshold and how strictly Gemini evaluates skills.
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label htmlFor="min-match-slider" className="text-xs font-medium text-foreground">
                Minimum Match Score
              </label>
              <span className="font-mono text-sm font-semibold tabular-nums text-primary">
                {minMatchScore}%
              </span>
            </div>

            <input
              id="min-match-slider"
              type="range"
              min={25}
              max={95}
              step={1}
              value={minMatchScore}
              onChange={(e) => setMinMatchScore(Number(e.target.value))}
              className="w-full accent-primary cursor-pointer"
            />

            <div className="flex flex-wrap gap-2">
              {SCORE_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setMinMatchScore(preset.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    minMatchScore === preset.value
                      ? "border-primary bg-primary/15 text-foreground"
                      : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="space-y-0.5">
              <span className="text-xs font-medium text-foreground">Skill Strictness</span>
              <p className="text-[11px] text-muted-foreground">
                {SKILL_HELPER[skillMatchStrictness]}
              </p>
            </div>
            <Segmented<SkillMatchStrictness>
              layoutId="skill-strictness-pill"
              value={skillMatchStrictness}
              onChange={setSkillMatchStrictness}
              options={[
                { value: "flexible", label: "Flexible" },
                { value: "balanced", label: "Balanced" },
                { value: "strict", label: "Strict" },
              ]}
            />
          </div>
        </section>
      </div>

      {/* Rising Sticky Unsaved Changes Save/Discard Pill Bar */}
      <AnimatePresence>
        {isDirty && (
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ duration: 0.25, ease: EXPO }}
            className="fixed bottom-16 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-border bg-card/95 px-4 py-2 shadow-2xl backdrop-blur-xl lg:bottom-6"
          >
            <span className="text-xs font-medium text-foreground">Unsaved changes</span>
            <Button type="button" variant="ghost" size="sm" onClick={handleDiscard}>
              Discard
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={mutation.isPending}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-full"
            >
              <SaveIcon size={14} color="currentColor" />
              {mutation.isPending ? "Saving..." : "Save"}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
