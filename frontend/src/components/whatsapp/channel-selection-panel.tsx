import { RefreshCwIcon, SearchIcon } from "@animateicons/react/lucide";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useMemo, useRef, useState } from "react";
import Skeleton from "react-loading-skeleton";
import { Segmented } from "@/components/ui/motion-primitives";
import {
  useAddChannelByLinkMutation,
  useRefreshChannelsMutation,
  useSaveChannelsMutation,
  useWhatsappView,
} from "@/hooks/use-whatsapp";
import { ChannelAvatar } from "./channel-avatar";

type ChannelFilter = "all" | "channel" | "group";

export function ChannelSelectionPanel() {
  const {
    channels,
    savedJids,
    isLoading,
    isError,
    channelInput,
    setChannelInput,
  } = useWhatsappView();

  const [filter, setFilter] = useState<ChannelFilter>("all");
  const [search, setSearch] = useState("");
  const [draftSelected, setDraftSelected] = useState<string[]>([]);
  const parentRef = useRef<HTMLDivElement>(null);

  const refreshMutation = useRefreshChannelsMutation();
  const addLinkMutation = useAddChannelByLinkMutation();
  const saveMutation = useSaveChannelsMutation();

  // Strict separation: exclude any channel already in savedJids
  const unmonitoredChannels = useMemo(
    () => channels.filter((c) => !savedJids.includes(c.id)),
    [channels, savedJids],
  );

  const isChannelItem = (c: (typeof channels)[number]) =>
    c.type?.toLowerCase() === "channel" || c.id.endsWith("@newsletter");

  const channelCount = useMemo(
    () => unmonitoredChannels.filter(isChannelItem).length,
    [unmonitoredChannels],
  );
  const groupCount = unmonitoredChannels.length - channelCount;

  const filteredChannels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unmonitoredChannels.filter((c) => {
      if (filter === "channel" && !isChannelItem(c)) return false;
      if (filter === "group" && isChannelItem(c)) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [unmonitoredChannels, filter, search]);

  const toggleDraft = (id: string) => {
    setDraftSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const allFilteredSelected =
    filteredChannels.length > 0 &&
    filteredChannels.every((c) => draftSelected.includes(c.id));

  const handleToggleSelectFiltered = () => {
    const filteredIds = filteredChannels.map((c) => c.id);
    if (allFilteredSelected) {
      setDraftSelected((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setDraftSelected((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const handleAddSelected = () => {
    if (draftSelected.length === 0) return;
    const merged = Array.from(new Set([...savedJids, ...draftSelected]));
    saveMutation.mutate(merged, {
      onSuccess: () => setDraftSelected([]),
    });
  };

  const virtualizer = useVirtualizer({
    count: filteredChannels.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 64,
    overscan: 6,
  });

  return (
    <div className="cb-pane rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="font-semibold text-foreground text-sm">
            Discovered Channels &amp; Groups
          </h2>
          {filteredChannels.length > 0 && (
            <button
              type="button"
              onClick={handleToggleSelectFiltered}
              className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-4 cursor-pointer"
            >
              {allFilteredSelected ? "Deselect All" : "Select All"}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={refreshMutation.isPending || isError}
            onClick={() => refreshMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted px-3 py-1.5 text-xs text-foreground hover:bg-muted/80 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCwIcon size={12} color="currentColor" />
            {refreshMutation.isPending ? "Scanning..." : "Scan"}
          </button>
          <button
            type="button"
            disabled={saveMutation.isPending || isError || draftSelected.length === 0}
            onClick={handleAddSelected}
            className="rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition cursor-pointer disabled:opacity-50"
          >
            {saveMutation.isPending
              ? "Adding..."
              : `Add Selected (${draftSelected.length})`}
          </button>
        </div>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (channelInput.trim()) addLinkMutation.mutate(channelInput.trim());
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={channelInput}
          onChange={(event) => setChannelInput(event.target.value)}
          placeholder="Paste WhatsApp channel link (https://whatsapp.com/channel/...) or ID"
          className="flex-1 rounded-lg border border-white/15 bg-card/45 px-3.5 py-2 text-xs text-foreground backdrop-blur-xl outline-none focus:border-ring transition-colors"
        />
        <button
          type="submit"
          disabled={addLinkMutation.isPending || !channelInput.trim()}
          className="rounded-lg border border-border bg-muted px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted/80 disabled:opacity-50 cursor-pointer"
        >
          {addLinkMutation.isPending ? "Adding..." : "Add"}
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<ChannelFilter>
          layoutId="whatsapp-channel-filter"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `All (${unmonitoredChannels.length})` },
            { value: "channel", label: `Channels (${channelCount})` },
            { value: "group", label: `Groups (${groupCount})` },
          ]}
        />

        <div className="relative flex-1 min-w-[200px]">
          <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            <SearchIcon size={14} color="currentColor" />
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search discovered channels or groups by name..."
            className="w-full rounded-lg border border-white/15 bg-card/45 ps-8 pe-3 py-1.5 text-xs text-foreground backdrop-blur-xl outline-none focus:border-ring transition-colors"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton count={4} height={52} className="rounded-xl mb-2" />
        </div>
      ) : !filteredChannels.length ? (
        <p className="text-xs text-muted-foreground text-center py-6">
          {unmonitoredChannels.length
            ? "No channels match your current filter or search."
            : "All discovered channels are already monitored, or none discovered yet."}
        </p>
      ) : (
        <div
          ref={parentRef}
          data-lenis-prevent
          className="h-[400px] overflow-y-auto overscroll-contain pe-2"
        >
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => {
              const channel = filteredChannels[virtualRow.index]!;
              const checked = draftSelected.includes(channel.id);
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
                  <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/60 p-3 text-sm cursor-pointer hover:border-primary/40 transition">
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDraft(channel.id)}
                        className="accent-primary h-4 w-4 rounded cursor-pointer"
                      />
                      <ChannelAvatar channel={channel} tone="draft" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground truncate">
                          {channel.name}
                        </div>
                        <div className="font-mono text-[10px] text-muted-foreground truncate">
                          {channel.id}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="rounded bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                        {channel.type}
                      </span>
                    </div>
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
