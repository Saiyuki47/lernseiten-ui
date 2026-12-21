import type { ReactNode } from 'react'
import { SiteNav } from './SiteNav'
import { useZoom, ZOOM_LEVELS, type ZoomLevel } from './useZoom'

interface Props {
  /** Logo-Inhalt (z.B. <>Algebraische<span>.</span>Grundlagen</>). */
  logo: ReactNode
  /** Untertitel-Zeile. */
  subtitle: ReactNode
  /** Key der aktuellen Lernseite (Fächer-Navigation und Fachfarbe). */
  current?: string
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  /** Such-Knopf (z. B. <GlobalSearch …/>), steht rechts vor dem Lernfächer-Menü. */
  suche?: ReactNode
  /** Bereichs-Navigation (z. B. <Tabs …/>) als zweite Zeile des Kopfs. */
  navigation?: ReactNode
}

// Geteilter Kopfbereich aller Lernseiten. Erste Zeile: Seitenname mit
// Untertitel, rechts Suche, Lernfächer-Menü, Seitengröße und Hell/Dunkel.
// Zweite Zeile: die Bereiche (Tabs). `data-fach` setzt die Fachfarbe (--fach)
// für den Punkt im Seitennamen und die Markierung im Lernfächer-Menü.
export function Header({ logo, subtitle, current, theme, onToggleTheme, suche, navigation }: Props) {
  const { zoom, setZoom } = useZoom()
  // Klick auf den Titel führt zur sauberen URL zurück (Pfad ohne #-Hash) —
  // die Seite lädt im Startzustand, Deep-Link-Reste wie #uebung/blatt0/1
  // verschwinden. Echter Link, damit auch Mittelklick/Neuer-Tab funktioniert.
  const cleanHref =
    typeof window === 'undefined' ? '.' : window.location.pathname + window.location.search

  return (
    <header data-fach={current}>
      <div className="kopf-zeile">
        <div className="kopf-titel">
          <a className="logo" href={cleanHref} title="Zur Startansicht">
            {logo}
          </a>
          <div className="subtitle">{subtitle}</div>
        </div>
        <div className="kopf-werkzeuge">
          {suche}
          <SiteNav current={current} />
          <select
            className="zoom-select"
            value={zoom}
            onChange={e => setZoom(Number(e.target.value) as ZoomLevel)}
            aria-label="Seitengröße"
            title="Seitengröße (Zoom)"
          >
            {ZOOM_LEVELS.map(level => (
              <option key={level} value={level}>
                {level} %
              </option>
            ))}
          </select>
          <button
            type="button"
            className="theme-toggle"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Helles Design einschalten' : 'Dunkles Design einschalten'}
            title={theme === 'dark' ? 'Hell' : 'Dunkel'}
          >
            {theme === 'dark' ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4.5" />
                <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
              </svg>
            )}
          </button>
        </div>
      </div>
      {navigation && <div className="kopf-nav">{navigation}</div>}
    </header>
  )
}
