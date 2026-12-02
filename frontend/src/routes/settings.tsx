import { createFileRoute } from "@tanstack/react-router";
import { ErrorComponent } from "@/components/layout/error-component";
import { PendingComponent } from "@/components/layout/pending-component";
import { SettingsPage } from "@/pages/settings-page";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
  pendingComponent: PendingComponent,
  errorComponent: ErrorComponent,
});
