// Ein noch nicht als „verstanden" markierter Eintrag. Granularität bestimmt die
// App (Mathe: pro Teilaufgabe, andere: pro Aufgabe) – hier nur generisch gelistet.
export interface OffenItem {
  /** Stabiler Schlüssel (= Done-Tracking-Key der App). */
  key: string
  blattId: string
  /** Überschrift der Blatt-Gruppe, z. B. „Blatt 3 — Mengen". */
  blattLabel: string
  /** Sprungziel (Aufgaben-Nummer im Blatt, Hash-Segment). */
  aufgabeNr: string
  /** Zeilen-Text, z. B. „Aufgabe 3 (a)" oder „Aufgabe 3". */
  label: string
}

// Liste aller noch offenen (nicht verstandenen) Einträge, nach Blatt gruppiert.
// Jeder Eintrag führt über `onGo` zum Blatt + zur Aufgabe in der Fokus-Ansicht.
export function OffeneAufgaben({
  items,
  onGo,
}: {
  items: OffenItem[]
  onGo: (blattId: string, aufgabeNr: string) => void
}) {
  if (items.length === 0) {
    return (
      <div className="card offen-leer">
        <p className="offen-leer-titel">Alles als verstanden markiert.</p>
        <p>Sobald du eine Aufgabe wieder offen lässt, taucht sie hier auf.</p>
      </div>
    )
  }

  const groups: { blattId: string; blattLabel: string; items: OffenItem[] }[] = []
  const byBlatt = new Map<string, { blattId: string; blattLabel: string; items: OffenItem[] }>()
  for (const it of items) {
    let g = byBlatt.get(it.blattId)
    if (!g) {
      g = { blattId: it.blattId, blattLabel: it.blattLabel, items: [] }
      byBlatt.set(it.blattId, g)
      groups.push(g)
    }
    g.items.push(it)
  }

  return (
    <div className="offen">
      {groups.map(g => (
        <section key={g.blattId} className="card offen-gruppe" aria-label={g.blattLabel}>
          <h3>
            {g.blattLabel}
            <span className="offen-anzahl">{g.items.length} offen</span>
          </h3>
          <ul>
            {g.items.map(it => (
              <li key={it.key}>
                <span className="offen-punkt" aria-hidden="true" />
                <span className="offen-label">{it.label}</span>
                <button
                  type="button"
                  className="knopf knopf--klein"
                  aria-label={`Zur Aufgabe: ${g.blattLabel}, ${it.label}`}
                  onClick={() => onGo(it.blattId, it.aufgabeNr)}
                >
                  Zur Aufgabe
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
