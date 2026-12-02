import { ChevronDown, Check } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface GlideSelectOption {
  value: string;
  label: string;
  tag?: string;
}

export interface GlideSelectProps {
  options: GlideSelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, option: GlideSelectOption) => void;
  ariaLabel?: string;
  showTags?: boolean;
  disabled?: boolean;
  className?: string;
}

export function GlideSelect({
  options,
  value,
  defaultValue,
  onChange,
  ariaLabel,
  showTags = false,
  disabled = false,
  className = "",
}: GlideSelectProps) {
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const currentVal = value ?? defaultValue ?? options[0]?.value ?? "";
  const activeOption = options.find((o) => o.value === currentVal) ?? options[0];

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <Button
          type="button"
          variant="outline"
          aria-label={ariaLabel}
          disabled={disabled}
          className={`h-9 w-full justify-between px-3 text-sm font-normal ${className}`}
        >
          <span className="truncate">{activeOption?.label ?? currentVal}</span>
          <ChevronDown
            className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-56 max-h-64 overflow-y-auto p-1"
        onMouseLeave={() => setHovered(null)}
      >
        {options.map((opt) => {
          const isSelected = opt.value === currentVal;
          const isHighlighted = hovered ? hovered === opt.value : isSelected;
          return (
            <DropdownMenuItem
              key={opt.value}
              onMouseEnter={() => setHovered(opt.value)}
              onSelect={() => {
                onChange?.(opt.value, opt);
                setOpen(false);
              }}
              className="relative flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs cursor-pointer focus:bg-transparent"
            >
              {isHighlighted && (
                <motion.span
                  layoutId="glide-select-highlight"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-muted"
                />
              )}
              <span className="relative z-10 flex items-center gap-2 font-medium text-foreground">
                <Check
                  className={`size-3.5 ${isSelected ? "opacity-100 text-primary" : "opacity-0"}`}
                  aria-hidden="true"
                />
                {opt.label}
              </span>
              {showTags && opt.tag && (
                <span className="relative z-10 text-[10px] text-muted-foreground">{opt.tag}</span>
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
