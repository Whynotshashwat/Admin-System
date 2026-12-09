/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      // ------------------------------------------------------------------
      // Design tokens — College Management System
      // Identity: institutional, archival, trustworthy.
      // Navy = authority · Amber = achievement · Paper = calm surfaces.
      //
      // Semantic tokens below are CSS variables so the entire app can
      // flip between the paper (light) and archival-night (dark) themes
      // from a single class on <html>.
      // ------------------------------------------------------------------
      colors: {
        // Semantic surfaces
        surface: {
          DEFAULT: "rgb(var(--surface) / <alpha-value>)",
          raised: "rgb(var(--surface-raised) / <alpha-value>)",
          sunken: "rgb(var(--surface-sunken) / <alpha-value>)",
          muted: "rgb(var(--surface-muted) / <alpha-value>)",
        },
        field: {
          DEFAULT: "rgb(var(--field) / <alpha-value>)",
        },
        line: {
          DEFAULT: "rgb(var(--line) / <alpha-value>)",
          strong: "rgb(var(--line-strong) / <alpha-value>)",
        },
        fg: {
          DEFAULT: "rgb(var(--fg) / <alpha-value>)",
          muted: "rgb(var(--fg-muted) / <alpha-value>)",
          subtle: "rgb(var(--fg-subtle) / <alpha-value>)",
          faint: "rgb(var(--fg-faint) / <alpha-value>)",
        },
        overlay: {
          DEFAULT: "rgb(var(--overlay) / <alpha-value>)",
        },
        // Semantic state colours: text on neutral, tinted fill, tinted border
        state: {
          primary: {
            DEFAULT: "rgb(var(--state-primary) / <alpha-value>)",
            soft: "rgb(var(--state-primary-soft) / <alpha-value>)",
            border: "rgb(var(--state-primary-border) / <alpha-value>)",
          },
          danger: {
            DEFAULT: "rgb(var(--state-danger) / <alpha-value>)",
            soft: "rgb(var(--state-danger-soft) / <alpha-value>)",
            border: "rgb(var(--state-danger-border) / <alpha-value>)",
          },
          success: {
            DEFAULT: "rgb(var(--state-success) / <alpha-value>)",
            soft: "rgb(var(--state-success-soft) / <alpha-value>)",
            border: "rgb(var(--state-success-border) / <alpha-value>)",
          },
          warning: {
            DEFAULT: "rgb(var(--state-warning) / <alpha-value>)",
            soft: "rgb(var(--state-warning-soft) / <alpha-value>)",
            border: "rgb(var(--state-warning-border) / <alpha-value>)",
          },
        },
        // Neutral "paper" surface ramp
        slate: {
          50: "#f8fafc",
          100: "#f1f5f9",
          200: "#e5eaf0",
          300: "#cbd5e1",
          400: "#94a3b8",
          500: "#64748b",
          600: "#475569",
          700: "#334155",
          800: "#1e293b",
          900: "#0f172a",
          950: "#020617",
        },
        // Primary brand: deep institutional navy
        primary: {
          50: "#f0f5fb",
          100: "#dbe7f4",
          200: "#bdd2ea",
          300: "#93b4da",
          400: "#5b8fc4",
          500: "#3c72ad",
          600: "#2c5b90",
          700: "#244a75",
          800: "#1f3b5c",
          900: "#132a41",
          950: "#0c1c2c",
        },
        // Accent: academic amber (achievement, distinction)
        accent: {
          50: "#fdf8ec",
          100: "#f9edc9",
          200: "#f3d98f",
          300: "#ebc155",
          400: "#e0a92b",
          500: "#c98a12",
          600: "#a96c0c",
          700: "#85520f",
          800: "#6b4213",
          900: "#593714",
        },
        success: {
          50: "#ecfdf3",
          100: "#d1fadf",
          200: "#a6f4c5",
          300: "#6ce9a6",
          400: "#32d583",
          500: "#12b76a",
          600: "#039855",
          700: "#027a48",
          800: "#05603a",
          900: "#054f31",
        },
        danger: {
          50: "#fef3f2",
          100: "#fee4e2",
          200: "#fecdca",
          300: "#fda29b",
          400: "#f97066",
          500: "#f04438",
          600: "#d92d20",
          700: "#b42318",
          800: "#912018",
          900: "#7a271a",
        },
        warning: {
          50: "#fffaeb",
          100: "#fef0c7",
          200: "#fedf89",
          300: "#fec84b",
          400: "#fdb022",
          500: "#f79009",
          600: "#dc6803",
          700: "#b54708",
          800: "#93370d",
          900: "#7a2e0e",
        },
        info: {
          50: "#eff8ff",
          100: "#d1e9ff",
          200: "#b2ddff",
          300: "#84caff",
          400: "#53b1fd",
          500: "#2e90fa",
          600: "#1570ef",
          700: "#175cd3",
          800: "#1849a9",
          900: "#194185",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Georgia", "Cambria", "Times New Roman", "serif"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
        xs: ["0.75rem", { lineHeight: "1rem" }],
        sm: ["0.875rem", { lineHeight: "1.25rem" }],
        base: ["1rem", { lineHeight: "1.5rem" }],
        lg: ["1.125rem", { lineHeight: "1.75rem" }],
        xl: ["1.25rem", { lineHeight: "1.75rem" }],
        "2xl": ["1.5rem", { lineHeight: "2rem" }],
        "3xl": ["1.875rem", { lineHeight: "2.25rem" }],
        "4xl": ["2.25rem", { lineHeight: "2.5rem" }],
      },
      letterSpacing: {
        tighter: "-0.02em",
        tight: "-0.01em",
        normal: "0em",
        wide: "0.02em",
        wider: "0.06em",
        widest: "0.12em",
      },
      borderRadius: {
        none: "0",
        sm: "0.375rem",
        DEFAULT: "0.5rem",
        md: "0.5rem",
        lg: "0.75rem",
        xl: "1rem",
        "2xl": "1.25rem",
        full: "9999px",
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgba(16, 24, 40, 0.05)",
        sm: "0 1px 3px 0 rgba(16, 24, 40, 0.08), 0 1px 2px -1px rgba(16, 24, 40, 0.06)",
        DEFAULT: "0 2px 4px -2px rgba(16, 24, 40, 0.08), 0 4px 8px -2px rgba(16, 24, 40, 0.06)",
        md: "0 4px 8px -2px rgba(16, 24, 40, 0.10), 0 2px 4px -2px rgba(16, 24, 40, 0.06)",
        lg: "0 12px 16px -4px rgba(16, 24, 40, 0.10), 0 4px 6px -2px rgba(16, 24, 40, 0.05)",
        xl: "0 20px 24px -4px rgba(16, 24, 40, 0.12), 0 8px 8px -4px rgba(16, 24, 40, 0.04)",
      },
      transitionTimingFunction: {
        "out-soft": "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      animation: {
        "fade-in": "fadeIn 0.2s ease-out",
        "slide-up": "slideUp 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { transform: "translateY(8px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};
