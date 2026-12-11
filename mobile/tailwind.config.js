/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#4F6EF7', dark: '#3E5BD6', soft: '#EEF2FF' },
        ink: '#1F2937',
        muted: '#6B7280',
        surface: '#F8FAFC',
        ok: '#10B981',
        warn: '#F59E0B',
        danger: '#EF4444',
      }
    },
  },
  plugins: [],
};
