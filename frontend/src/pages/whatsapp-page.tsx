import { ActiveChannelsPanel } from "@/components/whatsapp/active-channels-panel";
import { ChannelSelectionPanel } from "@/components/whatsapp/channel-selection-panel";
import { ConnectionPanel } from "@/components/whatsapp/connection-panel";
import { RiseTitle } from "@/components/ui/motion-primitives";

export function WhatsAppPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <RiseTitle text="WhatsApp" className="text-2xl font-semibold text-foreground" />
        <p className="text-sm text-muted-foreground">
          Connect your WhatsApp session and choose which channels or groups feed the job pipeline.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5">
          <ConnectionPanel />
        </div>
        <div className="lg:col-span-7">
          <ActiveChannelsPanel />
        </div>
        <div className="lg:col-span-12 w-full">
          <ChannelSelectionPanel />
        </div>
      </div>
    </div>
  );
}
