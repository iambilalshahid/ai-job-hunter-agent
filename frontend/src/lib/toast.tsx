import { Store, useStore } from "@tanstack/react-store";
import SwipeToast from "@/components/react-bits/swipe-toast";

export type ToastTone = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  title: string;
  tone: ToastTone;
}

const toastStore = new Store<ToastItem[]>([]);

function pushToast(title: string, tone: ToastTone) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  toastStore.setState((prev) => [...prev.slice(-3), { id, title, tone }]);
}

export const toast = {
  success: (title: string) => pushToast(title, "success"),
  error: (title: string) => pushToast(title, "error"),
  info: (title: string) => pushToast(title, "info"),
};

const FUSE_COLOR: Record<ToastTone, string> = {
  success: "#10b981",
  error: "#ef4444",
  info: "#3b82f6",
};

export function SwipeToaster() {
  const items = useStore(toastStore, (s) => s);

  if (items.length === 0) return null;

  return (
    <div className="pointer-events-none fixed end-6 bottom-6 z-[9999] flex flex-col items-end gap-2">
      {items.map((item) => (
        <div key={item.id} className="pointer-events-auto">
          <SwipeToast
            inline
            title={item.title}
            fuseColor={FUSE_COLOR[item.tone]}
            duration={3500}
            closeButton
            onClose={() =>
              toastStore.setState((prev) => prev.filter((t) => t.id !== item.id))
            }
          />
        </div>
      ))}
    </div>
  );
}
