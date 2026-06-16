/**
 * Carros Manaus — Design System Tailwind config
 * Ink + warm bone + verde Amazônia. Apple system stack + ui-serif.
 *
 * Coordenadas da marca: 03°06′S · 60°01′W
 *
 * O escopo `vx-*` foi mantido pra compatibilidade (zero blast radius).
 * `bg-bone` = card paper (#FFF) · `bg-snow` = page bg (warm bone) · `bg-green` = accent Amazônia.
 */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand anchors
        ink:  '#0A0A0A',
        bone: '#FFFFFF',  // card / paper
        snow: '#F6F4EF',  // page bg — warm bone Carros Manaus
        mist: '#FBF9F4',

        // Carros Manaus — accents
        green: { DEFAULT: '#008F5C', deep: '#014734' },  // dossel da Amazônia
        sand:  '#C9A876',                                 // areia do Solimões
        river: { DEFAULT: '#1A4A5E', deep: '#0F2F3D' },  // Rio Negro profundo

        // Neutral grays (calibrados pra harmonizar com bone quente)
        granite: {
          0:   '#FFFFFF',
          50:  '#FBF9F4',
          100: '#F6F4EF',
          200: '#E8E5DE',
          300: '#D2CFC7',
          400: '#A1A1A6',
          500: '#6E6E73',
          600: '#424245',
          700: '#2C2C2E',
          800: '#1D1D1F',
          900: '#0A0A0A',
        },

        // Status — verde Amazônia entra no success
        success: { DEFAULT: '#39FF8B', deep: '#008F5C' },
        warning: { DEFAULT: '#FFD60A', deep: '#D4AF00' },
        danger:  { DEFAULT: '#FF3B5C', deep: '#D4243F' },
        info:    { DEFAULT: '#3FC9E0', deep: '#1A4A5E' },

        // Legacy aliases (mantidos pra não quebrar componentes existentes)
        amber:   { DEFAULT: '#FFD60A', deep: '#D4AF00' },
        racing:  { DEFAULT: '#FF3B5C', deep: '#D4243F' },
        olive:   '#008F5C',
        paper:   { DEFAULT: '#FFFFFF', warm: '#F6F4EF', edge: '#E8E5DE' },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"SF Pro Text"', '"Helvetica Neue"', '"Segoe UI"', 'system-ui', 'sans-serif'],
        display: ['ui-serif', '"New York"', 'Charter', '"Iowan Old Style"', 'Georgia', 'serif'],
        serif: ['ui-serif', '"New York"', 'Charter', '"Iowan Old Style"', 'Georgia', 'serif'],
        mono: ['ui-monospace', '"SF Mono"', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      fontSize: {
        // Escala calibrada para ERP — discreta e funcional, não editorial
        xs: '11px',
        sm: '12px',
        base: '14px',
        md: '15px',
        lg: '16px',
        xl: '18px',
        '2xl': '22px',
        '3xl': '26px',
        '4xl': '30px',
        '5xl': '36px',
        '6xl': '42px',
        '7xl': ['44px',  { lineHeight: '1.05', letterSpacing: '-0.025em' }],
        '8xl': ['54px',  { lineHeight: '1.02', letterSpacing: '-0.03em' }],
        '9xl': ['68px',  { lineHeight: '0.98', letterSpacing: '-0.035em' }],
      },
      letterSpacing: {
        tightest: '-0.04em',
        ultratight: '-0.05em',
        tight: '-0.03em',
        snug: '-0.015em',
        wide: '0.06em',
        wider: '0.18em',
      },
      lineHeight: {
        tight: '1.05',
        snug: '1.18',
        normal: '1.45',
        relaxed: '1.65',
      },
      borderRadius: {
        xs: '2px',
        sm: '4px',
        md: '8px',
        lg: '14px',
        xl: '22px',
        pill: '999px',
      },
      boxShadow: {
        1: '0 1px 2px rgba(10,10,10,0.04), 0 1px 1px rgba(10,10,10,0.03)',
        2: '0 2px 4px rgba(10,10,10,0.05), 0 4px 8px rgba(10,10,10,0.04)',
        3: '0 6px 12px rgba(10,10,10,0.06), 0 12px 24px rgba(10,10,10,0.06)',
        4: '0 16px 32px rgba(10,10,10,0.08), 0 28px 56px rgba(10,10,10,0.10)',
        inset: 'inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -1px 0 rgba(10,10,10,0.04)',
        focus: '0 0 0 3px rgba(10,10,10,0.18)',
      },
      maxWidth: {
        container: '1280px',
        wide: '1440px',
      },
      transitionTimingFunction: {
        editorial: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
        emph: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
      transitionDuration: {
        fast: '140ms',
        base: '220ms',
        slow: '420ms',
        slower: '720ms',
      },
    },
  },
  plugins: [],
};
