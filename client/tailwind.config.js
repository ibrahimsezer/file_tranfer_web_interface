/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        glacier: {
          50: '#F2F8FA',
          100: '#E2F0F4',
          200: '#C4E0E8',
          300: '#93C6D4',
          400: '#6EAEC0',
          500: '#498EA2',
          600: '#357082',
          700: '#2A5968',
        },
        ink: {
          950: '#131D24',
          900: '#1E2C36',
          800: '#2A3C49',
          700: '#3C5161',
          600: '#4F6677',
          500: '#657C8D',
          400: '#899EAB',
        },
        ivory: '#F7FAF9',
        rim: {
          400: '#F27E49',
          500: '#E5632B',
          600: '#C94F1C',
        },
      },
      boxShadow: {
        'card': '0 20px 50px -15px rgba(30, 44, 54, 0.14), 0 4px 14px -4px rgba(30, 44, 54, 0.06)',
        'badge': '0 12px 28px -6px rgba(30, 44, 54, 0.28)',
        'glow-teal': '0 0 0 4px rgba(147, 198, 212, 0.45)',
        'glow-rim': '0 0 24px rgba(229, 99, 43, 0.4)',
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
  ],
}


