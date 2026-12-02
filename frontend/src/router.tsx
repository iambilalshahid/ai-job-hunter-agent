import {createRouter} from "@tanstack/react-router";
import {ErrorComponent} from "@/components/layout/error-component";
import {PendingComponent} from "@/components/layout/pending-component";
import {createQueryClient} from "@/lib/query-client";
import type {RouterContext} from "@/types";
import {routeTree} from "./routeTree.gen";

export type {RouterContext} from "@/types";

export const queryClient = createQueryClient();

export const router = createRouter({
  routeTree,
  context: {queryClient} satisfies RouterContext,
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  defaultPendingMs: 150,
  defaultPendingMinMs: 300,
  defaultPendingComponent: PendingComponent,
  defaultErrorComponent: ErrorComponent,
  scrollRestoration: true,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
