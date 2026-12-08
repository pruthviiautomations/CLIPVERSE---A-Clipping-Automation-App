/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // CLIPVERSE — lime on near-black. The accent is deliberately the only
        // saturated colour in the UI, so status colours stay meaningful.
        bg: {
          primary: '#08090A',
          secondary: '#0C0D0E',
          card: '#101112',
          elevated: '#16181A',
          hover: '#1C1F21',
        },
        brand: {
          accent: '#C6F63C',
          'accent-soft': '#DCFF7A',
          'accent-strong': '#9FCC1F',
          // Backwards-compatible aliases: older components still ask for
          // "purple" and must resolve to the lime accent, never to violet.
          purple: '#C6F63C',
          'purple-light': '#DCFF7A',
          'purple-dark': '#9FCC1F',
          lime: '#C6F63C',
          blue: '#5B8DEF',
          cyan: '#22D3EE',
          pink: '#F472B6',
        },
        status: {
          success: '#4ADE80',
          warning: '#FBBF24',
          error: '#F87171',
          info: '#60A5FA',
        },
        text: {
          primary: '#F7F8F5',
          secondary: '#A1A1AA',
          // 4.68:1 on bg-elevated, 4.96:1 on bg-card, 5.23:1 on bg-primary.
          // Kept above WCAG AA for normal text; see ACCESSIBILITY.md.
          muted: '#82828B',
          disabled: '#52525B',
        },
        border: {
          default: '#1E2022',
          subtle: '#17191A',
          strong: '#2C3033',
        },
      },
      fontFamily: {
        // Inter Tight carries the tight, heavy headlines from the design;
        // Inter keeps long-form body copy readable.
        display: ['"Inter Tight"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      backgroundImage: {
        'gradient-brand': 'linear-gradient(135deg, #D9FF6B 0%, #C6F63C 55%, #A8D423 100%)',
        'gradient-dark': 'linear-gradient(180deg, #0C0D0E 0%, #08090A 100%)',
        'gradient-card': 'linear-gradient(160deg, #141618 0%, #0C0D0E 100%)',
        'glow-lime': 'radial-gradient(circle at 20% 0%, rgba(198,246,60,0.16) 0%, transparent 55%)',
        'glow-blue': 'radial-gradient(circle at 85% 25%, rgba(91,141,239,0.12) 0%, transparent 55%)',
      },
      boxShadow: {
        'card': 'inset 0 1px 0 rgba(255,255,255,0.03), 0 10px 30px rgba(0,0,0,0.35)',
        'brand': '0 0 24px rgba(198, 246, 60, 0.35)',
        'glow': '0 0 45px rgba(198, 246, 60, 0.16)',
        'accent-card': 'inset 0 0 0 1px rgba(198,246,60,0.35), 0 0 50px rgba(198,246,60,0.10)',
      },
      borderRadius: {
        'xl2': '1rem',
        'xl3': '1.5rem',
        'card': '1.5rem',
        'pill': '999px',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-up': 'slideUp 0.3s ease-out',
        'fade-in': 'fadeIn 0.2s ease-out',
      },
      keyframes: {
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
};
