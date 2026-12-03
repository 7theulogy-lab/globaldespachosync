/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'global-blue': '#006B83',
        'global-teal': '#63A1AC',
        'global-navy': '#0F1F3D',
        'global-text': '#5A6376',
        'global-bg': '#F4F5F7',
        'global-line': '#DCE2E7',
        'global-soft': '#EFF7F8'
      }
    }
  },
  plugins: []
};
