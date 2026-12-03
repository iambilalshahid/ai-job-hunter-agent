import { useEffect } from "react";
import { createRootRouteWithContext, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import Lenis from "lenis";
import { Direction } from "radix-ui";
import { SkeletonTheme } from "react-loading-skeleton";
import { SwipeToaster } from "@/lib/toast";
import { NotFound } from "@/components/layout/not-found";
import { AppDock } from "@/components/layout/app-dock";
// import { Header } from "@/components/layout/header";
import GradientWaves from "@/components/react-bits/gradient-waves";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useMeQuery } from "@/hooks/use-auth";
import { useI18n } from "@/i18n";
import type { RouterContext } from "@/types";

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFound,
});

const AUTH_GUARD_ENABLED = import.meta.env.VITE_AUTH_GUARD !== "false";

function RootLayout() {
  const { dir } = useI18n();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isAuthRoute = pathname === "/login" || pathname === "/register";
  const meQuery = useMeQuery();

  useEffect(() => {
    if (!AUTH_GUARD_ENABLED) return;
    if (meQuery.isPending) return;
    if (!meQuery.data && !isAuthRoute) {
      void navigate({ to: "/login", search: { redirect: pathname }, replace: true });
    } else if (meQuery.data && isAuthRoute) {
      void navigate({ to: "/", replace: true });
    }
  }, [meQuery.isPending, meQuery.data, isAuthRoute, pathname, navigate]);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  return (
    <SkeletonTheme baseColor="var(--muted)" highlightColor="var(--accent)">
      <Direction.DirectionProvider dir={dir}>
        <TooltipProvider>
          {isAuthRoute ? (
            <>
              <Outlet />
              <SwipeToaster />
            </>
          ) : (
            <div className="relative min-h-screen bg-[#120b2e] text-foreground flex flex-col font-sans antialiased selection:bg-primary/20 selection:text-primary">
              <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
                <GradientWaves
                  horizonColor="#5227FF"
                  waveColor="#FF9FFC"
                  crestColor="#FFFFFF"
                  speed={0.4}
                  amplitude={2.5}
                  relief={1}
                  lightAngle={120}
                  mouseInteraction
                  swellOnClick
                  lightMode={false}
                  waveScale={0.6}
                  waveRatio={0.9}
                  swell={35}
                  turbulence={20}
                  tilt={64}
                  zoom={1}
                  height={5.5}
                  fogDepth={15}
                  sheen={0}
                  brightness={1}
                  opacity={0.75}
                  grain={0.2}
                  quality="medium"
                  intro
                  parallaxStrength={0.5}
                  mouseStrength={0.6}
                  paused={false}
                />
                <div className="absolute inset-0 bg-background/40 backdrop-blur-2xl" />
              </div>
              <div className="relative z-10 flex min-h-screen flex-col">
                {/* <Header /> */}
                <main className="flex-1 mx-auto w-full max-w-7xl p-6 pb-28 lg:p-8 lg:pb-28">
                  <Outlet />
                </main>
                <AppDock />
              </div>
              <SwipeToaster />
            </div>
          )}
        </TooltipProvider>
      </Direction.DirectionProvider>
    </SkeletonTheme>
  );
}
