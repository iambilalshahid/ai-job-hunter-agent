import {StrictMode} from "react";
import {createRoot} from "react-dom/client";
import {QueryClientProvider} from "@tanstack/react-query";
import {RouterProvider} from "@tanstack/react-router";
import "@fontsource/noto-sans-jp/400.css";
import "@fontsource/noto-sans-jp/500.css";
import "@fontsource/noto-sans-jp/600.css";
import "@fontsource/noto-sans-jp/700.css";
import "@fontsource/noto-sans-arabic/400.css";
import "@fontsource/noto-sans-arabic/500.css";
import "@fontsource/noto-sans-arabic/600.css";
import "@fontsource/noto-sans-arabic/700.css";
import "@fontsource/tenor-sans/400.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/700.css";
import {hydrateUiState, startUiPersistenceBridge} from "./idb/persistence";
import {setUnauthorizedHandler} from "./lib/api";
import {hydrateTheme} from "./lib/theme";
import {queryClient, router} from "./router";
import "react-loading-skeleton/dist/skeleton.css";
import "./index.css";

// Any expired session clears cached data and returns to the login screen.
setUnauthorizedHandler(() => {
  queryClient.clear();
  const current = router.state.location.href;
  if (current.startsWith("/login") || current.startsWith("/register")) return;
  void router.navigate({to: "/login", search: {redirect: current}});
});

async function bootstrap() {
  await Promise.all([
    hydrateTheme().catch((error) => {
      console.error("Failed to hydrate theme", error);
    }),
    hydrateUiState().catch((error) => {
      console.error("Failed to hydrate UI preferences", error);
    }),
  ]);

  try {
    startUiPersistenceBridge();
  } catch (error) {
    console.error("Failed to start UI persistence bridge", error);
  }

  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      void navigator.serviceWorker.register("/sw.js");
    });
  }

  // Back/forward cache can restore a signed-out screen; re-run loaders to guard it.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) void router.invalidate();
  });

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}

void bootstrap();
