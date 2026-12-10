import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { cn } from "@/lib/utils";

/**
 * A 52 × 28 "aperture" switch.
 *
 * Daylight is a paper-white knob over a cool track; night is a brushed
 * brass knob that glows softly against a warm carbon track. The knob
 * travels on a light spring, the outgoing icon rotates away while the
 * incoming one settles in, and the whole app dissolves between palettes.
 * Reduced-motion users get an instant, flat swap.
 */
export const ThemeToggle = ({ className }: { className?: string }) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      onClick={toggleTheme}
      className={cn(
        "group relative inline-flex h-7 w-[3.25rem] shrink-0 items-center rounded-full",
        "border border-line-strong bg-surface-muted",
        "shadow-[inset_0_1px_2px_rgba(87,83,78,0.16)]",
        "dark:border-[#4c3d22] dark:bg-[#241e15]",
        "dark:shadow-[inset_0_1px_3px_rgba(0,0,0,0.65)]",
        "transition-[background-color,border-color,box-shadow,transform]",
        "duration-300 ease-out-soft active:scale-[0.96] motion-reduce:transition-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-primary",
        "focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        className
      )}
    >
      {/* Destination hints: the mode you would switch to sits at the far end. */}
      <Sun
        aria-hidden="true"
        className={cn(
          "absolute left-1.5 h-3.5 w-3.5 text-state-primary transition-opacity",
          "duration-300 ease-out-soft motion-reduce:transition-none",
          isDark ? "opacity-50" : "opacity-0"
        )}
      />
      <Moon
        aria-hidden="true"
        className={cn(
          "absolute right-1.5 h-3.5 w-3.5 text-state-primary transition-opacity",
          "duration-300 ease-out-soft motion-reduce:transition-none",
          isDark ? "opacity-0" : "opacity-40"
        )}
      />

      {/* Travelling knob */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-0.5 top-0.5 z-10 flex h-[1.375rem] w-[1.375rem] items-center justify-center",
          "rounded-full bg-white shadow-md ring-1 ring-black/5",
          "dark:bg-accent-300 dark:ring-black/20",
          "dark:shadow-[0_0_14px_rgba(235,193,85,0.45),0_2px_6px_rgba(0,0,0,0.5)]",
          "transition-[transform,background-color,box-shadow]",
          "duration-[420ms] ease-[cubic-bezier(0.32,1.3,0.56,1)]",
          "motion-reduce:transition-none",
          isDark ? "translate-x-[1.625rem]" : "translate-x-0"
        )}
      >
        <Sun
          className={cn(
            "absolute h-3.5 w-3.5 text-accent-600 transition-all duration-300",
            "ease-out-soft motion-reduce:transition-none",
            isDark
              ? "rotate-90 scale-50 opacity-0"
              : "rotate-0 scale-100 opacity-100"
          )}
        />
        <Moon
          className={cn(
            "absolute h-3.5 w-3.5 text-primary-700 transition-all duration-300",
            "ease-out-soft motion-reduce:transition-none",
            "dark:text-[#191307]",
            isDark
              ? "rotate-0 scale-100 opacity-100"
              : "-rotate-90 scale-50 opacity-0"
          )}
        />
      </span>
    </button>
  );
};
