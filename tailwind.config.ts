import type { Config } from "tailwindcss";

/**
 * Every colour resolves to a CSS variable defined in app/globals.css, so
 * `bg-surface` / `text-muted` / `border-border` automatically follow the
 * active theme. Components should never hardcode hex values.
 */
/**
 * A CSS-variable colour that still accepts opacity (`bg-accent/50`). Without
 * this Tailwind generates no CSS at all for those classes.
 */
const token = (name: string) =>
  (({ opacityValue }: { opacityValue?: string | number }) =>
    // Plain classes pass no value (or Tailwind's own --tw-* default): keep var().
    opacityValue === undefined || String(opacityValue).startsWith("var(")
      ? `var(${name})`
      : `color-mix(in srgb, var(${name}) calc(${opacityValue} * 100%), transparent)`) as unknown as string;

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // Heaviest weights are capped: 900 was hard to read, especially at small sizes.
      fontWeight: { extrabold: "700", black: "800" },
      colors: {
        // Surfaces
        background: token("--background"),
        surface: token("--surface"),
        "surface-secondary": token("--surface-secondary"),
        "surface-header": token("--surface-secondary"),
        border: token("--border"),
        "border-strong": token("--border-strong"),

        // Text
        foreground: token("--foreground"),
        "foreground-strong": token("--foreground-strong"),
        secondary: token("--foreground-secondary"),
        tertiary: token("--foreground-tertiary"),
        muted: token("--foreground-muted"),

        // Always-dark panel surface
        panel: token("--panel"),
        "panel-secondary": token("--panel-secondary"),
        "panel-border": token("--panel-border"),
        "panel-text": token("--panel-text"),
        "panel-text-muted": token("--panel-text-muted"),
        "panel-text-strong": token("--panel-text-strong"),

        // Legacy sidebar aliases (same values as panel-*)
        "sidebar-bg": token("--panel"),
        "sidebar-active": token("--panel-secondary"),
        "sidebar-border": token("--panel-border"),
        "sidebar-text": token("--panel-text"),
        "sidebar-text-active": token("--panel-text-strong"),

        // Accent
        accent: token("--accent"),
        "accent-hover": token("--accent-hover"),
        "accent-light": token("--accent-light"),
        "accent-text": token("--accent-text"),

        // Semantic status
        positive: token("--positive"),
        "positive-strong": token("--positive-strong"),
        "positive-bright": token("--positive-bright"),
        "positive-surface": token("--positive-surface"),
        "positive-text": token("--positive-text"),
        negative: token("--negative"),
        "negative-bright": token("--negative-bright"),
        "negative-surface": token("--negative-surface"),
        "negative-text": token("--negative-text"),
        warning: token("--warning"),
        "warning-bright": token("--warning-bright"),
        "warning-surface": token("--warning-surface"),
        "warning-text": token("--warning-text"),
        info: token("--info"),
        "info-bright": token("--info-bright"),
        "info-surface": token("--info-surface"),

        // Stickers and heat scale
        hot: token("--hot"),
        "hot-light": token("--hot-light"),
        "cold-mid": token("--cold-mid"),
        "cold-light": token("--cold-light"),
        cold: token("--cold"),
        "neutral-pic": token("--neutral-pic"),
        "on-pic": token("--on-pic"),
        "on-page": token("--on-page"),
        "heat-1": token("--heat-1"),
        "heat-2": token("--heat-2"),
        "heat-3": token("--heat-3"),
        "heat-4": token("--heat-4"),

        // Medals
        gold: token("--gold"),
        "gold-surface": token("--gold-surface"),
        silver: token("--silver"),
        bronze: token("--bronze"),
        "bronze-surface": token("--bronze-surface"),
        "gold-text": token("--gold-text"),
        "silver-text": token("--silver-text"),
        "bronze-text": token("--bronze-text"),
      },
    },
  },
  plugins: [],
};
export default config;
