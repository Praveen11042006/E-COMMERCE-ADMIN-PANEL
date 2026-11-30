/**
 * Tailwind configuration.
 *
 * This package is `"type": "module"`, so the config must be an ES module:
 * using `module.exports` here left the file with no exports at all under a
 * native ESM import (only Tailwind's compatibility loader papered over it).
 *
 * @type {import('tailwindcss').Config}
 */
export default {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      /* ---------------------------------------------------------------------
         Colours. Every value reads a CSS custom property from
         src/design/tokens.css, so the token file stays the single source of
         truth and Tailwind opacity modifiers keep working
         (e.g. `bg-surface-1/70`, `text-ink/60`).
         Existing palette keys (gray, blue, indigo, …) are untouched.
         --------------------------------------------------------------------- */
      colors: {
        surface: {
          0: "rgb(var(--surface-0) / <alpha-value>)",
          1: "rgb(var(--surface-1) / <alpha-value>)",
          2: "rgb(var(--surface-2) / <alpha-value>)",
          3: "rgb(var(--surface-3) / <alpha-value>)",
          inset: "rgb(var(--surface-inset) / <alpha-value>)",
        },
        ink: {
          DEFAULT: "rgb(var(--fg-primary) / <alpha-value>)",
          muted: "rgb(var(--fg-muted) / <alpha-value>)",
          subtle: "rgb(var(--fg-subtle) / <alpha-value>)",
          inverse: "rgb(var(--fg-inverse) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "rgb(var(--accent-primary) / <alpha-value>)",
          primary: "rgb(var(--accent-primary) / <alpha-value>)",
          secondary: "rgb(var(--accent-secondary) / <alpha-value>)",
          soft: "rgb(var(--accent-soft) / <alpha-value>)",
          wash: "rgb(var(--accent-wash) / <alpha-value>)",
        },
        state: {
          success: "rgb(var(--state-success) / <alpha-value>)",
          warning: "rgb(var(--state-warning) / <alpha-value>)",
          danger: "rgb(var(--state-danger) / <alpha-value>)",
          info: "rgb(var(--state-info) / <alpha-value>)",
          neutral: "rgb(var(--state-neutral) / <alpha-value>)",
        },
        glass: "rgb(var(--glass-tint) / var(--glass-alpha))",
        hairline: "rgb(var(--border-subtle) / var(--border-subtle-alpha))",
        /* Opaque form-control boundary (WCAG 1.4.11) — see tokens.css. */
        field: "rgb(var(--border-field) / <alpha-value>)",
      },

      /* Elevation ---------------------------------------------------------- */
      boxShadow: {
        lift: "var(--shadow-lift)",
        panel: "var(--shadow-panel)",
        "inset-hi": "var(--shadow-inset-hi)",
        glow: "var(--shadow-glow)",
        focus: "var(--focus-ring)",
      },

      /* Radii — new names only; `rounded-lg` etc. keep their current values
         so untouched pages do not shift. ------------------------------------ */
      borderRadius: {
        card: "var(--radius-card)",
        panel: "var(--radius-panel)",
        slab: "var(--radius-slab)",
        field: "var(--radius-field)",
        pill: "var(--radius-pill)",
      },

      /* Typography --------------------------------------------------------- */
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      fontSize: {
        "display-xl": ["var(--text-display-xl)", { lineHeight: "var(--leading-tight)", letterSpacing: "var(--tracking-tight)" }],
        display: ["var(--text-display)", { lineHeight: "var(--leading-tight)", letterSpacing: "var(--tracking-tight)" }],
        h1: ["var(--text-h1)", { lineHeight: "var(--leading-snug)" }],
        h2: ["var(--text-h2)", { lineHeight: "var(--leading-snug)" }],
        h3: ["var(--text-h3)", { lineHeight: "var(--leading-snug)" }],
        body: ["var(--text-body)", { lineHeight: "var(--leading-normal)" }],
        label: ["var(--text-label)", { lineHeight: "var(--leading-snug)" }],
        caption: ["var(--text-caption)", { lineHeight: "var(--leading-snug)", letterSpacing: "var(--tracking-wide)" }],
        metric: ["var(--text-metric)", { lineHeight: "var(--leading-tight)", letterSpacing: "var(--tracking-tight)" }],
      },

      /* Spacing additions (existing numeric scale untouched) ---------------- */
      spacing: {
        "4.5": "1.125rem",
        18: "4.5rem",
        22: "5.5rem",
        gutter: "var(--space-gutter)",
        rail: "var(--space-rail)",
        "rail-wide": "var(--space-rail-wide)",
      },

      /* Motion ------------------------------------------------------------- */
      transitionDuration: {
        instant: "var(--duration-instant)",
        fast: "var(--duration-fast)",
        base: "var(--duration-base)",
        slow: "var(--duration-slow)",
      },
      transitionTimingFunction: {
        spatial: "var(--ease-spatial)",
        exit: "var(--ease-exit)",
      },
      keyframes: {
        "float-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        shimmer: {
          from: { backgroundPosition: "200% 0" },
          to: { backgroundPosition: "-200% 0" },
        },
        "drawer-in-right": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
        "drawer-in-left": {
          from: { transform: "translateX(-100%)" },
          to: { transform: "translateX(0)" },
        },
      },
      animation: {
        "float-in": "float-in var(--duration-base) var(--ease-spatial) both",
        "fade-in": "fade-in var(--duration-fast) var(--ease-spatial) both",
        shimmer: "shimmer 1.6s linear infinite",
        "drawer-in-right": "drawer-in-right var(--duration-base) var(--ease-spatial) both",
        "drawer-in-left": "drawer-in-left var(--duration-base) var(--ease-spatial) both",
      },

      /* Spatial surfaces ---------------------------------------------------- */
      backgroundImage: {
        "spatial-canvas":
          "radial-gradient(1200px 600px at 20% -10%, rgb(var(--accent-primary) / 0.18), transparent 60%), linear-gradient(180deg, rgb(var(--surface-0)), rgb(var(--surface-1)))",
        "glass-sheen":
          "linear-gradient(135deg, rgb(255 255 255 / 0.08), rgb(255 255 255 / 0) 60%)",
      },

      /* Stacking ------------------------------------------------------------ */
      zIndex: {
        raised: "var(--z-raised)",
        sticky: "var(--z-sticky)",
        overlay: "var(--z-overlay)",
        modal: "var(--z-modal)",
        toast: "var(--z-toast)",
      },

      /* Backdrop blur tuned to the glass token ------------------------------ */
      backdropBlur: {
        glass: "var(--glass-blur)",
      },
    },
  },
  plugins: [],
}
