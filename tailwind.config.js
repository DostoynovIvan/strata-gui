/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'strata': {
          'bg': '#030712',
          'panel': '#111827',
          'card': '#1f2937',
          'border': '#374151',
          'accent': '#6366f1',
          'accent-hover': '#818cf8',
          'success': '#10b981',
          'warning': '#f59e0b',
          'danger': '#ef4444',
        }
      }
    },
  },
  plugins: [],
}
