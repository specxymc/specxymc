/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          black: "#050308",
          "dark-purple": "#10051C",
          primary: "#8000FF",
          neon: "#B026FF",
          lilac: "#DCA5FF",
          surface: "#160826",
          elevated: "#1F0C36",
          border: "#2E1547",
          subtitle: "#D8CBE8",
          body: "#C9B8DC",
          muted: "#8E7AA6"
        },
        specxy: { 400: "#DCA5FF", 500: "#8000FF", 600: "#B026FF" },
        zinc: {
          300: "#C9B8DC",
          400: "#C9B8DC",
          500: "#8E7AA6",
          600: "#8E7AA6"
        }
      },
      fontFamily: {
        display: ["Minecraft", "monospace"],
        minecraft: ["Minecraft", "monospace"],
        sans: ["Inter", "sans-serif"]
      }
    }
  },
  plugins: []
};
