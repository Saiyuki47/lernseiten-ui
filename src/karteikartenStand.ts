import type { FlashCard } from './Flashcards'

// Gespeicherter Lernstand der Karteikarten (SM-2-Planung je Karte) – geteilt
// zwischen <Flashcards> und dem Lernstand der Übersicht („heute fällig").

export interface Sched {
  ef: number // Easiness-Faktor
  rep: number // Anzahl erfolgreicher Wiederholungen in Folge
  interval: number // Tage bis zur nächsten Fälligkeit
  due: number // fällig ab (Epochentag)
}
export type Sm2Store = Record<string, Sched>

const DAY = 86400000
export const todayDay = () => Math.floor(Date.now() / DAY)

// Pro Lernseite getrennt (wie die übrigen Tracker).
const storeKey = () => `flashcards:${(typeof document !== 'undefined' && document.title) || 'default'}`

export function readStore(): Sm2Store {
  try {
    const raw = localStorage.getItem(storeKey())
    if (raw) {
      const o = JSON.parse(raw)
      if (o && typeof o === 'object' && !Array.isArray(o)) return o as Sm2Store
    }
  } catch {
    /* ignorieren */
  }
  return {}
}
export function writeStore(s: Sm2Store) {
  try {
    localStorage.setItem(storeKey(), JSON.stringify(s))
  } catch {
    /* ignorieren */
  }
}

export const cardId = (c: FlashCard): string => c.id ?? c.front

export function buildQueue(cards: FlashCard[], store: Sm2Store, all: boolean): string[] {
  if (all) return cards.map(cardId)
  const t = todayDay()
  const due: string[] = []
  for (const c of cards) {
    const s = store[cardId(c)]
    if (!s || s.due <= t) due.push(cardId(c))
  }
  return due
}

/** Anzahl der heute fälligen Karten (noch nie geübte Karten zählen als fällig). */
export function faelligeKarten(cards: FlashCard[]): number {
  return buildQueue(cards, readStore(), false).length
}
