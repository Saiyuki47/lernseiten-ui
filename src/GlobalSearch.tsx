import {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'

// Ein durchsuchbarer Eintrag – wird pro Lernseite aus deren Inhalten gebaut.
export interface SearchItem {
  label: string
  snippet?: string
  tab: string // Ziel-Tab (an onNavigate übergeben)
  keywords?: string
  /** Optional: genaue Stelle im Tab = der Hash-Teil hinter dem Tab, Segmente
   *  mit „/" getrennt, z. B. eine Referenz-Karten-ID (`restklassen-zn`), ein
   *  Untertab (`begriffe`) oder Blatt + Aufgabe (`blatt5/3`). Die Suche setzt
   *  dann `#<tab>/<detail>`; die Ziel-Komponente (Referenz, useHashSubTab,
   *  useTaskDeepLink) springt dorthin. Ohne `detail` öffnet sie nur den Tab. */
  detail?: string
}

const backdrop: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.5)',
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'center',
  paddingTop: '10vh',
  zIndex: 1000,
}
const panel: CSSProperties = {
  width: 'min(600px, 92vw)',
  background: 'var(--bg2, #1e1e1e)',
  color: 'var(--text, #eee)',
  border: '1px solid var(--border, rgba(128,128,128,0.3))',
  borderRadius: 16,
  padding: 14,
  boxShadow: '0 16px 48px rgba(0,0,0,0.35)',
}
const inputStyle: CSSProperties = {
  width: '100%',
  padding: '12px 14px',
  font: '400 17px var(--font-sans, sans-serif)',
  borderRadius: 12,
  border: '1px solid var(--border2, rgba(128,128,128,0.4))',
  background: 'var(--bg, #111)',
  color: 'var(--text, #eee)',
  boxSizing: 'border-box',
}
const tabBadge: CSSProperties = {
  display: 'inline-block',
  marginTop: 4,
  fontSize: '0.7em',
  opacity: 0.6,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
}
const resultStyle = (active: boolean): CSSProperties => ({
  display: 'block',
  width: '100%',
  textAlign: 'left',
  padding: '8px 10px',
  borderRadius: 8,
  border: 'none',
  background: active ? 'var(--blue-dim, rgba(77,159,255,0.15))' : 'transparent',
  color: 'var(--text, #eee)',
  cursor: 'pointer',
  marginBottom: 2,
})

// ---------------------------------------------------------------------------
// Globale Suche: Trigger-Button + Overlay. Öffnet per Klick oder Strg/Cmd-K,
// Pfeiltasten wählen, Enter springt zum Treffer (Tab bzw. mit `detail` genau
// zur Stelle im Tab), Esc schließt.
// ---------------------------------------------------------------------------
const EMPTY: SearchItem[] = []

