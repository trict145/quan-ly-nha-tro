const c = (n) => `rgb(var(--${n}) / <alpha-value>)`
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: Object.fromEntries(['bg','card','ink','mute','line','accent','onaccent','busy','busybg','busyline','warn','warnbg','warnline','free','freeline','due','duebg','dueline','rent','rentbg','rentline','bad'].map(n => [n, c(n)])),
    fontFamily: { sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'] },
    fontSize: { xs: ['14px', '19px'], sm: ['15px', '22px'], base: ['17px', '25px'], lg: ['19px', '27px'] },
    boxShadow: { soft: '0 2px 4px rgba(15,23,42,.06), 0 6px 16px rgba(15,23,42,.07)' }
  } }
}
