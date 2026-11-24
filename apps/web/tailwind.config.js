/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // CLIPVERSE dark theme palette
        bg: {
          primary: '#0A0A0F',
          secondary: '#12121A',
          card: '#1A1A26',
          elevated: '#1E1E2E',
          hover: '#252538',
        },
        brand: {
          purple: '#7C3AED',
          'purple-light': '#9D5CF5',
          'purple-dark': '#5B21B6',
          blue: '#3B82F6',
          cyan: '#06B6D4',
          pink: '#EC4899',
        },
        status: {
          success: '#10B981',
          warning: '#F59E0B',
          error: '#EF4444',
          info: '#3B82F6',
        },
        text: {
          primary: '#F1F5F9',
          secondary: '#94A3B8',
          muted: '#64748B',
          disabled: '#475569',
        },
        border: {
          default: '#1E1E2E',
          subtle: '#252538',
          strong: '#374151',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      backgroundImage: {
        'gradient-brand': 'linear-gradient(135deg, #7C3AED 0%, #3B82F6 100%)',
        'gradient-dark': 'linear-gradient(180deg, #12121A 0%, #0A0A0F 100%)',
        'gradient-card': 'linear-gradient(135deg, #1A1A26 0%, #12121A 100%)',
      },
      boxShadow: {
        'card': '0 4px 24px rgba(0, 0, 0, 0.4)',
        'brand': '0 0 20px rgba(124, 58, 237, 0.3)',
        'glow': '0 0 40px rgba(124, 58, 237, 0.2)',
      },
      borderRadius: {
        'xl2': '1rem',
        'xl3': '1.5rem',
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
