import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { getHashDetail, setHashDetail } from './useHashTab'

// Fokus-Ansicht der Übungsblätter: immer EINE Aufgabe, darüber die Leiste mit
// Blatt- und Ansichtswahl und einem Strich pro Aufgabe, darunter die Aktionen
// (zurück, Lösung, verstanden, weiter). Tastatur: ← → wechseln die Aufgabe,
// T deckt den nächsten Tipp auf, L zeigt die Lösung, V markiert als verstanden.
// Der Stand steht im Hash: #uebung/<blatt>/<aufgabe>, #uebung/offen, #uebung/claude.

// ---------------------------------------------------------------------------
// Navigation (Hash-synchron)
// ---------------------------------------------------------------------------

export interface UebungsStand {
  /** 'blatt' oder eine Zusatz-Ansicht wie 'offen' / 'claude'. */
  ansicht: string
  blattId: string
  /** Aufgaben-Nummer im Blatt (Hash-Segment); undefined = erste Aufgabe. */
  aufgabe?: string
}

/**
 * Hält Ansicht, Blatt und Aufgabe des Übungsblatt-Tabs mit dem Hash synchron
 * (#<tab>/<blatt>/<aufgabe> bzw. #<tab>/<ansicht>). Reagiert auf hashchange
 * (Suche, Lernstand-Links, Zurück-Taste). `blattIds`/`ansichten` sollten
 * stabile Arrays sein (Modulebene).
 */
