import type { Config } from "tailwindcss";

/**
 * THE GIRLS — design tokens
 * Four brand colours only. Proportions: Blush 60 / Almond 30 / Rose 7 / Cocoa 3.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        blush: {
          DEFAULT: "#FDB7DC",
          soft: "#FFE3F1",
          deep: "#F9A0CE",
        },
        almond: {
          DEFAULT: "#EEDCCB",
          light: "#F7EDE2",
          deep: "#E3CDB6",
        },
        rose: {
          DEFAULT: "#FF76AA",
          soft: "#FF9DC4",
          deep: "#E85B92",
        },
        cocoa: {
          DEFAULT: "#35272D",
          soft: "#5A454E",
          muted: "#8A7480",
        },
      },
      fontFamily: {
        script: ["var(--font-script)", "Great Vibes", "cursive"],
        display: ["var(--font-display)", "Cormorant Garamond", "Georgia", "serif"],
        sans: ["var(--font-sans)", "DM Sans", "system-ui", "sans-serif"],
        tamil: ["var(--font-tamil)", "Noto Sans Tamil", "sans-serif"],
      },
      borderRadius: {
        card: "1.75rem",
        sheet: "2rem",
        pill: "999px",
      },
      boxShadow: {
        card: "0 10px 30px -12px rgba(53, 39, 45, 0.22)",
        lift: "0 18px 44px -16px rgba(53, 39, 45, 0.32)",
        pill: "0 6px 18px -6px rgba(232, 91, 146, 0.55)",
        "inner.soft": "inset 0 1px 0 rgba(255,255,255,0.45)",
      },
      keyframes: {
        "sheet-up": {
          from: { transform: "translateY(14px)", opacity: "0" },
          to: { transform: "translateY(0)", opacity: "1" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "pop-in": {
          from: { transform: "scale(0.96)", opacity: "0" },
          to: { transform: "scale(1)", opacity: "1" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "sheet-up": "sheet-up 0.28s cubic-bezier(0.22,1,0.36,1)",
        "fade-in": "fade-in 0.25s ease-out",
        "pop-in": "pop-in 0.22s cubic-bezier(0.22,1,0.36,1)",
      },
    },
  },
  plugins: [],
};

export default config;
