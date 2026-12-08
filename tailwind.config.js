/** Palette: ink-green sidebar, marigold for the one action that matters, cool paper background. */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#13302A", soft: "#1D463D", line: "#2C5A4F" },
        leaf: { DEFAULT: "#1F6F5C", dark: "#17574A" },
        marigold: { DEFAULT: "#E3A008", dark: "#C48A06" },
        paper: "#F4F6F3",
        rule: "#DCE2DB",
        danger: "#B3261E",
      },
      fontFamily: { sans: ['"Figtree"', "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
