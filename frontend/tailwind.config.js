/** @type {import('tailwindcss').Config} */
// FinTrack palette: deep money-green brand on mint-tinted neutrals.
// `blue`, `indigo` and `emerald` map to the brand scale and `slate`/`gray` to the
// green-tinted neutrals, so older screens written with stock Tailwind colours
// render in the same world.
const brand = {
  50: '#EEF7F2', 100: '#D6EEE1', 200: '#ACDCC3', 300: '#77C39F', 400: '#3FA57A',
  500: '#1A8A5F', 600: '#127A53', 700: '#0D6344', 800: '#0B5039', 900: '#08402E', 950: '#04261B',
};
// Expense red, used where older screens wrote `rose`/`red`.
const alert = {
  50: '#FDF0EF', 100: '#FADCD9', 200: '#F4B7B1', 300: '#EC8C83', 400: '#E2655A',
  500: '#D9443A', 600: '#C2372E', 700: '#A12C25', 800: '#80241F', 900: '#5F1B17', 950: '#3A0F0D',
};
const ink = {
  50: '#F2F7F4', 100: '#E7EFEA', 200: '#D6E1DA', 300: '#B6C6BC', 400: '#8A9D92',
  500: '#627769', 600: '#4A5E53', 700: '#34463C', 800: '#1E2D25', 900: '#132019', 950: '#0A1410',
};

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand, ink,
        blue: brand, indigo: brand, emerald: brand, sky: brand,
        slate: ink, gray: ink, rose: alert, red: alert,
        primary: { DEFAULT: brand[600], foreground: '#FFFFFF' },
        income: { DEFAULT: '#12925E', foreground: '#FFFFFF' },
        expense: { DEFAULT: '#D9443A', foreground: '#FFFFFF' },
        warning: { DEFAULT: '#B86E00', foreground: '#FFFFFF' },
      },
      borderRadius: {
        card: '20px',
      },
      boxShadow: {
        card: '0 4px 18px -6px rgba(11, 80, 57, 0.14), 0 1px 2px rgba(11, 80, 57, 0.06)',
        lift: '0 12px 28px -10px rgba(11, 80, 57, 0.45)',
      },
    },
  },
  plugins: [],
};
