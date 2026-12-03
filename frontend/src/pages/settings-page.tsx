import { useQuery } from "@tanstack/react-query";
import { LockIcon, MoonIcon, SunIcon } from "@animateicons/react/lucide";
import { useState, type FormEvent } from "react";
import { toast } from "@/lib/toast";
import { ProfilePreferencesCard } from "@/components/settings/profile-preferences-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RiseTitle, Segmented } from "@/components/ui/motion-primitives";
import { useChangePasswordMutation } from "@/hooks/use-auth";
import { useWhatsappStatusQuery } from "@/hooks/use-whatsapp";
import { healthOptions } from "@/lib/query-options";
import { useTheme, type PaletteMode, type ThemeMode } from "@/lib/theme";

const PALETTES: { id: PaletteMode; label: string; swatch: string }[] = [
  { id: "mono", label: "Mono", swatch: "bg-blue-500" },
  { id: "pastel", label: "Pastel", swatch: "bg-violet-500" },
  { id: "ocean", label: "Ocean", swatch: "bg-sky-500" },
  { id: "sage", label: "Sage", swatch: "bg-emerald-500" },
];

export function SettingsPage() {
  const { theme, palette, setTheme, setPalette } = useTheme();
  const health = useQuery(healthOptions);
  const worker = useWhatsappStatusQuery();

  const apiLive = !health.isPending && !health.isError && health.data?.status === "ok";
  const workerLive = !worker.isPending && !worker.isError && Boolean(worker.data?.connected);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <RiseTitle text="Settings" className="text-2xl font-semibold text-foreground" />
        <p className="text-sm text-muted-foreground">
          Manage appearance, accent palette, and Pakistan job location preferences.
        </p>
      </div>

      <section className="cb-pane rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-medium tracking-tight text-foreground">Appearance</h2>
            <p className="text-sm text-muted-foreground">
              Choose between warm alabaster light mode and deep obsidian dark mode.
            </p>
          </div>

          <Segmented<ThemeMode>
            layoutId="settings-theme-pill"
            value={theme}
            onChange={(next) => void setTheme(next)}
            options={[
              { value: "light", label: "Light", icon: <SunIcon size={14} color="currentColor" /> },
              { value: "dark", label: "Dark", icon: <MoonIcon size={14} color="currentColor" /> },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <span className="text-xs font-medium text-muted-foreground">Accent Palette</span>
          <div className="flex flex-wrap items-center gap-2">
            {PALETTES.map((p) => {
              const active = palette === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void setPalette(p.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <span className={`size-2.5 rounded-full ${p.swatch}`} aria-hidden="true" />
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <ProfilePreferencesCard />

      <ChangePasswordCard />

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <div className="inline-flex items-center gap-4 rounded-full border border-border bg-card px-4 py-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`size-2 rounded-full ${
                health.isPending ? "bg-muted-foreground" : apiLive ? "bg-success" : "bg-destructive"
              }`}
              aria-hidden="true"
            />
            Backend {health.isPending ? "Checking..." : apiLive ? "Live" : "Offline"}
          </span>
          <span className="h-3 w-px bg-border" aria-hidden="true" />
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`size-2 rounded-full ${
                worker.isPending
                  ? "bg-muted-foreground"
                  : workerLive
                    ? "bg-success"
                    : "bg-warning"
              }`}
              aria-hidden="true"
            />
            WhatsApp{" "}
            {worker.isPending ? "Checking..." : workerLive ? "Connected" : "Disconnected"}
          </span>
        </div>
      </div>
    </div>
  );
}

function ChangePasswordCard() {
  const mutation = useChangePasswordMutation();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    mutation.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          toast.success("Password updated");
          setCurrentPassword("");
          setNewPassword("");
        },
        onError: (err) => {
          toast.error(err instanceof Error ? err.message : "Failed to update password");
        },
      },
    );
  };

  return (
    <section className="cb-pane rounded-2xl p-6 space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-medium tracking-tight text-foreground flex items-center gap-2">
          <LockIcon size={16} color="currentColor" />
          Change Password
        </h2>
        <p className="text-sm text-muted-foreground">Update your workspace sign-in password.</p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <Input
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder="Current password"
          className="text-xs"
        />
        <Input
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password (min 6 chars)"
          className="text-xs"
        />
        <div className="sm:col-span-2 flex justify-end">
          <Button type="submit" size="sm" disabled={mutation.isPending || !currentPassword || !newPassword}>
            {mutation.isPending ? "Updating..." : "Update Password"}
          </Button>
        </div>
      </form>
    </section>
  );
}
