import { useState, useEffect, useCallback, useRef } from 'react'

// Hash-Format: #<tab>/<blatt>/<aufgabe>. Der Tab steht im ersten Segment,
// optionale Tief-Link-Infos (Blatt + Aufgabe) folgen dahinter.
const rawHash = () => (typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '') : '')
function seg(i: number): string | undefined {
  const s = rawHash().split('/')[i]
  if (s == null) return undefined
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

// Hält einen Tab-Zustand mit dem URL-Hash synchron (erstes Segment): teilbar und
// übersteht den Reload. `allowed` = erlaubte Werte (unbekannte → `fallback`).
//
//   const [tab, setTab] = useHashTab(['uebung','quiz'] as const, 'uebung')
export function useHashTab<T extends string>(allowed: readonly T[], fallback: T): [T, (v: T) => void] {
  // `cfg` hält immer die aktuellen allowed/fallback für die Handler unten. Das
  // Schreiben passiert nach dem Commit (Effect), nicht während des Renders –
  // der useState-Initializer `parse` liest ohnehin den frischen useRef-Startwert.
  const cfg = useRef({ allowed, fallback })
  useEffect(() => { cfg.current = { allowed, fallback } })

  const parse = (): T => {
    const h = (seg(0) ?? '') as T
    return cfg.current.allowed.includes(h) ? h : cfg.current.fallback
  }

  const [value, setValue] = useState<T>(parse)

  useEffect(() => {
    const onHash = () => {
      const h = (seg(0) ?? '') as T
      setValue(cfg.current.allowed.includes(h) ? h : cfg.current.fallback)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Tab-Wechsel setzt den Hash neu (verwirft Blatt/Aufgabe – sind tab-spezifisch).
  const set = useCallback((v: T) => {
    if (seg(0) !== v) window.location.hash = encodeURIComponent(v)
    setValue(v)
  }, [])

  return [value, set]
}

// Wie useHashTab, aber für einen UNTERtab innerhalb eines Tabs: hält den Zustand
// mit dem ZWEITEN Hash-Segment synchron (#<tab>/<untertab>) – analog zum
// Blatt/Aufgabe-Deep-Link der Übungsblätter. Damit ist z. B. die im Hilfsmittel-
// Tab gewählte Formelsammlung teilbar und übersteht den Reload. Der Wechsel
// schreibt per replaceState (kein History-Eintrag, kein hashchange) und behält
// den aktuellen Tab (erstes Segment) bei. `allowed` = erlaubte Werte
// (unbekannte/leere → `fallback`).
//
//   const [fs, setFs] = useHashSubTab(['claude','madis','rezepte'] as const, 'claude')
export function useHashSubTab<T extends string>(allowed: readonly T[], fallback: T): [T, (v: T) => void] {
  // Siehe useHashTab: aktuelle allowed/fallback nach dem Commit festhalten.
  const cfg = useRef({ allowed, fallback })
  useEffect(() => { cfg.current = { allowed, fallback } })

  const parse = (): T => {
    const h = (seg(1) ?? '') as T
    return cfg.current.allowed.includes(h) ? h : cfg.current.fallback
  }

  const [value, setValue] = useState<T>(parse)

  useEffect(() => {
    const onHash = () => {
      const h = (seg(1) ?? '') as T
      setValue(cfg.current.allowed.includes(h) ? h : cfg.current.fallback)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Untertab-Wechsel schreibt das zweite Segment (Tab bleibt erhalten).
  const set = useCallback((v: T) => {
    setValue(v)
    setHashDetail(v)
  }, [])

  return [value, set]
}

// Liest die Tief-Link-Teile aus dem Hash (#tab/blatt/aufgabe).
export function getHashDetail(): { tab: string; blatt?: string; aufgabe?: string } {
  return { tab: seg(0) ?? '', blatt: seg(1), aufgabe: seg(2) }
}

// Schreibt Blatt/Aufgabe in den Hash und behält den Tab (erstes Segment).
// history.replaceState → kein neuer History-Eintrag, kein hashchange-Event.
export function setHashDetail(blatt?: string, aufgabe?: string, tab?: string): void {
  if (typeof window === 'undefined') return
  const t = tab || seg(0) || 'uebung'
  const parts = [encodeURIComponent(t)]
  if (blatt) {
    parts.push(encodeURIComponent(blatt))
    if (aufgabe) parts.push(encodeURIComponent(aufgabe))
  }
  const next = '#' + parts.join('/')
  if (window.location.hash !== next) history.replaceState(null, '', next)
}

// Deep-Linking für Aufgabenlisten: scrollt zur in der URL genannten Aufgabe und
// schreibt laufend die oben sichtbare Aufgabe in den Hash.
// `blattId` = aktuell gewähltes Blatt. Rückgabe: ref für den Aufgaben-Container;
// jede Aufgaben-Karte braucht das Attribut `data-aufgabe="<nr>"`.
export function useTaskDeepLink<E extends HTMLElement = HTMLDivElement>(blattId: string, tab = 'uebung') {
  const ref = useRef<E>(null)

  // Zur im Hash genannten Aufgabe springen: beim Laden, beim Blattwechsel (z. B.
  // wenn die App nach einem Sprung aus der Suche das Blatt wechselt) und bei
  // späteren Hash-Änderungen (Suche, Zurück-Taste), solange der Hash GENAU dieses
  // Blatt nennt – eine gleichnamige Aufgabe auf einem anderen Blatt ist nicht gemeint.
  useEffect(() => {
    let raf = 0
    const springe = () => {
      const d = getHashDetail()
      const root = ref.current
      if (!d.aufgabe || !root) return
      if ((d.tab && d.tab !== tab) || d.blatt !== blattId) return
      const el = [...root.querySelectorAll<HTMLElement>('[data-aufgabe]')].find(
        c => c.dataset.aufgabe === d.aufgabe,
      )
      if (!el) return
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }))
    }
    springe()
    window.addEventListener('hashchange', springe)
    return () => {
      window.removeEventListener('hashchange', springe)
      cancelAnimationFrame(raf)
    }
  }, [blattId, tab])

  // Oben sichtbare Aufgabe laufend in den Hash schreiben (Neu-Beobachtung je Blatt).
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const cards = [...root.querySelectorAll<HTMLElement>('[data-aufgabe]')]
    if (cards.length === 0) return
    let last = ''
    const update = () => {
      // Beim Tab-Wechsel feuert der Observer noch während des Unmounts (Karten
      // sind schon aus dem Dokument, alle Rects 0) – dann würde der Hash des
      // NEUEN Tabs mit #<tab>/blatt/aufgabe überschrieben. Nicht schreiben,
      // wenn die Karten nicht mehr hängen oder ein anderer Tab im Hash steht.
      if (!root.isConnected) return
      const aktiverTab = getHashDetail().tab
      if (aktiverTab && aktiverTab !== tab) return
      // unterste Karte, deren Oberkante schon (fast) am oberen Rand anliegt
      // (= die oben sichtbare); vor dem Scrollen die erste Karte.
      let chosen = cards[0]
      const line = 24
      for (const c of cards) {
        if (c.getBoundingClientRect().top <= line) chosen = c
        else break
      }
      const nr = chosen?.dataset.aufgabe
      if (!nr || nr === last) return
      // Saubere URL (ohne Detail) am Seitenanfang sauber lassen: der Klick auf
      // den Titel führt zur cleanen URL, und die soll nicht sofort wieder mit
      // #tab/blatt/aufgabe überschrieben werden. Erst echtes Scrollen (oben
      // sichtbare Karte ist nicht mehr die erste) aktiviert das Mitschreiben.
      if (!getHashDetail().blatt && chosen === cards[0]) return
      last = nr
      setHashDetail(blattId, nr, tab)
    }
    const io = new IntersectionObserver(update, { threshold: [0, 1] })
    for (const c of cards) io.observe(c)
    return () => io.disconnect()
  }, [blattId, tab])

  return ref
}
