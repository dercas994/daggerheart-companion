// Scarica i caratteri da Google Fonts al momento della build e li mette insieme
// al sito (public/fonts), così il browser non contatta mai i server di Google.
import { mkdir, writeFile } from 'node:fs/promises'

const FAMILIES = 'family=Alegreya+SC:wght@500;700;800&family=Alegreya:ital,wght@0,500;0,700;1,500&family=Alegreya+Sans:wght@400;500;700&family=IM+Fell+English+SC&family=IM+Fell+English:ital@0;1&family=Grenze+Gotisch:wght@500;700&family=Cormorant+Garamond:ital,wght@0,500;0,700;1,500&family=Henny+Penny&family=Almendra:ital,wght@0,400;0,700;1,400&family=Kalam:wght@400;700&family=Press+Start+2P&family=VT323&display=swap'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
const OUT = new URL('../public/fonts/', import.meta.url)

try {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?${FAMILIES}`, { headers: { 'User-Agent': UA } })).text()
  // tengo solo i blocchi latin e latin-ext (bastano per l'italiano)
  const blocks = css.split(/(?=\/\* )/).filter(b => /^\/\* latin(-ext)? \*\//.test(b))
  if (!blocks.length) throw new Error('nessun blocco latin nel CSS di Google Fonts')
  await mkdir(OUT, { recursive: true })
  let out = '/* Caratteri ospitati insieme al sito (scaricati da Google Fonts alla build) */\n'
  let n = 0
  for (const b of blocks) {
    let block = b
    for (const m of b.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/g)) {
      const name = `f${n++}.woff2`
      const buf = Buffer.from(await (await fetch(m[1])).arrayBuffer())
      await writeFile(new URL(name, OUT), buf)
      block = block.replace(m[1], `./${name}`)
    }
    out += block
  }
  await writeFile(new URL('fonts.css', OUT), out)
  console.log(`caratteri: ${n} file in public/fonts`)
} catch (e) {
  console.warn('ATTENZIONE: caratteri non scaricati, il sito userà quelli di sistema.', e.message)
  await mkdir(OUT, { recursive: true })
  await writeFile(new URL('fonts.css', OUT), '/* caratteri non disponibili */\n').catch(() => {})
}
