/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./pages/**/*.js', './components/**/*.js'],
  theme: {
    extend: {
      colors: {
        // Paño de la mesa
        pano: { 950: '#081811', 900: '#0D241A', 800: '#143326', 700: '#1D4735', 600: '#2B5E48', 500: '#4A7F67' },
        // Cartón de los naipes
        crema: { DEFAULT: '#F7EDD6', 2: '#EADDBF', apagada: '#A9C0B2' },
        // Oros: la acción principal
        oro: { DEFAULT: '#F5B829', claro: '#FFD05A', oscuro: '#A86A00' },
        // El tanteador: malas en negro y blanco, buenas en verde y amarillo
        malas: '#000000',
        buenas: { DEFAULT: '#08703A', num: '#FFE14A' },
        // Copas: siempre quiere decir GUERRILLA
        copa: { DEFAULT: '#D63A22', oscuro: '#8C1F10', claro: '#FF8A70' },
        tinta: { DEFAULT: '#1D1405', 2: '#5B4A26' },
      },
      fontFamily: {
        sans: ['"Barlow Semi Condensed"', 'system-ui', 'sans-serif'],
        cartel: ['"Alfa Slab One"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
}
