/** Vero sulla pagina demo ad accesso libero (demo.html). */
export const IS_DEMO = typeof location !== 'undefined' && /demo\.html$/.test(location.pathname)
/** Indirizzo della pagina demo, accanto a quella principale. */
export const demoUrl = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'demo.html'
