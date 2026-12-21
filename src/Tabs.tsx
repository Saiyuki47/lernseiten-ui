import type { ReactNode } from 'react'

// Geteilte Tab-Leiste (Bereiche der Lernseite): rendert die Buttons; die
// Tab-Liste (id/label/icon) kommt aus tabDefs. Steht im Kopf (Header-Prop
// `navigation`); der aktive Bereich ist unterstrichen. Nutzt die CSS-Klassen
// `.tabs`/`.tab` (in der gemeinsamen styles.css).
export interface TabDef<T extends string = string> {
  id: T
  label: string
  icon?: ReactNode
}

interface Props<T extends string> {
  tabs: readonly TabDef<T>[]
  activeTab: T
  onTabChange: (tab: T) => void
}

export function Tabs<T extends string>({ tabs, activeTab, onTabChange }: Props<T>) {
  return (
    <nav className="tabs" aria-label="Bereiche">
      {tabs.map(tab => (
        <button
          key={tab.id}
          type="button"
          className={`tab${activeTab === tab.id ? ' active' : ''}`}
          aria-current={activeTab === tab.id ? 'page' : undefined}
          onClick={() => onTabChange(tab.id)}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </nav>
  )
}
