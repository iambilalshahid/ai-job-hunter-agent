import {useEffect} from "react";
import {createRootRouteWithContext, Outlet} from "@tanstack/react-router";
import Lenis from "lenis";
import {Direction} from "radix-ui";
import {SkeletonTheme} from "react-loading-skeleton";
import {Toaster} from "sonner";
import {NotFound} from "@/components/layout/not-found";
import {Header} from "@/components/layout/header";
import {AmbientBackground} from "@/components/ui/spaceship";
import {TooltipProvider} from "@/components/ui/tooltip";
import {useI18n} from "@/i18n";
import {useTheme} from "@/lib/theme";
import type {RouterContext} from "@/types";

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFound,
});

function RootLayout() {
  const {dir} = useI18n();
  const {theme} = useTheme();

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
          <div className="relative min-h-screen bg-background text-foreground flex flex-col font-sans antialiased selection:bg-primary/20 selection:text-primary">
            <AmbientBackground />
            <Header />
            <main className="flex-1 mx-auto w-full max-w-7xl p-6 pb-20 lg:p-8 lg:ps-20 lg:pb-8">
              <Outlet />
            </main>
            <Toaster theme={theme} position="bottom-right" richColors />
          </div>
        </TooltipProvider>
      </Direction.DirectionProvider>
    </SkeletonTheme>
  );
}
