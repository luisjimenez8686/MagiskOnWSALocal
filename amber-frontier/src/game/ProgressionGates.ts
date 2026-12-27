/**
 * (L5·1) Revelación progresiva de la Tableta: cada módulo avanzado aparece cuando el juego lo pide por primera vez
 * (la mina, al llegar a una; la calibración, con el primer equipo de nivel 5...), y la Dra. Mar Arce lo presenta en una
 * línea. Lo destapado no se vuelve a tapar, ni con una Nueva Reserva. Lógica pura; se guarda en la sección `panels`.
 */
import { PANELS, VISIT } from './config'

export const PANEL_IDS = [
  'calibration', 'relics', 'pets', 'mine', 'sky', 'challenges', 'resonance', 'seeds', 'bones', 'rd',
  'services', 'inspection', 'trade', 'research', 'patents', 'clades', 'showcase', 'breeding', 'visit', 'pedestals', 'nightWatch',
] as const
export type PanelId = (typeof PANEL_IDS)[number]

/** Lo que hay ahora en el mundo (objeto reutilizado: se rellena una vez por segundo). */
export interface PanelFacts {
  /** Nivel de la mejor pieza de equipo. */
  gear: number
  relics: number
  /** Crías que podrían acompañar al equipo. */
  pets: number
  /** ¿Ha llegado ya a una bocamina / a un helipuerto? */
  mine: boolean
  sky: boolean
  /** Desafíos que se podrían empezar. */
  challenges: number
  pureAmber: number
  /** Huecos de rasgos abiertos entre todas las especies. */
  traitSlots: number
  bones: number
  parkLevel: number
  species: number
  /** Expediciones completadas. */
  runs: number
  research: boolean
  /** Crónica terminada, Nueva Reserva a mano o ya hecha. */
  patents: boolean
  seen: number
  /** Hallazgos únicos, inclusiones y copas. */
  showcase: number
  /** Especies con dos adultos o más. */
  pairs: number
  /** Piezas de la plaza ganadas. */
  pieces: number
}

export const newPanelFacts = (): PanelFacts => ({
  gear: 0, relics: 0, pets: 0, mine: false, sky: false, challenges: 0, pureAmber: 0, traitSlots: 0, bones: 0, parkLevel: 1, species: 0,
  runs: 0, research: false, patents: false, seen: 0, showcase: 0, pairs: 0, pieces: 0,
})

/** El hito natural de cada módulo. */
const REACHED: Readonly<Record<PanelId, (f: PanelFacts) => boolean>> = {
  calibration: (f) => f.gear >= PANELS.gear,
  relics: (f) => f.relics > 0,
  pets: (f) => f.pets > 0,
  mine: (f) => f.mine,
  sky: (f) => f.sky,
  challenges: (f) => f.challenges > 0,
  resonance: (f) => f.pureAmber >= PANELS.pureAmber,
  seeds: (f) => f.traitSlots > 0,
  bones: (f) => f.bones > 0,
  rd: (f) => f.parkLevel >= PANELS.rdPark,
  services: (f) => f.parkLevel >= PANELS.servicesPark,
  inspection: (f) => f.species >= PANELS.inspectSpecies,
  trade: (f) => f.runs >= PANELS.tradeRuns,
  research: (f) => f.research,
  patents: (f) => f.patents,
  clades: (f) => f.seen >= PANELS.cladeSeen,
  showcase: (f) => f.showcase > 0,
  breeding: (f) => f.pairs > 0,
  visit: (f) => f.species >= VISIT.species,
  pedestals: (f) => f.pieces > 0,
  nightWatch: (f) => f.runs >= PANELS.watchRuns,
}

export interface PanelState {
  /** Destapados, en el orden en que aparecieron. */
  open: PanelId[]
  /** De ellos, los que la Dra. Mar Arce ya ha presentado (o que ya estaban en una partida anterior). */
  told: PanelId[]
}

export const newPanelState = (): PanelState => ({ open: [], told: [] })

function ids(v: unknown): PanelId[] {
  return Array.isArray(v) ? PANEL_IDS.filter((id) => v.includes(id)) : []
}

/** null = partida anterior a los módulos tapados: lo que ya cumpla su hito se destapa sin presentaciones. */
export function parsePanels(v: unknown): PanelState | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const open = ids(o['open'])
  return { open, told: ids(o['told']).filter((id) => open.includes(id)) }
}

export class ProgressionGates {
  state: PanelState = newPanelState()
  /** Segundos hasta poder presentar el siguiente módulo: nunca dos tarjetas seguidas. */
  private wait = 0

  isOpen(id: PanelId): boolean {
    return this.state.open.includes(id)
  }

  /** Destapa lo que haya cumplido su hito. `quiet` = sin presentarlo. Devuelve si cambió algo. */
  check(f: PanelFacts, quiet = false): boolean {
    let changed = false
    for (const id of PANEL_IDS) {
      if (this.isOpen(id) || !REACHED[id](f)) continue
      this.state.open.push(id)
      if (quiet) this.state.told.push(id)
      changed = true
    }
    return changed
  }

  /** Un segundo más desde la última presentación. */
  second(): void {
    if (this.wait > 0) this.wait--
  }

  /** El siguiente módulo por presentar, o null si no hay ninguno o es pronto. */
  next(): PanelId | null {
    if (this.wait > 0) return null
    return this.state.open.find((id) => !this.state.told.includes(id)) ?? null
  }

  /** Su tarjeta ya se ha enseñado. */
  tell(id: PanelId): void {
    if (!this.isOpen(id) || this.state.told.includes(id)) return
    this.state.told.push(id)
    this.wait = PANELS.gap
  }
}
