const { hairlineWidth } = require('nativewind/theme');
const plugin = require('tailwindcss/plugin');

/**
 * Fonts (loaded in app/_layout.tsx): Figtree for text, Fraunces Soft for display.
 * Custom fonts ship one file per weight, and Android ignores `fontWeight` on them, so the usual weight
 * classes are remapped to pick the right file instead: `font-medium` → Figtree Medium, etc.
 * `font-display` is the soft Fraunces serif for titles, names and big numbers (files in assets/fonts).
 */
const FIGTREE = {
  thin: 'Figtree_300Light',
  extralight: 'Figtree_300Light',
  light: 'Figtree_300Light',
  normal: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  extrabold: 'Figtree_700Bold',
  black: 'Figtree_700Bold',
};

const fonts = plugin(({ addUtilities }) => {
  addUtilities(
    Object.fromEntries(
      Object.entries(FIGTREE).map(([weight, family]) => [`.font-${weight}`, { fontFamily: family }])
    )
  );
  // after the weights, so a serif title wins if both classes are present
  addUtilities({
    '.font-display': { fontFamily: 'FrauncesSoft_400Regular' },
    '.font-display-medium': { fontFamily: 'FrauncesSoft_500Medium' },
    '.font-display-italic': { fontFamily: 'FrauncesSoft_400Regular_Italic' },
  });
});

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        rose: {
          DEFAULT: 'hsl(var(--rose))',
          soft: 'hsl(var(--rose-soft))',
        },
        indigo: {
          DEFAULT: 'hsl(var(--indigo))',
          deep: 'hsl(var(--indigo-deep))',
        },
        success: 'hsl(var(--success))',
        warning: 'hsl(var(--warning))',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      borderWidth: {
        hairline: hairlineWidth(),
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  corePlugins: {
    // replaced by the `fonts` plugin above
    fontWeight: false,
  },
  future: {
    hoverOnlyWhenSupported: true,
  },
  plugins: [require('tailwindcss-animate'), fonts],
};
