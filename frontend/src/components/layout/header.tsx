import { useIconHover } from "@animateicons/react";
import {
  BotIcon,
  BriefcaseIcon,
  FileTextIcon,
  LayersIcon,
  LogOutIcon,
  MoonIcon,
  SendIcon,
  SettingsIcon,
  SunIcon,
} from "@animateicons/react/lucide";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { motion } from "motion/react";
import RubberSegment from "@/components/react-bits/rubber-segment";
import { Odometer } from "@/components/ui/motion-primitives";
import { useLogoutMutation, useMeQuery } from "@/hooks/use-auth";
import { useJobsQuery } from "@/hooks/use-jobs";
import { useI18n } from "@/i18n";
import { useTheme } from "@/lib/theme";

const TOP_NAV = [
  { to: "/", labelKey: "jobs" as const, Icon: BriefcaseIcon },
  { to: "/applications", labelKey: "applications" as const, Icon: SendIcon },
  { to: "/whatsapp", labelKey: "whatsapp" as const, Icon: LayersIcon },
  { to: "/resumes", labelKey: "resumes" as const, Icon: FileTextIcon },
] as const;

function NavTab({
  to,
  label,
  Icon,
  isActive,
  layoutId,
  compact = false,
}: {
  to: string;
  label: string;
  Icon: typeof BriefcaseIcon;
  isActive: boolean;
  layoutId: string;
  compact?: boolean;
}) {
  const { ref, triggerProps } = useIconHover();
  return (
    <Link
      to={to}
      preload="intent"
      aria-label={label}
      {...triggerProps}
      className={`relative flex items-center gap-1.5 rounded-full ${
        compact ? "px-2.5 py-1.5 text-[11px]" : "px-3.5 py-1.5 text-xs"
      } font-medium transition-colors ${
        isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {isActive && (
        <motion.span
          layoutId={layoutId}
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
          className="absolute inset-0 rounded-full bg-card border border-border shadow-2xs"
        />
      )}
      <span className="relative z-10 flex items-center">
        <Icon ref={ref} size={16} color="currentColor" />
      </span>
      <span className={`relative z-10 ${compact ? "hidden sm:inline" : ""}`}>{label}</span>
    </Link>
  );
}

export function Header() {
  const { t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: pendingJobs = [] } = useJobsQuery("PENDING");
  const { data: user } = useMeQuery();
  const logoutMutation = useLogoutMutation();

  const brandHover = useIconHover();
  const settingsDockHover = useIconHover();
  const themeDockHover = useIconHover();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#120b2e]/55 px-4 py-2.5 backdrop-blur-2xl sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 shrink-0" {...brandHover.triggerProps}>
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <BotIcon ref={brandHover.ref} size={18} color="currentColor" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-foreground">{t.app.title}</h1>
              <p className="hidden text-[11px] text-muted-foreground sm:block">{t.app.subtitle}</p>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center">
            <RubberSegment
              aria-label="Primary navigation"
              value={
                TOP_NAV.find((n) => (n.to === "/" ? pathname === "/" : pathname.startsWith(n.to)))
                  ?.to ?? "/"
              }
              onChange={(to) => void navigate({ to })}
              items={TOP_NAV.map(({ to, labelKey, Icon }) => ({
                value: to,
                label: t.nav[labelKey],
                icon: <Icon size={15} color="currentColor" />,
              }))}
              trackColor="transparent"
              thumbColor="var(--primary)"
              textColor="var(--foreground)"
              activeTextColor="var(--primary-foreground)"
              size="sm"
              radius={999}
              inset={3}
              equalSlots={false}
              className="font-serif border border-white/15 bg-white/10 backdrop-blur-xl shadow-lg py-2 justify-items items-center text-center"
            />
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs">
              <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
              <span className="text-muted-foreground hidden sm:inline">Pending</span>
              <Odometer value={pendingJobs.length} />
            </div>

            {user && (
              <button
                type="button"
                aria-label="Sign out"
                disabled={logoutMutation.isPending}
                onClick={() =>
                  logoutMutation.mutate(undefined, {
                    onSuccess: () => void navigate({ to: "/login" }),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <span className="hidden sm:inline font-medium text-foreground">{user.username}</span>
                <LogOutIcon size={14} color="currentColor" />
              </button>
            )}

            <button
              type="button"
              aria-label="Toggle theme"
              onClick={(e) => void toggleTheme(e.currentTarget)}
              className="inline-flex lg:hidden size-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              {theme === "dark" ? (
                <SunIcon size={16} color="currentColor" />
              ) : (
                <MoonIcon size={16} color="currentColor" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Desktop Left Floating Pill Dock */}
      <aside className="fixed start-4 top-1/2 z-40 hidden -translate-y-1/2 lg:flex flex-col items-center gap-2 rounded-full border border-white/10 bg-zinc-900/90 p-1.5 text-zinc-100 shadow-xl backdrop-blur-xl">
        <Link
          to="/settings"
          aria-label="Settings"
          {...settingsDockHover.triggerProps}
          className="flex size-9 items-center justify-center rounded-full hover:bg-white/10 transition-colors"
        >
          <SettingsIcon ref={settingsDockHover.ref} size={18} color="currentColor" />
        </Link>
        <button
          type="button"
          aria-label="Toggle theme"
          {...themeDockHover.triggerProps}
          onClick={(e) => void toggleTheme(e.currentTarget)}
          className="flex size-9 items-center justify-center rounded-full hover:bg-white/10 transition-colors cursor-pointer"
        >
          {theme === "dark" ? (
            <SunIcon ref={themeDockHover.ref} size={18} color="currentColor" />
          ) : (
            <MoonIcon ref={themeDockHover.ref} size={18} color="currentColor" />
          )}
        </button>
      </aside>

      {/* Mobile Floating Bottom Pill Bar (< 1024px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-border bg-background/90 p-1.5 shadow-xl backdrop-blur-xl lg:hidden max-w-[calc(100vw-1.5rem)]"
      >
        {[...TOP_NAV, { to: "/settings" as const, labelKey: "settings" as const, Icon: SettingsIcon }].map(
          ({ to, labelKey, Icon }) => {
            const isActive = to === "/" ? pathname === "/" : pathname.startsWith(to);
            return (
              <NavTab
                key={to}
                to={to}
                label={t.nav[labelKey]}
                Icon={Icon}
                isActive={isActive}
                layoutId="mobile-nav-pill"
                compact
              />
            );
          },
        )}
      </nav>
    </>
  );
}
