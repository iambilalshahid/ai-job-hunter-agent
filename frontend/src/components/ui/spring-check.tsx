import { motion } from "motion/react";
import { Check } from "lucide-react";

export interface SpringCheckProps {
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  boxSize?: number;
  boxRadius?: number;
  disabled?: boolean;
  className?: string;
}

export function SpringCheck({
  label,
  checked,
  defaultChecked = false,
  onChange,
  boxSize = 18,
  boxRadius = 5,
  disabled = false,
  className = "",
}: SpringCheckProps) {
  const isChecked = checked ?? defaultChecked;

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isChecked}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange?.(!isChecked);
      }}
      className={`inline-flex items-center gap-2.5 text-start text-xs font-medium text-foreground cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      <motion.span
        animate={{
          scale: isChecked ? [1, 1.12, 1] : 1,
          backgroundColor: isChecked ? "var(--primary)" : "var(--background)",
          borderColor: isChecked ? "var(--primary)" : "var(--border)",
        }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        style={{ width: boxSize, height: boxSize, borderRadius: boxRadius }}
        className="flex shrink-0 items-center justify-center border shadow-2xs"
      >
        <motion.span
          initial={false}
          animate={{ scale: isChecked ? 1 : 0, opacity: isChecked ? 1 : 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 26 }}
          className="flex items-center justify-center text-primary-foreground"
        >
          <Check className="size-3 stroke-[2.5]" aria-hidden="true" />
        </motion.span>
      </motion.span>
      <span>{label}</span>
    </button>
  );
}
