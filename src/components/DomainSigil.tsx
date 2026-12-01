/** Simboli dei domini (disegni originali), usati come filigrana sulle carte. */
const SIGILS: Record<string, string> = {
  // Arcano: occhio con stella
  arcana: 'M2 12 C6 5 18 5 22 12 C18 19 6 19 2 12 Z M12 8.2 L13 11 L15.8 12 L13 13 L12 15.8 L11 13 L8.2 12 L11 11 Z',
  // Lame: spada
  blade: 'M12 1.5 L14 4 L14 15 L10 15 L10 4 Z M6.5 15 L17.5 15 L17.5 16.8 L6.5 16.8 Z M11 16.8 L13 16.8 L13 21 L11 21 Z M10 21 L14 21 L14 22.5 L10 22.5 Z',
  // Ossa: osso
  bone: 'M7 3.5 A2.6 2.6 0 0 0 4.2 6.8 A2.6 2.6 0 0 0 5.3 10.6 L13.4 18.7 A2.6 2.6 0 0 0 17.2 19.8 A2.6 2.6 0 0 0 20.5 17 A2.6 2.6 0 0 0 18.6 13.4 L10.6 5.4 A2.6 2.6 0 0 0 7 3.5 Z',
  // Codice: libro aperto
  codex: 'M12 6 C9.5 4.2 6 3.8 2.5 4.5 L2.5 19 C6 18.3 9.5 18.7 12 20.5 C14.5 18.7 18 18.3 21.5 19 L21.5 4.5 C18 3.8 14.5 4.2 12 6 Z M12 6 L12 20.5',
  // Grazia: cuore con scintilla
  grace: 'M12 20.5 C5 15.5 2.5 12 2.5 8.6 C2.5 5.8 4.6 3.8 7.2 3.8 C9.2 3.8 10.9 5 12 6.8 C13.1 5 14.8 3.8 16.8 3.8 C19.4 3.8 21.5 5.8 21.5 8.6 C21.5 12 19 15.5 12 20.5 Z M18.5 1 L19.2 2.8 L21 3.5 L19.2 4.2 L18.5 6 L17.8 4.2 L16 3.5 L17.8 2.8 Z',
  // Mezzanotte: falce di luna e stella
  midnight: 'M15.5 2.5 A9.5 9.5 0 1 0 21.5 17 A8 8 0 1 1 15.5 2.5 Z M18.5 6 L19.1 7.6 L20.7 8.2 L19.1 8.8 L18.5 10.4 L17.9 8.8 L16.3 8.2 L17.9 7.6 Z',
  // Saggezza: foglia con nervature
  sage: 'M4 20 C4 10 10 3.5 20.5 3.5 C20.5 14 14 20 4 20 Z M4 20 L16 8 M9 15 L9 11 M12 12 L15.5 12',
  // Splendore: sole
  splendor: 'M12 7 A5 5 0 1 0 12 17 A5 5 0 1 0 12 7 Z M12 1 L12 4.5 M12 19.5 L12 23 M1 12 L4.5 12 M19.5 12 L23 12 M4.2 4.2 L6.7 6.7 M17.3 17.3 L19.8 19.8 M4.2 19.8 L6.7 17.3 M17.3 6.7 L19.8 4.2',
  // Valore: scudo
  valor: 'M12 2 L20.5 5 L20.5 11 C20.5 16.5 16.8 20.2 12 22 C7.2 20.2 3.5 16.5 3.5 11 L3.5 5 Z M12 6 L12 18 M7.5 10.5 L16.5 10.5',
  // Terrore: occhio che piange
  dread: 'M2 10 C6 4 18 4 22 10 C18 16 6 16 2 10 Z M12 7 A3 3 0 1 0 12 13 A3 3 0 1 0 12 7 Z M10.5 15.5 C10.5 18 12 20 12 22.5 C12 20 13.5 18 13.5 15.5',
}
const STROKE = new Set(['codex', 'sage', 'splendor', 'valor', 'dread'])

export function DomainSigil({ domain, className = '', size }: { domain: string; className?: string; size?: number }) {
  const d = SIGILS[domain]
  if (!d) return null
  const stroke = STROKE.has(domain)
  return (
    <svg className={`sigil ${className}`} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d={d} fill={stroke ? 'none' : 'currentColor'} stroke={stroke ? 'currentColor' : 'none'} strokeWidth={stroke ? 1.6 : 0} strokeLinecap="round" strokeLinejoin="round" fillRule="evenodd" />
    </svg>
  )
}
