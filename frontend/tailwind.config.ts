import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        surface: "var(--surface)",
        "surface-low": "var(--surface-low)",
        "surface-high": "var(--surface-high)",
        "surface-highest": "var(--surface-highest)",
        "surface-plain": "var(--surface-plain)",
        primary: "var(--primary)",
        "primary-strong": "var(--primary-strong)",
        secondary: "var(--secondary)",
        tertiary: "var(--tertiary)",
        outline: "var(--outline)",
        "outline-soft": "var(--outline-soft)",
        "on-surface": "var(--on-surface)",
        "on-surface-muted": "var(--on-surface-muted)",
        error: "var(--error)",
        "error-soft": "var(--error-soft)",
        success: "var(--success)",
        caution: "var(--caution)",
      },
      fontFamily: {
        headline: ["var(--font-headline)", "var(--font-hebrew)", "sans-serif"],
        body: ["var(--font-body)", "var(--font-hebrew)", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        mellow: "0 24px 48px rgba(89, 65, 57, 0.08)",
        paper: "0 10px 30px rgba(89, 65, 57, 0.06)",
      },
      borderRadius: {
        panel: "1.25rem",
      },
      backgroundImage: {
        terracotta:
          "linear-gradient(135deg, rgba(151,49,0,1) 0%, rgba(192,64,0,1) 100%)",
        grain:
          "radial-gradient(circle at top left, rgba(255,255,255,0.55), transparent 42%), radial-gradient(circle at bottom right, rgba(192,64,0,0.08), transparent 38%)",
      },
    },
  },
  plugins: [],
};
export default config;
