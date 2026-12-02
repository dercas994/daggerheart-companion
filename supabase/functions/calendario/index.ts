// Calendario personale (iCalendar) da collegare a Google Calendar, Apple Calendario,
// Outlook: GET /calendario/<link segreto>.ics (o ?t=<link>) → le sessioni confermate
// delle campagne dell'utente.
// Pubblico (senza JWT): il link segreto fa da chiave; si rigenera dall'Account.
import { createClient } from 'npm:@supabase/supabase-js@2'

const APP = 'https://dercas994.github.io/gdr-companion/'
const GAME: Record<string, string> = { daggerheart: 'Daggerheart', wildsea: 'The Wildsea', totem: 'Totem', kob: 'Kids on Brooms' }

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
/** Le righe iCalendar vanno spezzate a 75 byte, con uno spazio all'inizio della continuazione. */
function fold(line: string) {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  const out: string[] = []
  let cur = ''
  for (const ch of line) {
    if (enc.encode(cur + ch).length > (out.length ? 74 : 75)) { out.push(cur); cur = '' }
    cur += ch
  }
  out.push(cur)
  return out.join('\r\n ')
}

Deno.serve(async req => {
  // il link segreto può stare nel percorso (…/calendario/<token>.ics, più compatibile) o in ?t=
  const u = new URL(req.url)
  const t = u.pathname.match(/([a-f0-9]{64})(?:\.ics)?\/?$/)?.[1] ?? u.searchParams.get('t') ?? ''
  if (!/^[a-f0-9]{64}$/.test(t)) return new Response('Link del calendario non valido.', { status: 404 })
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data, error } = await sb.rpc('calendar_feed', { p_token: t })
  if (error) return new Response('Errore nel leggere il calendario.', { status: 500 })

  const now = stamp(new Date())
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GdR Companion//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:GdR Companion', 'X-WR-CALDESC:Le sessioni confermate delle tue campagne', 'X-WR-TIMEZONE:Europe/Rome',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
  ]
  for (const s of (data ?? []) as { id: string; starts_at: string; campaign_id: string; campaign_name: string; game: string; is_gm: boolean }[]) {
    const start = new Date(s.starts_at), end = new Date(start.getTime() + 4 * 3600e3)
    const link = `${APP}#/c/${s.campaign_id}/calendario`
    lines.push(
      'BEGIN:VEVENT', `UID:${s.id}@gdr-companion`, `DTSTAMP:${now}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(`${s.campaign_name} (${GAME[s.game] ?? 'GdR'})`)}`,
      `DESCRIPTION:${esc(`${s.is_gm ? 'Fai da master.' : 'Sessione di gioco.'}\nApri la campagna: ${link}`)}`,
      `URL:${link}`, 'STATUS:CONFIRMED',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Si gioca tra due ore', 'TRIGGER:-PT2H', 'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return new Response(lines.map(fold).join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="gdr-companion.ics"', 'Cache-Control': 'max-age=300' },
  })
})
