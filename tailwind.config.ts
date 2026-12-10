import type { Config } from "tailwindcss";

/**
 * All colors resolve to CSS variables defined in src/app/globals.css.
 * Sewer Squad brand colors live in the `--brand-*` / `--accent-*` variables there
 * (and src/config/brand.ts for PDFs / emails). No component hardcodes brand hex values.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1rem" },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        surface: "hsl(var(--surface))",
        subtle: "hsl(var(--subtle))",
        brand: {
          DEFAULT: "hsl(var(--brand))",
          foreground: "hsl(var(--brand-foreground))",
          soft: "hsl(var(--brand-soft))",
          strong: "hsl(var(--brand-strong))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
          strong: "hsl(var(--accent-strong))",
          soft: "hsl(var(--accent-soft))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        danger: { DEFAULT: "hsl(var(--danger))", soft: "hsl(var(--danger-soft))", foreground: "hsl(var(--danger-foreground))" },
        warning: { DEFAULT: "hsl(var(--warning))", soft: "hsl(var(--warning-soft))" },
        success: { DEFAULT: "hsl(var(--success))", soft: "hsl(var(--success-soft))" },
        info: { DEFAULT: "hsl(var(--info))", soft: "hsl(var(--info-soft))" },
        // Public website (src/app/site): fixed colors, not the portal's light/dark tokens.
        site: {
          navy: "#002957",
          deep: "#001D3F",
          ink: "#0B1F3A",
          lime: "#7DC242",
          "lime-hover": "#6DB232",
          green: "#3F7A12",
          mint: "#F1F8EA",
          mist: "#F4F7FB",
          line: "#E3E8EF",
          text: "#3D4B5F",
        },
      },
      borderRadius: { lg: "10px", md: "8px", sm: "6px" },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
        display: ["var(--font-display)", "var(--font-sans)", "ui-sans-serif", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.04)",
        pop: "0 10px 30px -10px rgb(15 23 42 / 0.25)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(2px)" }, to: { opacity: "1", transform: "none" } },
        "reminder-countdown": { from: { transform: "scaleX(1)" }, to: { transform: "scaleX(0)" } },
      },
      animation: { "fade-in": "fade-in 160ms ease-out", "reminder-countdown": "reminder-countdown 9s linear forwards" },
    },
  },
  plugins: [],
};
export default config;
