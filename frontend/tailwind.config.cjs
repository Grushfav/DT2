module.exports = {
  content: [
    './index.html',
    './src/**/*.{js,jsx,ts,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        navy: '#0B1D3A',
        teal: '#0FB7A4',
        gold: '#D4AF37'
      },
      fontFamily: {
        serif: ['Playfair Display', 'Georgia', 'serif'],
        ui: ['DM Sans', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif']
      },
      zIndex: {
        60: '60',
        70: '70',
        110: '110',
        200: '200'
      }
    }
  },
  plugins: []
}
