import { useRef } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

interface AnimatedThemeTogglerProps {
  className?: string;
}

export function AnimatedThemeToggler({ className }: AnimatedThemeTogglerProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { theme, toggleTheme } = useTheme();
  const { t } = useI18n();

  const isDark = theme === "dark";
  const label = isDark ? t.settings.switchToLight : t.settings.switchToDark;

  return (
    <Button
      ref={buttonRef}
      type="button"
      variant="outline"
      aria-label={label}
      aria-pressed={isDark}
      onClick={() => void toggleTheme(buttonRef.current)}
      className={cn("gap-2 font-medium", className)}
    >
      {isDark ? (
        <Sun className="size-4 text-warning" aria-hidden="true" />
      ) : (
        <Moon className="size-4 text-primary" aria-hidden="true" />
      )}
      <span>{isDark ? t.settings.darkMode : t.settings.lightMode}</span>
    </Button>
  );
}
