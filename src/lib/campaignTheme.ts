import { useEffect } from 'react'

/** Atmosfere che il master può dare a una campagna di Daggerheart. */
export const CAMPAIGN_THEMES = [
  { id: '', name: 'Classica', hint: 'Notte viola, oro e Paura' },
  { id: 'rovine', name: 'Rovine antiche', hint: 'Pietra calda, sabbia e polvere' },
  { id: 'mare', name: 'Mare in tempesta', hint: 'Abissi verde-blu e onde' },
  { id: 'gelo', name: 'Terre del gelo', hint: 'Ghiaccio, brina e cieli chiari' },
  { id: 'palazzo', name: 'Corte e intrighi', hint: 'Velluto cremisi e oro' },
  { id: 'foresta', name: 'Foresta antica', hint: 'Muschio, foglie e luce filtrata' },
  { id: 'abisso', name: 'Abisso', hint: 'Buio profondo e luci che fluttuano' },
] as const

/** Mette la classe dell'atmosfera sul body finché la pagina è aperta. */
export function useCampaignTheme(theme: string | undefined | null) {
  useEffect(() => {
    if (!theme) return
    const cls = `ctheme-${theme}`
    document.body.classList.add(cls)
    return () => { document.body.classList.remove(cls) }
  }, [theme])
}
