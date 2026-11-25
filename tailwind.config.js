/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--rgb-bg) / <alpha-value>)',
        surface: 'rgb(var(--rgb-surface) / <alpha-value>)',
        'surface-2': 'rgb(var(--rgb-surface-2) / <alpha-value>)',
        border: 'rgb(var(--rgb-border) / <alpha-value>)',
        'border-input': 'rgb(var(--rgb-border-input) / <alpha-value>)',
        text: 'rgb(var(--rgb-text) / <alpha-value>)',
        muted: 'rgb(var(--rgb-text-muted) / <alpha-value>)',
        accent: 'rgb(var(--rgb-accent) / <alpha-value>)',
        'on-accent': 'rgb(var(--rgb-on-accent) / <alpha-value>)',
        danger: 'rgb(var(--rgb-danger) / <alpha-value>)',
        success: 'rgb(var(--rgb-success) / <alpha-value>)',
        warning: 'rgb(var(--rgb-warning) / <alpha-value>)',
        info: 'rgb(var(--rgb-info) / <alpha-value>)',
      },
      fontFamily: {
        sans: 'var(--font-sans)',
        mono: 'var(--font-mono)',
      },
      fontSize: {
        xs: ['var(--text-xs)', 'var(--line-xs)'],
        sm: ['var(--text-sm)', 'var(--line-sm)'],
        base: ['var(--text-base)', 'var(--line-base)'],
        lg: ['var(--text-lg)', 'var(--line-lg)'],
        xl: ['var(--text-xl)', 'var(--line-xl)'],
        display: ['var(--text-display)', 'var(--line-display)'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        pill: 'var(--radius-pill)',
      },
      boxShadow: { card: 'var(--shadow-card)', pop: 'var(--shadow-pop)' },
      transitionDuration: { fast: '120ms', base: '200ms' },
    },
  },
  plugins: [],
}
