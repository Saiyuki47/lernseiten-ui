import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import type { FlashCard } from './Flashcards'
import type { QuizFrage } from './types'
import { faelligeKarten } from './karteikartenStand'
import { Uebersicht } from './Uebersicht'
import { useDoneTracker } from './useDoneTracker'
import { useQuizProgress } from './useQuizProgress'
import { useWrongTracker } from './useWrongTracker'

// Übersichts-Tab als Lernstand: erste offene Aufgabe, Gesamtstand, Fortschritt
// pro Übungsblatt, offene Aufgaben, Quiz-Fehler und fällige Karteikarten –
// darunter die eigene Übersicht.md. Alle Zahlen kommen aus dem localStorage
// dieses Browsers (dieselben Speicher wie Übungsblätter, Quiz und Karteikarten).
// Die Sprünge sind echte Links auf den Hash (#uebung/<blatt>/<aufgabe> usw.),
// useHashTab wechselt dann den Tab.

export interface LernstandAufgabe {
  /** Done-Key, genau wie im Übungsblatt-Tab. */
  key: string
  /** Sprungziel im Übungsblatt-Tab (Hash-Segment), z. B. „1b". */
  nr: string
  /** Anzeige, z. B. „Aufgabe 1b" oder „Aufgabe 3 (a)". */
  label: string
  titel?: string
  /** Zusatzzeile, z. B. „Präsenzaufgabe · Trigonometrie · einfach". */
  meta?: string
}

export interface LernstandBlatt {
  id: string
  /** Kurzname, z. B. „Blatt 0". */
  label: string
  /** Thema in einer Zeile (wird bei Bedarf gekürzt). */
  thema?: string
  aufgaben: LernstandAufgabe[]
}

interface Props {
  blaetter: LernstandBlatt[]
  quizFragen: QuizFrage[]
  karten?: FlashCard[]
  /** Eigene Übersicht.md der Seite („Über diese Seite"). */
  markdown: string
  /** Gezählte Einheit, Standard „Aufgaben" (Mathe: „Teilaufgaben"). */
  einheit?: string
  /** Zusatz-Ansicht im Übungsblatt-Tab, z. B. Claude-Aufgaben. */
  zusatz?: { label: string; anzahl: number; ansicht: string }
  /** Darstellung von Titeln/Themen (z. B. Formeln über MathText). */
  darstellen?: (text: string) => ReactNode
}

const RING_R = 42
const RING_U = 2 * Math.PI * RING_R

const hashLink = (...teile: string[]) => '#' + teile.map(encodeURIComponent).join('/')
const standard = (text: string) => text

/** Blattnamen ab dieser Länge (z. B. „Altklausur 2025/2026“) belegen Namens- und Themen-Spalte. */
const LANGER_NAME = 12

type Darstellen = (text: string) => ReactNode
interface Naechste {
  blatt: LernstandBlatt
  aufgabe: LernstandAufgabe
}
interface BlattStand {
  blatt: LernstandBlatt
  verstanden: number
}

export function Lernstand({ blaetter, quizFragen, karten, markdown, einheit = 'Aufgaben', zusatz, darstellen = standard }: Props) {
  const { done } = useDoneTracker()
  const { streak, today } = useQuizProgress()

  const stand = useMemo(() => {
    let gesamt = 0
    let verstanden = 0
    let naechste: Naechste | null = null
    const proBlatt: BlattStand[] = []
    for (const b of blaetter) {
      let v = 0
      for (const a of b.aufgaben) {
        if (done.has(a.key)) v++
        else if (!naechste) naechste = { blatt: b, aufgabe: a }
      }
      gesamt += b.aufgaben.length
      verstanden += v
      proBlatt.push({ blatt: b, verstanden: v })
    }
    return { gesamt, verstanden, naechste, proBlatt }
  }, [blaetter, done])
  const hatAufgaben = stand.gesamt > 0

  return (
    <div className="ls">
      <div className="ls-kopf">
        <h1>Dein Lernstand</h1>
        <p>Gespeichert nur in diesem Browser, ohne Konto.</p>
      </div>

      {hatAufgaben && (
        <div className="ls-raster">
          <Held naechste={stand.naechste} gesamt={stand.gesamt} einheit={einheit} darstellen={darstellen} done={done} />
          <Gesamtstand verstanden={stand.verstanden} gesamt={stand.gesamt} einheit={einheit} streak={streak} />
        </div>
      )}

      <div className="ls-raster">
        {hatAufgaben && <BlattListe proBlatt={stand.proBlatt} einheit={einheit} zusatz={zusatz} darstellen={darstellen} />}
        <Kacheln offen={hatAufgaben ? stand.gesamt - stand.verstanden : null} einheit={einheit} quizFragen={quizFragen} karten={karten} heute={today} />
      </div>

      <section className="card ls-ueber" aria-label="Über diese Seite">
        <p className="ls-kick">Über diese Seite</p>
        <Uebersicht markdown={markdown} eingebettet />
      </section>
    </div>
  )
}

