import { SearchIcon } from "@animateicons/react/lucide";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useMemo, useRef, useState } from "react";
import Skeleton from "react-loading-skeleton";
import { useSaveChannelsMutation, useWhatsappView } from "@/hooks/use-whatsapp";
import { useI18n } from "@/i18n";
import { ChannelAvatar } from "./channel-avatar";

export function ActiveChannelsPanel() {
  const { savedChannels, savedJids, isLoading } = useWhatsappView();
  const saveMutation = useSaveChannelsMutation();
  const { t } = useI18n();
  const [filterText, setFilterText] = useState("");
  const parentRef = useRef<HTMLDivElement>(null);

  const filteredMonitored = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return savedChannels;
    return savedChannels.filter(
      (c) => c.name.toLowerCase().includes(q) || c.id.toLowerCase().includes(q),
    );
  }, [savedChannels, filterText]);

  const virtualizer = useVirtualizer({
    count: filteredMonitored.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 64,
    overscan: 5,
  });

  return (
    <div className="cb-pane rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold text-foreground text-sm">{t.whatsapp.channelsTitle}</h2>
          <span className="rounded-full bg-success/15 border border-success/20 px-2.5 py-0.5 text-xs font-medium text-success">
            {savedChannels.length} Active
          </span>
        </div>

        {savedChannels.length > 6 && (
          <div className="relative w-48">
            <span className="pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground">
              <SearchIcon size={12} color="currentColor" />
            </span>
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter monitored..."
              className="w-full rounded-lg border border-border bg-background ps-7 pe-2.5 py-1 text-xs text-foreground outline-none focus:border-ring"
            />
          </div>
        )}
      </div>

      {isLoading ? (
        <Skeleton count={2} height={52} className="rounded-xl mb-2" />
      ) : savedChannels.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
          No channels active yet. Select channels below and click{" "}
          <span className="font-semibold text-foreground">Add Selected</span>.
        </div>
      ) : filteredMonitored.length === 0 ? (
        <p className="py-4 text-center text-xs text-muted-foreground">
          No monitored channels match your filter.
        </p>
      ) : (
        <div
          ref={parentRef}
          data-lenis-prevent
          className="max-h-[260px] overflow-y-auto overscroll-contain pe-1"
        >
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const channel = filteredMonitored[virtualRow.index]!;
              return (
                <div
                  key={channel.id}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                  className="pb-2"
                >
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-success/30 bg-muted/60 p-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ChannelAvatar channel={channel} tone="saved" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground truncate">
                          {channel.name}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          {channel.type}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={saveMutation.isPending}
                      onClick={() =>
                        saveMutation.mutate(savedJids.filter((jid) => jid !== channel.id))
                      }
                      className="text-xs text-destructive hover:text-destructive/80 px-2 py-1 rounded hover:bg-destructive/10 transition cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
