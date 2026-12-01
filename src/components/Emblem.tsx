/** Logo di GdR Companion: un d20 di vetro a prisma, una scintilla al centro e un piccolo compagno in orbita. */
export function Emblem({ size = 72 }: { size?: number }) {
  return <img className="emblem brand-mark" src="./logo.svg" width={size} height={size} alt="" aria-hidden="true" />
}

export { DhEmblem } from './DhEmblem'