// „Als Nächstes": erste offene Aufgabe mit Sprung dorthin – oder „Alles geschafft".
function Held({
  naechste: n,
  gesamt,
  einheit,
  darstellen,
  done,
}: {
  naechste: Naechste | null
  gesamt: number
  einheit: string
  darstellen: Darstellen
  done: Set<string>
}) {
  if (!n) {
    return (
      <section className="card ls-held ls-breit" aria-labelledby="ls-naechste">
        <div className="ls-held-text">
          <p className="ls-kick">Alles geschafft</p>
          <h2 id="ls-naechste">
            Alle {gesamt} {einheit} sind als verstanden markiert.
          </h2>
          <div className="ls-knoepfe">
            <a className="knopf" href={hashLink('uebung')}>
              Zu den Übungsblättern
            </a>
          </div>
        </div>
      </section>
    )
  }
  return (
    <section className="card ls-held ls-breit" aria-labelledby="ls-naechste">
      <div className="ls-held-text">
        <p className="ls-kick">Als Nächstes · erste offene Aufgabe</p>
        <p className="ls-wo">
          {n.blatt.label} · {n.aufgabe.label}
        </p>
        <h2 id="ls-naechste">{darstellen(n.aufgabe.titel ?? n.aufgabe.label)}</h2>
        {n.aufgabe.meta && <p className="ls-meta">{darstellen(n.aufgabe.meta)}</p>}
        <div className="ls-knoepfe">
          <a className="knopf knopf--primaer" href={hashLink('uebung', n.blatt.id, n.aufgabe.nr)}>
            Weiterüben
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </a>
          <a className="knopf" href={hashLink('uebung', n.blatt.id)}>
            {n.blatt.label} von vorn
          </a>
        </div>
      </div>
      <BlattMini blatt={n.blatt} aktuell={n.aufgabe.key} done={done} />
    </section>
  )
}

