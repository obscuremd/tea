/**
 * Same tokens as the app (client/global.css + client/tailwind.config.js), so the website and the app
 * are one design: "Rosé Noir". Colours are CSS variables defined in src/styles.css.
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: 'hsl(var(--card))',
        popover: 'hsl(var(--popover))',
        secondary: 'hsl(var(--secondary))',
        muted: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--muted-foreground))' },
        destructive: 'hsl(var(--destructive))',
        rose: { DEFAULT: 'hsl(var(--rose))', soft: 'hsl(var(--rose-soft))' },
        indigo: { DEFAULT: 'hsl(var(--indigo))', deep: 'hsl(var(--indigo-deep))' },
        success: 'hsl(var(--success))',
      },
      fontFamily: {
        sans: ['Figtree', 'system-ui', 'sans-serif'],
        // soft, wonky Fraunces (SOFT 100, WONK 1 are fixed in the Google Fonts link in index.html; the
        // app bakes the same settings into client/assets/fonts)
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      backgroundImage: {
        // Tea's signature gradient (the logo)
        brand: 'linear-gradient(135deg, #D64975 0%, #4A53A9 100%)',
        'brand-deep': 'linear-gradient(135deg, #D64975 0%, #152046 100%)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0', transform: 'translateY(6px)' }, to: { opacity: '1', transform: 'none' } },
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
        grow: { from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } },
      },
      animation: {
        'fade-in': 'fade-in 380ms cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 1.6s linear infinite',
      },
    },
  },
  plugins: [],
};
