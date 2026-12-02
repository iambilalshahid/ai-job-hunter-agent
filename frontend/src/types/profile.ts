export type SkillMatchStrictness = "flexible" | "balanced" | "strict";
export type LocationStrictness = "strict" | "soft";

export interface ProfilePreferences {
  extractedSkills: string[];
  yearsOfExperience: number | null;
  primaryRole: string | null;
  resumeSummary: string | null;
  baseCity: string;
  preferredCities: string[];
  openToAnywhereInPakistan: boolean;
  openToRemote: boolean;
  minMatchScore?: number;
  skillMatchStrictness?: SkillMatchStrictness;
  locationStrictness?: LocationStrictness;
  reevaluatedCount?: number;
}

export interface UpdateProfilePreferencesInput {
  extractedSkills?: string[];
  baseCity?: string;
  preferredCities?: string[];
  openToAnywhereInPakistan?: boolean;
  openToRemote?: boolean;
  minMatchScore?: number;
  skillMatchStrictness?: SkillMatchStrictness;
  locationStrictness?: LocationStrictness;
}