// Gesamtring („x %") und die Lernserie über alle Fächer.
function Gesamtstand({ verstanden, gesamt, einheit, streak }: { verstanden: number; gesamt: number; einheit: string; streak: number }) {
  const anteil = gesamt ? verstanden / gesamt : 0
  return (
    <section className="card ls-gesamt" aria-label="Gesamtstand">
      <p className="ls-kick">Gesamt</p>
      <div className="ls-ring">
        <svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true">
          <circle cx="48" cy="48" r={RING_R} fill="none" stroke="var(--bg3)" strokeWidth="10" />
          {anteil > 0 && (
            <circle
              cx="48"
              cy="48"
              r={RING_R}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${(anteil * RING_U).toFixed(1)} ${RING_U.toFixed(1)}`}
              transform="rotate(-90 48 48)"
            />
          )}
          <text x="48" y="53" textAnchor="middle" className="ls-ring-pct">
            {Math.round(anteil * 100)} %
          </text>
        </svg>
        <div>
          <p className="ls-zahl">
            {verstanden} / {gesamt}
          </p>
          <p className="ls-leise">{einheit} verstanden</p>
        </div>
      </div>
      <p className="ls-serie">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4" />
        </svg>
        {streak > 0 ? (
          <span>
            <b>
              {streak} {streak === 1 ? 'Tag' : 'Tage'}
            </b>{' '}
            am Stück gelernt
          </span>
        ) : (
          <span>Noch keine Lernserie</span>
        )}
        <span className="ls-leise ls-rechts">alle Fächer</span>
      </p>
    </section>
  )
}

// Fortschritt pro Übungsblatt; jede Zeile springt zum Blatt.
function BlattListe({
  proBlatt,
  einheit,
  zusatz,
  darstellen,
}: {
  proBlatt: BlattStand[]
  einheit: string
  zusatz?: Props['zusatz']
  darstellen: Darstellen
}) {
  // Namensspalte so breit wie der längste kurze Blattname (z. B. „WS 2015/16“);
  // längere Namen nehmen die Themen-Spalte mit ein.
  const kurz = proBlatt.map(p => p.blatt.label.length).filter(l => l <= LANGER_NAME)
  const labelBreite = { '--ls-label': `calc(${Math.max(6, ...kurz)}ch + 8px)` } as CSSProperties
  return (
    <section className="card ls-blaetter ls-breit" aria-labelledby="ls-blaetter-titel" style={labelBreite}>
      <div className="ls-blaetter-kopf">
        <h2 id="ls-blaetter-titel">Übungsblätter</h2>
        <span className="ls-leise">verstanden pro Blatt</span>
        <a className="ls-rechts" href={hashLink('uebung')}>
          Alle Blätter
        </a>
      </div>
      {proBlatt.map(({ blatt, verstanden }) => (
        <BlattZeile key={blatt.id} blatt={blatt} verstanden={verstanden} einheit={einheit} darstellen={darstellen} />
      ))}
      {zusatz && zusatz.anzahl > 0 && (
        <p className="ls-fuss">
          <span className="ls-leise">Dazu {zusatz.anzahl} Zusatzaufgaben in der Ansicht</span>
          <a href={hashLink('uebung', zusatz.ansicht)}>{zusatz.label}</a>
        </p>
      )}
    </section>
  )
}

function BlattZeile({ blatt, verstanden, einheit, darstellen }: BlattStand & { einheit: string; darstellen: Darstellen }) {
  const g = blatt.aufgaben.length
  const lang = blatt.label.length > LANGER_NAME
  return (
    <a
      className={lang ? 'ls-zeile ls-zeile--lang' : 'ls-zeile'}
      href={hashLink('uebung', blatt.id)}
      aria-label={`${blatt.label}: ${verstanden} von ${g} ${einheit} verstanden`}
    >
      <b>{blatt.label}</b>
      {!lang && <span className="ls-thema">{blatt.thema ? darstellen(blatt.thema) : ''}</span>}
      <span className="ls-balken" aria-hidden="true">
        <span style={{ width: `${g ? Math.round((verstanden / g) * 100) : 0}%` }} />
      </span>
      <span className="ls-wert">
        {verstanden} / {g}
      </span>
    </a>
  )
}

// Kacheln rechts: noch offene Aufgaben, Quiz-Fehler, fällige Karteikarten.
function Kacheln({
  offen,
  einheit,
  quizFragen,
  karten,
  heute,
}: {
  /** null = Seite ohne Übungsblätter (Kachel entfällt). */
  offen: number | null
  einheit: string
  quizFragen: QuizFrage[]
  karten?: FlashCard[]
  /** Heute richtig beantwortete Quizfragen (diese Seite). */
  heute: number
}) {
  const { wrongIds } = useWrongTracker()
  // Fälligkeit wird beim Öffnen der Übersicht einmal gelesen.
  const [faellig] = useState(() => (karten ? faelligeKarten(karten) : 0))
  const quizFalsch = useMemo(() => quizFragen.reduce((n, f) => (wrongIds.has(f.frage) ? n + 1 : n), 0), [quizFragen, wrongIds])

  return (
    <div className="ls-kacheln">
      {offen !== null && (
        <section className="card ls-kachel" aria-label="Noch offen">
          <p className="ls-kick">Noch offen</p>
          <p className="ls-kachel-zahl ls-kachel-zahl--offen">
            <span>{offen}</span>
            <span className="ls-leise">{einheit} ohne Haken, über alle Blätter</span>
          </p>
          {offen > 0 && (
            <a className="knopf knopf--klein" href={hashLink('uebung', 'offen')}>
              Ansehen
            </a>
          )}
        </section>
      )}
      <section className="card ls-kachel" aria-label="Quiz">
        <p className="ls-kick">Quiz</p>
        <p className="ls-kachel-zahl">
          <span>{quizFalsch}</span>
          <span className="ls-leise">{quizFalsch === 1 ? 'Frage' : 'Fragen'} zuletzt falsch beantwortet</span>
        </p>
        <p className="ls-leise">
          Heute {heute} richtig · {quizFragen.length} Fragen insgesamt
        </p>
        <a className="knopf knopf--klein" href={quizFalsch > 0 ? hashLink('quiz', 'falsche') : hashLink('quiz')}>
          {quizFalsch > 0 ? 'Fehler üben' : 'Quiz starten'}
        </a>
      </section>
      {karten && karten.length > 0 && (
        <section className="card ls-kachel" aria-label="Karteikarten">
          <p className="ls-kick">Karteikarten</p>
          <p className="ls-kachel-zahl">
            <span>{faellig}</span>
            <span className="ls-leise">{faellig === 1 ? 'Karte' : 'Karten'} heute zur Wiederholung fällig</span>
          </p>
          <a className="knopf knopf--klein" href={hashLink('karten')}>
            {faellig > 0 ? 'Wiederholen' : 'Karteikarten öffnen'}
          </a>
        </section>
      )}
    </div>
  )
}

// Kleine Blatt-Leiste neben „Als Nächstes": ein Strich pro Aufgabe, verstandene
// gefüllt, die nächste offene umrandet.
function BlattMini({ blatt, aktuell, done }: { blatt: LernstandBlatt; aktuell: string; done: Set<string> }) {
  const v = blatt.aufgaben.reduce((s, a) => (done.has(a.key) ? s + 1 : s), 0)
  return (
    <div className="ls-mini" aria-hidden="true">
      <p className="ls-leise">
        {blatt.label}: {v} von {blatt.aufgaben.length} verstanden
      </p>
      <div className="ls-mini-striche">
        {blatt.aufgaben.map(a => (
          <span key={a.key} className={a.key === aktuell ? 'jetzt' : done.has(a.key) ? 'ok' : undefined} />
        ))}
      </div>
    </div>
  )
}
