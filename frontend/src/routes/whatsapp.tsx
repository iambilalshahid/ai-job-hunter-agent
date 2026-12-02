import {createFileRoute} from "@tanstack/react-router";
import {ErrorComponent} from "@/components/layout/error-component";
import {PendingComponent} from "@/components/layout/pending-component";
import {whatsappStatusOptions} from "@/lib/query-options";
import {WhatsAppPage} from "@/pages/whatsapp-page";

export const Route = createFileRoute("/whatsapp")({
  loader: ({context}) => context.queryClient.ensureQueryData(whatsappStatusOptions),
  component: WhatsAppPage,
  pendingComponent: PendingComponent,
  errorComponent: ErrorComponent,
});
