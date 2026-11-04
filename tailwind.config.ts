import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        panel: "rgb(var(--panel) / <alpha-value>)",
        panel2: "rgb(var(--panel2) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        fg: "rgb(var(--fg) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
        heat: "rgb(var(--heat) / <alpha-value>)",
        good: "rgb(var(--good) / <alpha-value>)",
        bad: "rgb(var(--bad) / <alpha-value>)",
        info: "rgb(var(--info) / <alpha-value>)",
      },
      fontFamily: {
        display: ["var(--font-display)", "Arial Narrow", "Impact", "sans-serif"],
        body: ["var(--font-body)", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "Menlo", "Consolas", "monospace"],
      },
      keyframes: {
        sweep: { to: { transform: "rotate(360deg)" } },
        scan: { "0%": { transform: "translateY(-100%)" }, "100%": { transform: "translateY(100%)" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        pulseDot: { "0%,100%": { opacity: "1" }, "50%": { opacity: ".35" } },
        hit: { "0%": { transform: "scale(1.5) rotate(-8deg)", opacity: "1" }, "35%": { transform: "scale(.9) rotate(0)", opacity: "1" }, "100%": { transform: "scale(1)", opacity: "0" } },
        shake: {
          "0%,100%": { transform: "translate(0,0)" }, "15%": { transform: "translate(-6px,3px)" }, "30%": { transform: "translate(5px,-4px)" },
          "45%": { transform: "translate(-4px,-2px)" }, "60%": { transform: "translate(3px,3px)" }, "80%": { transform: "translate(-1px,1px)" },
        },
        marquee: { to: { transform: "translateX(-50%)" } },
      },
      animation: {
        sweep: "sweep 6s linear infinite",
        scan: "scan 7s linear infinite",
        shimmer: "shimmer 1.6s infinite",
        pulseDot: "pulseDot 1.6s ease-in-out infinite",
        hit: "hit .42s ease-out forwards",
        shake: "shake .45s cubic-bezier(.36,.07,.19,.97)",
        marquee: "marquee 40s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;
