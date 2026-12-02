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
import {hydrateTheme} from "./lib/theme";
import {queryClient, router} from "./router";
import "react-loading-skeleton/dist/skeleton.css";
import "./index.css";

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

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}

void bootstrap();
