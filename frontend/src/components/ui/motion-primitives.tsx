import { Dialog as DialogPrimitive } from "radix-ui";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export const EXPO = [0.16, 1, 0.3, 1] as const;

export function RiseTitle({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const words = text.split(" ");
  return (
    <h1 className={`flex flex-wrap gap-x-[0.28em] tracking-tight ${className}`}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="inline-block overflow-hidden">
          <motion.span
            initial={{ y: "105%", opacity: 0 }}
            animate={{ y: "0%", opacity: 1 }}
            transition={{ duration: 0.55, delay: idx * 0.04, ease: EXPO }}
            className="inline-block"
          >
            {word}
          </motion.span>
        </span>
      ))}
    </h1>
  );
}

export function Count({ value, suffix = "" }: { value: number; suffix?: string }) {
  const mv = useMotionValue(0);
  const rounded = useTransform(mv, (v) => `${Math.round(v)}${suffix}`);
  const [display, setDisplay] = useState(`${value}${suffix}`);

  useEffect(() => {
    const controls = animate(mv, value, { duration: 0.65, ease: EXPO });
    const unsub = rounded.on("change", (v) => setDisplay(v));
    return () => {
      controls.stop();
      unsub();
    };
  }, [value, mv, rounded]);

  return <span className="font-mono tabular-nums">{display}</span>;
}

export function Odometer({ value }: { value: number }) {
  return (
    <motion.span
      key={value}
      initial={{ y: -8, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className="inline-block font-mono tabular-nums"
    >
      {value}
    </motion.span>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  layoutId = "segmented-pill",
}: {
  options: { value: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  layoutId?: string;
}) {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                className="absolute inset-0 rounded-lg bg-card border border-border shadow-2xs"
              />
            )}
            {opt.icon && <span className="relative z-10">{opt.icon}</span>}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ScoreGauge({ score }: { score: number | null }) {
  const pct = score !== null ? Math.max(0, Math.min(100, score)) : 0;
  const r = 34;
  const circ = Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const tone =
    score === null
      ? "text-muted-foreground"
      : pct >= 60
        ? "text-success"
        : pct >= 40
          ? "text-warning"
          : "text-destructive";

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg width="84" height="50" viewBox="0 0 84 50" aria-hidden="true">
        <path
          d="M 8 44 A 34 34 0 0 1 76 44"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          className="text-muted"
        />
        <motion.path
          d="M 8 44 A 34 34 0 0 1 76 44"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.75, ease: EXPO }}
          className={tone}
        />
      </svg>
      <span className="-mt-4 font-mono text-sm font-bold tabular-nums text-foreground">
        {score !== null ? `${score}%` : "—"}
      </span>
    </div>
  );
}

export function FloatingSheet({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/25 backdrop-blur-xs" />
        <DialogPrimitive.Content className="fixed inset-y-3 end-3 z-50 flex w-[calc(100%-1.5rem)] max-w-lg flex-col rounded-[28px] border border-border bg-background/95 p-6 shadow-2xl backdrop-blur-xl outline-none">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <DialogPrimitive.Title className="text-base font-semibold tracking-tight text-foreground">
              {title}
            </DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Close">
                <X className="size-4" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <div className="mt-4 flex-1 overflow-y-auto">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function Land({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, delay, ease: EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
