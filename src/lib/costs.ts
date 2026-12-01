/**
 * Riconosce nei testi delle capacità i costi in Stress e il bonus che comprano,
 * così un pulsante può segnare lo Stress e caricare il bonus sul prossimo tiro.
 */

/** Bonus caricato sul prossimo tiro (attacco o danno). */
export interface PendingBonus {
  src: string
  /** Bonus fisso al tiro d'attacco / di dualità. */
  roll?: number
  /** Attacco con vantaggio. */
  adv?: boolean
  /** Dadi o numero in più sul danno, es. "1d6", "4". */
  dmg?: string
  /** +N alla Competenza: un dado arma in più per punto. */
  prof?: number
  /** Danno extra pari ai PF che l'avversario ha segnato. */
  dmgFromHp?: boolean
}

export interface StressUse {
  stress: number
  /** Cosa compra lo Stress, già tagliato alla frase. */
  what: string
  bonus: Omit<PendingBonus, 'src'> | null
}

const NUM: Record<string, number> = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4 }
const toNum = (s: string) => NUM[s.toLowerCase()] ?? (parseInt(s, 10) || 1)
const dice = (s: string) => (/^d/i.test(s) ? `1${s}` : s).replace(/−|–/g, '-')

/** Cerca un bonus al tiro dentro una frase. null se la frase non ne compra uno. */
export function parseBonus(t: string): Omit<PendingBonus, 'src'> | null {
  const b: Omit<PendingBonus, 'src'> = {}
  let m: RegExpMatchArray | null
  if ((m = t.match(/bonus \+(\d+) (?:al risultato|ai tiri d'attacco|ai tiri attacco|al tiro attacco|al tiro)/i))) b.roll = +m[1]
  else if ((m = t.match(/(?:ottiene|ottenete|ottenere|con) \+(\d+) (?:al|ai) tir[oi] (?:d')?attacco/i))) b.roll = +m[1]
  else if ((m = t.match(/(?:^|[\s(])\+(\d+) (?:al|ai) tir[oi]\b/i))) b.roll = +m[1]
  if (/(?:attacco|attacca|attaccare)[^.]*con vantaggio|con vantaggio[^.]*attacc/i.test(t)) b.adv = true
  if ((m = t.match(/\+1 alla Competenza/i))) b.prof = 1
  if ((m = t.match(/aggiungere (?:un |il )?(\d*d\d+) al tiro( di danno)?/i)) && (m[2] || /dann/i.test(t))) b.dmg = dice(m[1])
  else if ((m = t.match(/(\d*d\d+(?:[+−-]\d+)?) danni (?:\w+ )?(?:aggiuntivi|extra|in più)/i))) b.dmg = dice(m[1])
  else if ((m = t.match(/(?:^|[\s(])(\d+) danni (?:\w+ )?(?:aggiuntivi|extra|in più)/i))) b.dmg = m[1]
  else if ((m = t.match(/(?:^|[\s(])\+(\d*d?\d+) (?:ai |al |di )?(?:tir[oi] di )?dann/i))) b.dmg = dice(m[1])
  if (/bonus al tiro di danno pari ai PF che/i.test(t)) b.dmgFromHp = true
  return Object.keys(b).length ? b : null
}

/** Usi volontari di Stress in un testo da PG ("potete marcare uno Stress per…"). */
export function stressUses(text: string): StressUse[] {
  const out: StressUse[] = []
  const re = /(?:potete|puoi) (?:anche )?(?:marcare|segnare) (un|uno|due|tre|\d+) Stress([^.\n]*)/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    // la frase intera, per leggere anche il "quando…" che precede
    const start = Math.max(text.lastIndexOf('.', m.index), text.lastIndexOf('\n', m.index)) + 1
    const end = m.index + m[0].length
    const sentence = text.slice(start, end).trim()
    const what = m[2].replace(/^\s*(?:per|e)\s+/i, '').trim()
    out.push({ stress: toNum(m[1]), what: what || sentence, bonus: parseBonus(sentence) })
  }
  return out
}

/** Danno proprio di una capacità ("…infliggete 3d4+10 danni fisici", "…o subire 2d8+1 danni magici").
 * Se la capacità ha una tabella, conta solo l'introduzione: i danni delle voci sono a parte. */
export function featureDamage(text: string): { dice: string; type: 'phy' | 'mag' } | null {
  const t = featureOptions(text)?.intro ?? text
  // "con 4 o più…", "aggiungere 1d6 al tiro": non sono il danno della capacità
  if (/aggiunge(?:re|te)? (?:un |il )?\d*d\d+ al tiro/i.test(t)) return null
  return textDamage(t)
}

/** Testo breve del bonus, per i pulsanti e per l'etichetta del tiro. */
export function bonusText(b: Omit<PendingBonus, 'src'>, hpMarked = 0) {
  const parts: string[] = []
  if (b.roll) parts.push(`+${b.roll} al tiro`)
  if (b.adv) parts.push('vantaggio')
  if (b.prof) parts.push(`+${b.prof} Competenza`)
  if (b.dmg) parts.push(`+${b.dmg} danni`)
  if (b.dmgFromHp) parts.push(`+${hpMarked} danni`)
  return parts.join(', ')
}

/** Costo di una capacità d'avversario: i campi espliciti, altrimenti letto dal testo. */
export function featureCosts(f: { text: string; fear?: number; stress?: number }) {
  const st = f.stress ?? (f.text.match(/(?:^|[.:]\s*|\bpotete |\be )(?:marcate|marcare|segnate|segnare) (un|uno|due|tre|\d+) Stress/i)?.[1])
  const fe = f.fear ?? (f.text.match(/(?:^|[.:]\s*|\bpotete |\be )(?:spendete|spendere) (un|una|due|tre|\d+) Paur/i)?.[1])
  return {
    stress: typeof st === 'string' ? toNum(st) : st ?? 0,
    fear: typeof fe === 'string' ? toNum(fe) : fe ?? 0,
  }
}

/** Bonus di una capacità d'avversario: quelli scritti a mano nell'editor vincono sul testo. */
export function featureBonus(f: { text: string; bonus_roll?: number; bonus_dmg?: string }): Omit<PendingBonus, 'src'> | null {
  if (f.bonus_roll || f.bonus_dmg) return { ...(f.bonus_roll ? { roll: f.bonus_roll } : {}), ...(f.bonus_dmg ? { dmg: dice(f.bonus_dmg.replace(/^\+/, '')) } : {}) }
  return parseBonus(f.text)
}

/** Una voce di una tabella dentro una capacità ("1. Raggio di Mana: …", "1–2: Ipnotizzato: …"). */
export interface FeatureOption { from: number; to: number; title: string; body: string }

/**
 * Divide il testo di una capacità in introduzione + tabella numerata, se c'è.
 * Le voci devono essere in ordine (1, 2, 3… oppure 1–2, 3–4…), altrimenti non è una tabella.
 */
export function featureOptions(text: string): { intro: string; options: FeatureOption[] } | null {
  const re = /(^|\s)(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?[.:]\s+(?=\p{Lu})/gu
  const marks: { at: number; end: number; from: number; to: number }[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const from = +m[2], to = m[3] ? +m[3] : from
    const want = marks.length ? marks[marks.length - 1].to + 1 : 1
    if (from !== want || to < from) continue
    marks.push({ at: m.index + m[1].length, end: m.index + m[0].length, from, to })
  }
  if (marks.length < 2) return null
  const options = marks.map((k, i) => {
    const raw = text.slice(k.end, i + 1 < marks.length ? marks[i + 1].at : undefined).trim()
    // titolo: le prime parole prima di ":" o "." se sono poche
    const t = raw.match(/^([^:.;]{2,40})[:.]\s+/)
    const body = t ? raw.slice(t[0].length) : raw
    return { from: k.from, to: k.to, title: t ? t[1].trim() : '', body: t ? body.charAt(0).toUpperCase() + body.slice(1) : body }
  })
  return { intro: text.slice(0, marks[0].at).trim(), options }
}

/** Il dado da tirare scritto nella capacità ("tirate un d6", "per tirare un d4"). */
export function featureDie(text: string): number | null {
  const m = text.match(/tira(?:te|re) (?:un|il) d(\d+)/i)
  return m ? +m[1] : null
}

/** Danno con i dadi scritto in un pezzo di testo ("2d8 danni fisici"); non i danni aggiuntivi. */
export function textDamage(text: string): { dice: string; type: 'phy' | 'mag' } | null {
  const m = text.match(/(\d+d\d+(?:\s*[+−-]\s*\d+)?)\s+danni\s+(fisici|magici)(?!\s+(?:diretti\s+)?(?:aggiuntivi|extra|in più))/i)
  if (!m) return null
  return { dice: dice(m[1].replace(/\s+/g, '')), type: m[2].toLowerCase() === 'magici' ? 'mag' : 'phy' }
}
