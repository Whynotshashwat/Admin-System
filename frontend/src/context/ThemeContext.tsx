import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  applyTheme,
  readStoredTheme,
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme";

interface ThemeContextValue {
  /** The user's choice: an explicit theme, or "system". */
  theme: ThemePreference;
  /** The theme actually in effect right now. */
  resolvedTheme: ResolvedTheme;
  setTheme: (preference: ThemePreference) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>(() =>
    readStoredTheme()
  );
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(readStoredTheme())
  );
  // The bootstrap script has already painted the correct theme, so the
  // first effect run must not fade anything.
  const hasPainted = useRef(false);
  const fadeTimer = useRef<number | null>(null);

  /**
   * Swaps the theme and, for pointing devices / users who have not asked
   * for reduced motion, dissolves the whole interface into the new
   * palette for a third of a second.
   */
  const swapTheme = useCallback((resolved: ResolvedTheme, animate: boolean) => {
    const root = document.documentElement;
    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    if (animate && !reducedMotion) {
      root.classList.add("theme-fade");
      if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
      fadeTimer.current = window.setTimeout(() => {
        root.classList.remove("theme-fade");
        fadeTimer.current = null;
      }, 340);
    }

    applyTheme(resolved);
  }, []);

  // Keep <html> in sync with the resolved theme.
  useEffect(() => {
    const resolved = resolveTheme(theme);
    setResolvedTheme(resolved);
    swapTheme(resolved, hasPainted.current);
    hasPainted.current = true;
  }, [theme, swapTheme]);

  // Clear a pending fade timer if the provider unmounts mid-transition.
  useEffect(() => {
    return () => {
      if (fadeTimer.current !== null) window.clearTimeout(fadeTimer.current);
      document.documentElement.classList.remove("theme-fade");
    };
  }, []);

  // Follow the operating system while the preference is "system".
  useEffect(() => {
    if (theme !== "system" || !window.matchMedia) return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent) => {
      const resolved: ResolvedTheme = event.matches ? "dark" : "light";
      setResolvedTheme(resolved);
      swapTheme(resolved, true);
    };
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, [theme, swapTheme]);

  const setTheme = useCallback((preference: ThemePreference) => {
    setThemeState(preference);
    try {
      if (preference === "system") {
        window.localStorage.removeItem("college-theme");
      } else {
        window.localStorage.setItem("college-theme", preference);
      }
    } catch {
      // Storage unavailable — the theme still applies for this session.
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme, toggleTheme }),
    [theme, resolvedTheme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
