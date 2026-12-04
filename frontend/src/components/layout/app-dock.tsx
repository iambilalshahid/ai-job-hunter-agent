import {
  BriefcaseIcon,
  FileTextIcon,
  LayersIcon,
  LogOutIcon,
  MoonIcon,
  SendIcon,
  SettingsIcon,
  SunIcon,
} from "@animateicons/react/lucide";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { LiquidNavbar, type LiquidNavItem } from "@/components/ui/liquid-glass-navbar";
import { useLogoutMutation } from "@/hooks/use-auth";
import { useI18n } from "@/i18n";
import { useTheme } from "@/lib/theme";

const ROUTES = ["/", "/applications", "/whatsapp", "/resumes", "/settings"] as const;
// Action items sit after the route items; their indexes must follow ROUTES.
const THEME_INDEX = ROUTES.length;
const SIGN_OUT_INDEX = ROUTES.length + 1;

export function AppDock() {
  const { t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const logoutMutation = useLogoutMutation();

  const activeIndex = ROUTES.findIndex((to) =>
    to === "/" ? pathname === "/" : pathname.startsWith(to),
  );

  const items: LiquidNavItem[] = [
    { label: t.nav.jobs, icon: <BriefcaseIcon size={17} color="currentColor" />, fx: "glow" },
    { label: t.nav.applications, icon: <SendIcon size={17} color="currentColor" />, fx: "plane" },
    { label: t.nav.whatsapp, icon: <LayersIcon size={17} color="currentColor" />, fx: "drop" },
    { label: t.nav.resumes, icon: <FileTextIcon size={17} color="currentColor" />, fx: "wave" },
    { label: "Settings", icon: <SettingsIcon size={17} color="currentColor" />, fx: "spin" },
    {
      label: theme === "dark" ? "Light" : "Dark",
      icon:
        theme === "dark" ? (
          <SunIcon size={17} color="currentColor" />
        ) : (
          <MoonIcon size={17} color="currentColor" />
        ),
      fx: "pop",
    },
    { label: t.nav.signOut, icon: <LogOutIcon size={17} color="currentColor" />, fx: "pop" },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 font-sans">
      <div className="pointer-events-auto">
        <LiquidNavbar
          items={items}
          active={activeIndex >= 0 ? activeIndex : 0}
          tone={theme}
          compact={false}
          onChange={(index) => {
            if (index === THEME_INDEX) {
              toggleTheme();
              return;
            }
            if (index === SIGN_OUT_INDEX) {
              if (logoutMutation.isPending) return;
              logoutMutation.mutate(undefined, {
                onSuccess: () => void navigate({ to: "/login" }),
              });
              return;
            }
            const to = ROUTES[index];
            if (to) void navigate({ to });
          }}
          className={[
            "font-sans",
            // non-active items: label hide (visually hidden, accessibility ke liye text rehta hai)
            "[&_.nimbus-item:not([aria-current='page'])_.nimbus-label]:absolute",
            "[&_.nimbus-item:not([aria-current='page'])_.nimbus-label]:h-px",
            "[&_.nimbus-item:not([aria-current='page'])_.nimbus-label]:w-px",
            "[&_.nimbus-item:not([aria-current='page'])_.nimbus-label]:overflow-hidden",
            "[&_.nimbus-item:not([aria-current='page'])_.nimbus-label]:[clip:rect(0_0_0_0)]",
            // non-active items: padding kam taake sirf icon wala compact circle bane
            "[&_.nimbus-item:not([aria-current='page'])]:px-[13px]",
          ].join(" ")}
        />
      </div>
    </div>
  );
}