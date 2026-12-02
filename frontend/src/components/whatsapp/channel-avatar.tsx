import { useEffect, useRef, useState } from "react";
import type { WhatsAppChannel } from "@/types";

export function ChannelAvatar({
  channel,
  tone = "saved",
}: {
  channel: WhatsAppChannel;
  tone?: "saved" | "draft";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "80px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  const showImage = Boolean(channel.avatar) && visible && !errored;

  return (
    <div ref={ref} className="size-8 shrink-0">
      {showImage ? (
        <img
          src={channel.avatar!}
          alt={channel.name}
          className="size-8 rounded-full object-cover border border-border"
          onError={() => setErrored(true)}
        />
      ) : (
        <div
          className={`flex size-8 items-center justify-center rounded-full text-xs font-bold ${
            tone === "saved" ? "bg-success/10 text-success" : "bg-muted text-foreground"
          }`}
        >
          {channel.name.slice(0, 2).toUpperCase()}
        </div>
      )}
    </div>
  );
}
