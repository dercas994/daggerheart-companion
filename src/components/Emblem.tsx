/** Logo dell’app: vortice di Speranza (oro) e Paura (viola) che si fondono in una stella. */
export function Emblem({ size = 72 }: { size?: number }) {
  return <img className="emblem" src="./icon.svg" width={size} height={size} alt="" aria-hidden="true" style={{ borderRadius: size * 0.22 }} />
}