export function GlobalSearch({
  index,
  loadIndex,
  onNavigate,
}: {
  /** Direkt bereitgestellter Index (eager). */
  index?: SearchItem[]
  /** Lazy-Loader: Index wird erst beim ersten Öffnen der Suche geladen, damit die
   *  (großen) Suchdaten nicht im Initial-Bundle landen. Wird ignoriert, wenn `index` gesetzt ist. */
  loadIndex?: () => Promise<SearchItem[]>
  onNavigate: (tab: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [sel, setSel] = useState(0)
  const [lazyIndex, setLazyIndex] = useState<SearchItem[] | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const data = index ?? lazyIndex ?? EMPTY
  const loading = !index && !!loadIndex && lazyIndex === null

  // Index einmalig laden (nur wenn `loadIndex` statt `index`) – ausgelöst beim
  // Öffnen über die Handler, nicht reaktiv im Effect.
  const loadStarted = useRef(false)
  const ensureIndex = useCallback(() => {
    if (index || !loadIndex || loadStarted.current) return
    loadStarted.current = true
    loadIndex().then(items => setLazyIndex(items))
  }, [index, loadIndex])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ensureIndex()
        setOpen(o => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ensureIndex])

  useEffect(() => {
    if (open) {
      setQuery('')
      setSel(0)
      const id = window.setTimeout(() => inputRef.current?.focus(), 0)
      return () => window.clearTimeout(id)
    }
  }, [open])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return data.slice(0, 8)
    const terms = q.split(/\s+/)
    const scored: { it: SearchItem; score: number }[] = []
    for (const it of data) {
      const hay = `${it.label} ${it.snippet ?? ''} ${it.keywords ?? ''} ${it.tab}`.toLowerCase()
      // eslint-disable-next-line react-doctor/js-set-map-lookups -- hay ist ein String; .includes ist Substring-Suche, kein Array-Membership (nicht durch ein Set ersetzbar)
      if (!terms.every(t => hay.includes(t))) continue
      const score = terms.reduce((s, t) => s + (it.label.toLowerCase().includes(t) ? 2 : 1), 0)
      scored.push({ it, score })
    }
    scored.sort((a, b) => b.score - a.score)
    return scored.slice(0, 12).map(r => r.it)
  }, [query, data])

  const go = (it: SearchItem) => {
    if (it.detail) {
      // Den vollen Hash (#<tab>/<detail>) in EINEM Schritt und VOR dem Tab-
      // Wechsel setzen: Eine frisch gemountete Ziel-Komponente liest das Ziel
      // dann schon beim Mounten, eine bereits offene reagiert auf hashchange.
      // onNavigate (useHashTab) findet den Tab danach schon im Hash und
      // überschreibt das Detail nicht. Ein Eintrag im Verlauf → Zurück geht.
      const ziel = '#' + [it.tab, ...it.detail.split('/')].map(encodeURIComponent).join('/')
      if (window.location.hash === ziel) {
        // Gleiches Ziel erneut gewählt (z. B. nach dem Wegscrollen): Der Browser
        // feuert dann kein hashchange – selbst auslösen, damit erneut gesprungen wird.
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      } else {
        window.location.hash = ziel
      }
    }
    onNavigate(it.tab)
    setOpen(false)
  }

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') setOpen(false)
    else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSel(s => Math.min(s + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSel(s => Math.max(s - 1, 0))
    } else if (e.key === 'Enter') {
      const r = results[sel]
      if (r) go(r)
    }
  }

  return (
    <>
      <button
        type="button"
        className="kopf-btn"
        onClick={() => { ensureIndex(); setOpen(true) }}
        aria-label="Suche öffnen"
        aria-keyshortcuts="Control+K"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="kopf-btn-text">Suche</span>
        <kbd className="taste">Strg K</kbd>
      </button>
      {open && (
        <div style={backdrop} onClick={() => setOpen(false)} role="presentation">
          <div style={panel} onClick={e => e.stopPropagation()} role="presentation">
            <input
              ref={inputRef}
              style={inputStyle}
              aria-label="Suchbegriff"
              placeholder="Suchen… (Thema, Aufgabe, Formel)"
              value={query}
              onChange={e => {
                setQuery(e.target.value)
                setSel(0)
              }}
              onKeyDown={onKeyDown}
            />
            <div style={{ maxHeight: '50vh', overflowY: 'auto', marginTop: 8 }}>
              {loading ? (
                <p style={{ opacity: 0.6, padding: 8 }}>Lädt …</p>
              ) : results.length === 0 ? (
                <p style={{ opacity: 0.6, padding: 8 }}>Keine Treffer.</p>
              ) : (
                results.map((it, i) => (
                  <button
                    type="button"
                    key={`${it.tab}|${it.detail ?? ''}|${it.label}|${it.snippet ?? ''}`}
                    onClick={() => go(it)}
                    onMouseEnter={() => setSel(i)}
                    style={resultStyle(i === sel)}
                  >
                    <span style={{ fontWeight: 600 }}>{it.label}</span>
                    {it.snippet && (
                      <span style={{ opacity: 0.7, display: 'block', fontSize: '0.85em' }}>{it.snippet}</span>
                    )}
                    <span style={tabBadge}>{it.tab}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
