/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#F0F4F8',
          100: '#DCE5F0',
          200: '#B9CCE1',
          300: '#8FAAC9',
          400: '#5F82AE',
          500: '#395E8C',
          600: '#24426B',
          700: '#183053',
          800: '#0F1F3D',
          900: '#0A1529',
          950: '#060D1A',
        },
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          300: '#5EEAD4',
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
          900: '#134E4A',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'subtle': '0 1px 2px 0 rgba(15, 31, 61, 0.04)',
        'card': '0 1px 3px 0 rgba(15, 31, 61, 0.05), 0 1px 2px -1px rgba(15, 31, 61, 0.04)',
        'card-hover': '0 8px 20px -6px rgba(15, 31, 61, 0.10), 0 2px 6px -2px rgba(15, 31, 61, 0.05)',
        'modal': '0 20px 45px -12px rgba(10, 21, 41, 0.25)',
      },
      borderRadius: {
        'sm': '6px',
        DEFAULT: '8px',
        'md': '10px',
        'lg': '12px',
        'xl': '14px',
      },
    },
  },
  plugins: [],
};
