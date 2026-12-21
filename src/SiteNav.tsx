import { useEffect, useRef, useState } from 'react'
import { menueSeiten, siteWechselUrl } from './siteList'
import { getHashDetail } from './useHashTab'

// Fächer-Navigation als Dropdown: ein Button „Lernfächer" öffnet ein Menü mit
// allen Lernseiten. Navigation erfolgt im SELBEN Tab (gleicher Origin → fühlt
// sich wie eine App an, Fortschritt bleibt erhalten). Der aktuell offene Tab
// (erstes Hash-Segment) wird auf die Zielseite mitgenommen, sofern sie einen
// entsprechenden Tab hat – Details wie Blatt/Aufgabe bewusst nicht. `current`
// = aktuelle Seite (wird markiert, nicht verlinkt). Jede Seite trägt ihre
// Fachfarbe als kleine Marke (data-fach → --fach). Eigenständige Seiten
// (siteList.ts) tauchen nur im eigenen Menü auf. CSS selbst injiziert.
export function SiteNav({ current }: { current?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    injectCss()
  }, [])

  // Klick außerhalb oder Escape schließt das Menü.
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="site-nav" ref={ref}>
      <button
        type="button"
        className="site-nav-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 5.5C6.5 4.3 9.5 4.3 12 6c2.5-1.7 5.5-1.7 8-.5V19c-2.5-1.2-5.5-1.2-8 .5-2.5-1.7-5.5-1.7-8-.5Z" />
          <path d="M12 6v13.5" />
        </svg>
        Lernfächer
        <svg className={`site-nav-caret${open ? ' open' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="site-nav-menu" role="menu">
          {menueSeiten(current).map(s =>
            s.key === current ? (
              <span key={s.key} className="site-nav-item current" role="menuitem" aria-current="page">
                <span className="site-nav-mark" data-fach={s.key} aria-hidden="true" />
                <span className="site-nav-label">{s.label}</span>
                <svg className="site-nav-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
            ) : (
              <a
                key={s.key}
                href={siteWechselUrl(s, getHashDetail().tab)}
                role="menuitem"
                className="site-nav-item"
                onClick={() => setOpen(false)}
              >
                <span className="site-nav-mark" data-fach={s.key} aria-hidden="true" />
                <span className="site-nav-label">{s.label}</span>
              </a>
            ),
          )}
        </div>
      )}
    </div>
  )
}

const SITE_NAV_CSS = `
.site-nav{position:relative;display:inline-block}
.site-nav-btn{display:inline-flex;align-items:center;gap:8px;padding:0 14px}
.site-nav-caret{transition:transform .15s}
.site-nav-caret.open{transform:rotate(180deg)}
.site-nav-menu{position:absolute;top:calc(100% + 8px);right:0;z-index:60;min-width:270px;display:flex;flex-direction:column;gap:2px;padding:6px;border-radius:14px;border:1px solid var(--border,rgba(128,128,128,.25));background:var(--bg2,#1b1f24);box-shadow:0 12px 32px rgba(0,0,0,.22)}
.site-nav-item{display:flex;align-items:center;gap:12px;min-height:42px;padding:0 12px;border-radius:10px;font:400 15px var(--font-sans,sans-serif);color:var(--text,inherit);text-decoration:none}
a.site-nav-item:hover{background:var(--bg3,rgba(128,128,128,.14))}
a.site-nav-item:focus-visible{outline:2px solid var(--accent,#3d6b5b);outline-offset:-2px}
.site-nav-item.current{font-weight:700;cursor:default;background:var(--bg3,rgba(128,128,128,.14))}
.site-nav-label{flex:1}
.site-nav-mark{flex:none;width:12px;height:12px;border-radius:4px;background:var(--fach,var(--accent,#3d6b5b))}
.site-nav-check{color:var(--accent,#3d6b5b)}
`

function injectCss() {
  if (typeof document === 'undefined') return
  if (document.getElementById('lernseiten-sitenav-css')) return
  const s = document.createElement('style')
  s.id = 'lernseiten-sitenav-css'
  s.textContent = SITE_NAV_CSS
  document.head.appendChild(s)
}
