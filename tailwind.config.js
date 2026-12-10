/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        paper: '#FAFAFA',
        ink: '#0E0E10',
        studio: '#F2F2F2',
        'studio-dark': '#1A1A1D',
        line: '#E7E7E7',
        'line-dark': '#26262A',
        qc: '#14532D',
      },
      fontFamily: {
        serif: ['"Instrument Serif"', 'ui-serif', 'Georgia', 'serif'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      letterSpacing: {
        label: '0.14em',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-in': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        'wall-up': { from: { transform: 'translateY(0)' }, to: { transform: 'translateY(-50%)' } },
        'wall-down': { from: { transform: 'translateY(-50%)' }, to: { transform: 'translateY(0)' } },
        'rise': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: {
        'fade-in': 'fade-in 180ms ease-out',
        'slide-in': 'slide-in 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        rise: 'rise 260ms ease-out',
        marquee: 'marquee 38s linear infinite',
        'wall-up': 'wall-up 48s linear infinite',
        'wall-down': 'wall-down 48s linear infinite',
      },
    },
  },
  plugins: [],
};