export function useUebungsNavigation(blattIds: readonly string[], ansichten: readonly string[] = [], tab = 'uebung') {
  const cfg = useRef({ blattIds, ansichten, tab })
  useEffect(() => {
    cfg.current = { blattIds, ansichten, tab }
  })

  const ausHash = useCallback((): Partial<UebungsStand> | null => {
    const { blattIds: ids, ansichten: views, tab: t } = cfg.current
    const d = getHashDetail()
    if (d.tab && d.tab !== t) return null
    if (d.blatt && views.includes(d.blatt)) return { ansicht: d.blatt, aufgabe: d.aufgabe }
    if (d.blatt && ids.includes(d.blatt)) return { ansicht: 'blatt', blattId: d.blatt, aufgabe: d.aufgabe }
    return null
  }, [])

  const [stand, setStand] = useState<UebungsStand>(() => {
    const h = ausHash()
    return { ansicht: h?.ansicht ?? 'blatt', blattId: h?.blattId ?? blattIds[0] ?? '', aufgabe: h?.aufgabe }
  })

  useEffect(() => {
    const onHash = () => {
      const h = ausHash()
      if (h) setStand(s => ({ ansicht: h.ansicht ?? s.ansicht, blattId: h.blattId ?? s.blattId, aufgabe: h.aufgabe }))
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [ausHash])

  // Ansichtswechsel beginnt bei der ersten Aufgabe der neuen Ansicht.
  const waehleAnsicht = useCallback(
    (ansicht: string) => {
      setStand(s => ({ ...s, ansicht, aufgabe: undefined }))
      setHashDetail(ansicht === 'blatt' ? stand.blattId : ansicht, undefined, cfg.current.tab)
    },
    [stand.blattId],
  )
  const geheZu = useCallback((blattId: string, aufgabe?: string) => {
    setStand({ ansicht: 'blatt', blattId, aufgabe })
    setHashDetail(blattId, aufgabe, cfg.current.tab)
  }, [])
  const waehleBlatt = useCallback((blattId: string) => geheZu(blattId), [geheZu])
  // Aufgabe innerhalb der aktuellen Ansicht (Blatt oder z. B. Claude-Aufgaben).
  const waehleAufgabe = useCallback(
    (aufgabe: string) => {
      setStand(s => ({ ...s, aufgabe }))
      setHashDetail(stand.ansicht === 'blatt' ? stand.blattId : stand.ansicht, aufgabe, cfg.current.tab)
    },
    [stand.ansicht, stand.blattId],
  )

  return { ...stand, waehleAnsicht, waehleBlatt, waehleAufgabe, geheZu }
}

// ---------------------------------------------------------------------------
// Tastenkürzel
// ---------------------------------------------------------------------------

function istEingabe(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

/** Ruft `aktionen[taste]` bei Tastendruck auf (ohne Strg/Alt/Meta, nicht in Eingabefeldern). */
export function useFokusTasten(aktionen: Partial<Record<string, () => void>>, aktiv = true) {
  const ref = useRef(aktionen)
  useEffect(() => {
    ref.current = aktionen
  })
  useEffect(() => {
    if (!aktiv) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented || istEingabe(e.target)) return
      if (document.querySelector('[aria-modal="true"]')) return
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      const f = ref.current[k]
      if (f) {
        e.preventDefault()
        f()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [aktiv])
}

// ---------------------------------------------------------------------------
// Leiste über der Aufgabe
// ---------------------------------------------------------------------------

export interface FokusEintrag {
  /** Done-Key bzw. eindeutiger Schlüssel der Aufgabe. */
  key: string
  /** Nummer im Hash (#uebung/<blatt>/<nr>) und Beschriftung des Strichs, z. B. „1b". */
  nr: string
  /** Abweichende Beschriftung des Strichs, z. B. „7b", wenn `nr` nur ein interner Schlüssel ist. */
  kurz?: string
  /** Name für Knöpfe und Screenreader, z. B. „Aufgabe 1b". */
  label: string
}

export function FokusLeiste({
  blaetter,
  blattId,
  onBlatt,
  ansichten,
  ansicht,
  onAnsicht,
  aufgaben,
  index = 0,
  onIndex,
  istVerstanden,
  gruppe,
}: {
  /** Auswahl der Blätter, Label z. B. „Blatt 0 · Präsenzaufgabe". */
  blaetter: { id: string; label: string }[]
  blattId: string
  onBlatt: (id: string) => void
  /** Ansichten, z. B. Nach Blatt / Noch offen (12) / Claude-Aufgaben. Eine einzige → keine Auswahl. */
  ansichten: { id: string; label: string }[]
  ansicht: string
  onAnsicht: (id: string) => void
  /** Aufgaben der aktuellen Ansicht (Blatt oder z. B. Claude-Aufgaben); fehlt → keine Striche. */
  aufgaben?: FokusEintrag[]
  index?: number
  onIndex?: (i: number) => void
  istVerstanden?: (key: string) => boolean
  /** Name der Strich-Gruppe für Screenreader; Standard „Aufgaben auf <Blatt>". */
  gruppe?: string
}) {
  const blattLabel = blaetter.find(b => b.id === blattId)?.label ?? ''
  const verstanden = aufgaben && istVerstanden ? aufgaben.reduce((n, a) => (istVerstanden(a.key) ? n + 1 : n), 0) : 0
  return (
    <div className="fk-leiste">
      <div className="fk-leiste-zeile">
        {ansicht === 'blatt' && (
          <select className="auswahl" aria-label="Blatt" value={blattId} onChange={e => onBlatt(e.target.value)}>
            {blaetter.map(b => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
        )}
        {ansichten.length > 1 && (
          <select className="auswahl" aria-label="Ansicht" value={ansicht} onChange={e => onAnsicht(e.target.value)}>
            {ansichten.map(a => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        )}
        {aufgaben && aufgaben.length > 0 && (
          <span className="fk-stand">
            <span className="fk-pos">
              Aufgabe {index + 1} von {aufgaben.length}
            </span>
            {istVerstanden && (
              <span className="fk-zaehler">
                {verstanden} / {aufgaben.length} verstanden
              </span>
            )}
          </span>
        )}
      </div>
      {aufgaben && aufgaben.length > 0 && (
        <div className="fk-segs" role="group" aria-label={gruppe ?? `Aufgaben auf ${blattLabel.split(' · ')[0]}`}>
          {aufgaben.map((a, i) => {
            const ok = istVerstanden?.(a.key) ?? false
            return (
              <button
                key={a.key}
                type="button"
                className={`fk-seg${ok ? ' ok' : ''}`}
                aria-current={i === index ? 'step' : undefined}
                aria-label={`${a.label}, ${ok ? 'verstanden' : 'noch offen'}`}
                onClick={() => onIndex?.(i)}
              >
                <span className="fk-strich" />
                {a.kurz ?? a.nr}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Rahmen um die aktuelle Aufgabe: Info-Zeile, Inhalt, Aktionen, Tastenhinweis
// ---------------------------------------------------------------------------

export function FokusRahmen({
  info,
  aufgaben,
  index,
  onIndex,
  istVerstanden,
  onVerstanden,
  hatLoesung,
  hatTipps = true,
  children,
}: {
  info?: ReactNode
  aufgaben: FokusEintrag[]
  index: number
  onIndex: (i: number) => void
  istVerstanden: (key: string) => boolean
  /** Fehlt → kein „Verstanden"-Knopf (z. B. wenn die Aufgabe selbst Teilaufgaben-Knöpfe hat). */
  onVerstanden?: (key: string) => void
  /** Hat die Aufgabe eine Lösung? Fehlt → immer. */
  hatLoesung?: (key: string) => boolean
  /** Für den Tastenhinweis „T nächster Tipp". */
  hatTipps?: boolean
  /** Inhalt der aktuellen Aufgabe; `loesung` = Lösung sichtbar. */
  children: (loesung: boolean) => ReactNode
}) {
  const aktuell = aufgaben[index]
  const [offeneLoesung, setOffeneLoesung] = useState<string | null>(null)
  const loesung = !!aktuell && offeneLoesung === aktuell.key
  const mitLoesung = !!aktuell && (hatLoesung ? hatLoesung(aktuell.key) : true)
  const ref = useRef<HTMLDivElement>(null)

  // Beim Aufgabenwechsel (und beim Öffnen, z. B. aus der langen „Noch offen"-Liste)
  // den Anfang der Aufgabe zeigen, falls er oberhalb des sichtbaren Bereichs liegt.
  useEffect(() => {
    const el = ref.current
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' })
  }, [index])

  const zurueck = index > 0 ? aufgaben[index - 1] : undefined
  const weiter = index < aufgaben.length - 1 ? aufgaben[index + 1] : undefined
  const toggleLoesung = () => aktuell && setOffeneLoesung(l => (l === aktuell.key ? null : aktuell.key))
  const toggleVerstanden = () => aktuell && onVerstanden?.(aktuell.key)

  useFokusTasten({
    ArrowLeft: () => zurueck && onIndex(index - 1),
    ArrowRight: () => weiter && onIndex(index + 1),
    l: () => mitLoesung && toggleLoesung(),
    v: () => onVerstanden && toggleVerstanden(),
  })

  if (!aktuell) return null

  return (
    <div className="fk" ref={ref}>
      {info && <div className="fk-info">{info}</div>}
      {children(loesung)}
      <div className="fk-aktionen">
        <SchrittKnopf ziel={zurueck} rueckwaerts onClick={() => onIndex(index - 1)} />
        <span className="fk-luecke" />
        {mitLoesung && (
          <button type="button" className="knopf" aria-expanded={loesung} onClick={toggleLoesung}>
            {loesung ? 'Lösung ausblenden' : 'Lösung anzeigen'} <kbd className="taste">L</kbd>
          </button>
        )}
        {onVerstanden && <VerstandenKnopf ok={istVerstanden(aktuell.key)} onClick={toggleVerstanden} />}
        <span className="fk-luecke" />
        <SchrittKnopf ziel={weiter} onClick={() => onIndex(index + 1)} />
      </div>
      <TastenHinweis tipps={hatTipps} loesung={mitLoesung} verstanden={!!onVerstanden} />
    </div>
  )
}

// „← Aufgabe 1b" / „Aufgabe 1d →"; am Anfang bzw. Ende deaktiviert.
function SchrittKnopf({ ziel, rueckwaerts = false, onClick }: { ziel?: FokusEintrag; rueckwaerts?: boolean; onClick: () => void }) {
  const text = ziel?.label ?? (rueckwaerts ? 'Anfang' : 'Ende')
  return (
    <button type="button" className="knopf" disabled={!ziel} onClick={onClick}>
      {rueckwaerts ? <span aria-hidden="true">←</span> : null}
      {text}
      {rueckwaerts ? null : <span aria-hidden="true">→</span>}
    </button>
  )
}

function VerstandenKnopf({ ok, onClick }: { ok: boolean; onClick: () => void }) {
  return (
    <button type="button" className={ok ? 'knopf knopf--rand' : 'knopf knopf--primaer'} aria-pressed={ok} onClick={onClick}>
      {ok ? 'Verstanden' : 'Als verstanden markieren'}
      {ok && (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      )}
      <kbd className="taste">V</kbd>
    </button>
  )
}

// Tastenkürzel unter der Aufgabe (auf Touch-Geräten ausgeblendet).
function TastenHinweis({ tipps, loesung, verstanden }: { tipps: boolean; loesung: boolean; verstanden: boolean }) {
  return (
    <p className="fk-tasten">
      {tipps && (
        <span>
          <kbd className="taste">T</kbd> nächster Tipp
        </span>
      )}
      {loesung && (
        <span>
          <kbd className="taste">L</kbd> Lösung
        </span>
      )}
      {verstanden && (
        <span>
          <kbd className="taste">V</kbd> verstanden
        </span>
      )}
      <span>
        <kbd className="taste">←</kbd> <kbd className="taste">→</kbd> Aufgabe wechseln
      </span>
      <span>
        <kbd className="taste">Strg K</kbd> Suche
      </span>
    </p>
  )
}

// ---------------------------------------------------------------------------
// Kopfzeile einer Aufgabe: Nummer, Chips, Status
// ---------------------------------------------------------------------------

export function FokusKopf({
  label,
  verstanden,
  children,
}: {
  label: ReactNode
  verstanden?: boolean
  /** Chips (FokusChip), z. B. Schwierigkeit und Thema. */
  children?: ReactNode
}) {
  return (
    <div className="fk-kopf">
      <span className="fk-nr">{label}</span>
      {children}
      {verstanden !== undefined && (
        <span className={`fk-status${verstanden ? ' ok' : ''}`}>{verstanden ? 'verstanden' : 'noch nicht verstanden'}</span>
      )}
    </div>
  )
}

export function FokusChip({ akzent = false, children }: { akzent?: boolean; children: ReactNode }) {
  return <span className={`fk-chip${akzent ? ' fk-chip--akzent' : ''}`}>{children}</span>
}

// ---------------------------------------------------------------------------
// Gestufte Tipps: einer nach dem anderen aufdecken (Taste T)
// ---------------------------------------------------------------------------

export interface TippStufe {
  titel: ReactNode
  /** Klartext des Titels für Knöpfe und Screenreader. */
  name: string
  inhalt: ReactNode
}

export function TippStufen({
  tipps,
  taste = false,
  wort = 'Tipp',
}: {
  tipps: TippStufe[]
  /** Taste T deckt den nächsten Tipp auf (nur eine Tipp-Gruppe pro Seite). */
  taste?: boolean
  wort?: string
}) {
  const [offen, setOffen] = useState(0)
  const mehr = () => setOffen(o => Math.min(o + 1, tipps.length))
  useFokusTasten({ t: mehr }, taste && offen < tipps.length)
  if (tipps.length === 0) return null
  const naechster = tipps[offen]
  return (
    <div className="fk-tipps" aria-live="polite">
      {tipps.slice(0, offen).map((t, i) => (
        <section key={t.name + i} className="fk-tipp" aria-label={`${wort} ${i + 1} von ${tipps.length}: ${t.name}`}>
          <div className="fk-tipp-kopf">
            <span>
              {wort} {i + 1} von {tipps.length} · {t.titel}
            </span>
            <span className="fk-punkte" aria-hidden="true">
              {tipps.map((x, j) => (
                <span key={x.name + j} className={j <= i ? 'an' : undefined} />
              ))}
            </span>
          </div>
          <div className="fk-tipp-inhalt">{t.inhalt}</div>
        </section>
      ))}
      {naechster && (
        <button type="button" className="knopf knopf--rand fk-tipp-knopf" onClick={mehr}>
          {offen === 0 ? `${wort} 1 anzeigen: ${naechster.name}` : `Nächster ${wort}: ${naechster.name}`}
          {taste && <kbd className="taste">T</kbd>}
        </button>
      )}
    </div>
  )
}

/** Verweise auf Referenz-Karten (#referenz/<id>) unter der Aufgabe. */
export function FokusVerweise({ verweise, tab = 'referenz' }: { verweise: { id: string; titel: ReactNode }[]; tab?: string }) {
  if (verweise.length === 0) return null
  return (
    <div className="fk-refs">
      {verweise.map(v => (
        <a key={v.id} className="fk-ref" href={`#${tab}/${v.id}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 5.5C6.5 4.3 9.5 4.3 12 6c2.5-1.7 5.5-1.7 8-.5V19c-2.5-1.2-5.5-1.2-8 .5-2.5-1.7-5.5-1.7-8-.5Z" />
          </svg>
          {v.titel}
        </a>
      ))}
    </div>
  )
}
