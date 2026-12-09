import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { cn } from "@/lib/utils";

/**
 * A 52 × 28 "aperture" switch. The white knob travels between a sun and a
 * moon while the icon inside it rotates out and the next one rotates in.
 * Reduced-motion users get an instant swap.
 */
export const ThemeToggle = ({ className }: { className?: string }) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={toggleTheme}
      className={cn(
        "group relative inline-flex h-7 w-[3.25rem] shrink-0 items-center rounded-full",
        "border border-line-strong bg-surface-muted transition-colors duration-300 ease-out-soft",
        "motion-reduce:transition-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        className
      )}
    >
      {/* Destination hints: the mode you would switch to sits at the far end. */}
      <Sun
        aria-hidden="true"
        className={cn(
          "absolute left-1.5 h-3.5 w-3.5 text-accent-600 transition-opacity duration-300 ease-out-soft motion-reduce:transition-none",
          isDark ? "opacity-45" : "opacity-0"
        )}
      />
      <Moon
        aria-hidden="true"
        className={cn(
          "absolute right-1.5 h-3.5 w-3.5 text-state-primary transition-opacity duration-300 ease-out-soft motion-reduce:transition-none",
          isDark ? "opacity-0" : "opacity-45"
        )}
      />

      {/* Travelling knob */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0.5 top-0.5 z-10 flex h-[1.375rem] w-[1.375rem] items-center justify-center",
          "rounded-full bg-white shadow-md ring-1 ring-black/5",
          "transition-transform duration-300 ease-out-soft motion-reduce:transition-none",
          "dark:shadow-[0_0_0_1px_rgba(255,255,255,0.22),0_4px_10px_rgba(0,0,0,0.45)]",
          isDark ? "translate-x-[1.625rem]" : "translate-x-0"
        )}
      >
        <Sun
          className={cn(
            "absolute h-3.5 w-3.5 text-accent-600 transition-all duration-300 ease-out-soft motion-reduce:transition-none",
            isDark
              ? "rotate-90 scale-50 opacity-0"
              : "rotate-0 scale-100 opacity-100"
          )}
        />
        <Moon
          className={cn(
            "absolute h-3.5 w-3.5 text-primary-700 transition-all duration-300 ease-out-soft motion-reduce:transition-none",
            isDark
              ? "rotate-0 scale-100 opacity-100"
              : "-rotate-90 scale-50 opacity-0"
          )}
        />
      </span>
    </button>
  );
};
