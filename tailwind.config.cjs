/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#0281EC",
        secondary: "#FFD26B",
        accent: "#FF8461",
      },
    },
  },
  plugins: [],
}
