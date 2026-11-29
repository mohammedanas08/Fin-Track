/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "#2563EB",
          foreground: "#FFFFFF",
        },
        income: {
          DEFAULT: "#16A34A",
          foreground: "#FFFFFF",
        },
        expense: {
          DEFAULT: "#DC2626",
          foreground: "#FFFFFF",
        },
        transfer: {
          DEFAULT: "#4F46E5",
          foreground: "#FFFFFF",
        },
        warning: {
          DEFAULT: "#D97706",
          foreground: "#FFFFFF",
        },
      },
    },
  },
  plugins: [],
};
