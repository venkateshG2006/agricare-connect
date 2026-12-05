import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: { 50: "#f1f7f2", 100: "#dcebdf", 200: "#b9d6c0", 300: "#8bba98", 400: "#5a9a6f", 500: "#3a7d52", 600: "#2b6342", 700: "#1f4d34", 800: "#173d29", 900: "#0f2a1c" },
        cream: { 50: "#fdfbf6", 100: "#faf6ec", 200: "#f3ecd9", 300: "#e8dcbd" },
        earth: { 100: "#f1e7dc", 400: "#b08968", 500: "#9a6f4b", 600: "#7f5a3c" },
        sun: { 100: "#fbf0d2", 400: "#e6b34a", 600: "#b98a1f" },
        clay: { 100: "#f8e3dc", 500: "#c4623f", 600: "#a64d2e" },
      },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"], display: ["var(--font-display)", "Georgia", "serif"] },
      boxShadow: { card: "0 1px 2px rgba(15,42,28,.04), 0 4px 16px rgba(15,42,28,.05)" },
    },
  },
  plugins: [],
};
export default config;
