/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        mirrorify: {
          dark: '#0a0f1d',
          sidebar: '#0d1322',
          cardDark: '#121a2d',
          cardLight: '#ffffff',
          teal: '#00d2c4',
          cyan: '#00b4d8',
          blue: '#3b82f6',
          purple: '#8b5cf6',
          orange: '#ff6b00',
          amber: '#f59e0b',
          green: '#10b981',
          red: '#ef4444',
          subtle: '#64748b',
          bgLight: '#eef3f8',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glass-sm': '0 4px 20px -2px rgba(0, 0, 0, 0.05)',
        'glass': '0 10px 30px -4px rgba(0, 0, 0, 0.06), 0 4px 12px -2px rgba(0, 0, 0, 0.03)',
        'glass-hover': '0 20px 40px -6px rgba(0, 0, 0, 0.1)',
        'glow-teal': '0 0 25px rgba(0, 210, 196, 0.35)',
        'glow-cyan': '0 0 25px rgba(0, 180, 216, 0.35)',
        'glow-orange': '0 8px 30px rgba(255, 107, 0, 0.45)',
        'glow-green': '0 0 25px rgba(16, 185, 129, 0.45)',
        'glow-purple': '0 0 25px rgba(139, 92, 246, 0.35)',
      },
      animation: {
        'float-slow': 'float 6s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 2.5s ease-in-out infinite',
        'spin-slow': 'spin 12s linear infinite',
        'swish': 'swish 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pulseGlow: {
          '0%, 100%': { opacity: '0.6', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.05)' },
        },
        swish: {
          '0%': { transform: 'scale(1) rotate(0deg)' },
          '30%': { transform: 'scale(1.2) rotate(-5deg)' },
          '60%': { transform: 'scale(0.9) rotate(3deg)' },
          '100%': { transform: 'scale(1) rotate(0deg)' },
        }
      }
    },
  },
  plugins: [],
}
