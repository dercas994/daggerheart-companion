/** Logo di GdR Companion: un d20 di vetro a prisma, una scintilla al centro e un piccolo compagno in orbita. */
export function Emblem({ size = 72 }: { size?: number }) {
  return <img className="emblem brand-mark" src="./logo.svg" width={size} height={size} alt="" aria-hidden="true" />
}

/** Emblema di Daggerheart dentro il suo modulo: il vortice di Speranza e Paura. */
export function DhEmblem({ size = 30 }: { size?: number }) {
  return <img className="emblem" src="./vortex.svg" width={size} height={size} alt="" aria-hidden="true" style={{ borderRadius: size * 0.22 }} />
}
