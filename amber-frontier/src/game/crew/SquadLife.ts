/**
 * (L5·61, 67, 68, 70) La vida del equipo más allá de sus números: cómo se llama cada cual, las páginas de su diario, sus
 * insignias de servicio y las cartas que manda la Dra. Mar Arce. Sobrevive a la Nueva Reserva: lo escrito, escrito está.
 * Lógica pura.
 */
import { DIARY_LEVELS, LETTER, SERVICE_GOAL, SQUAD_NAME_MAX } from '../config'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'
import { cleanText } from '../text'

/** Cartas de la doctora, en el orden en que suelen llegar. */
export const LETTER_IDS = ['crystal', 'species', 'mine', 'sky', 'focus'] as const
export type LetterId = (typeof LETTER_IDS)[number]

/** Lo que mide cada insignia: tres por persona, ligadas a su oficio. */
export const SERVICE = {
  tracker: ['studies', 'sectors', 'km'],
  vet: ['rescues', 'hatched', 'cares'],
  photographer: ['stars3', 'photos', 'portraits'],
  paleontologist: ['blocks', 'digs', 'inclusions'],
  ranger: ['contained', 'incidents', 'drills'],
  engineer: ['calibrations', 'spans', 'techs'],
} as const satisfies Readonly<Record<SpecialistId, readonly [string, string, string]>>
export type ServiceStat = (typeof SERVICE)[SpecialistId][number]
export const SERVICE_STATS: readonly ServiceStat[] = SPECIALIST_IDS.flatMap((id) => [...SERVICE[id]])

export type ServiceFacts = Record<ServiceStat, number>
export type LetterFacts = Record<LetterId, number>

export const newServiceFacts = (): ServiceFacts => Object.fromEntries(SERVICE_STATS.map((k) => [k, 0])) as ServiceFacts
export const newLetterFacts = (): LetterFacts => ({ crystal: 0, species: 0, mine: 0, sky: 0, focus: 0 })

export interface SquadLife {
  /** Nombre propio; quien no lo tiene se llama por su oficio. */
  names: Partial<Record<SpecialistId, string>>
  /** Páginas de diario escritas (0–5). */
  pages: Record<SpecialistId, number>
  /** Hasta qué página se ha leído cada diario. */
  read: Record<SpecialistId, number>
  /** Insignias ganadas (un bit por cada una de las tres). */
  medals: Record<SpecialistId, number>
  /** Cartas recibidas y el día en que llegaron ('' = antes de que se guardaran). */
  letters: Partial<Record<LetterId, string>>
}

const zeros = (): Record<SpecialistId, number> => ({ tracker: 0, vet: 0, photographer: 0, paleontologist: 0, ranger: 0, engineer: 0 })

export function newSquadLife(): SquadLife {
  return { names: {}, pages: zeros(), read: zeros(), medals: zeros(), letters: {} }
}

/** Páginas que da para escribir a ese nivel. */
export function pagesAt(level: number): number {
  let n = 0
  for (const need of DIARY_LEVELS) if (level >= need) n++
  return n
}

/** Escribe lo que falte. Devuelve si hay página nueva. */
export function writeDiary(s: SquadLife, id: SpecialistId, level: number): boolean {
  const n = pagesAt(level)
  if (n <= s.pages[id]) return false
  s.pages[id] = n
  return true
}

/** Quedan páginas por leer en ese diario. */
export const hasNews = (s: SquadLife, id: SpecialistId): boolean => s.read[id] < s.pages[id]

/** Páginas sin leer entre los seis (para el punto de novedad de la pestaña). */
export function unreadPages(s: SquadLife): number {
  let n = 0
  for (const id of SPECIALIST_IDS) n += Math.max(0, s.pages[id] - s.read[id])
  return n
}

export function readDiary(s: SquadLife, id: SpecialistId): void {
  s.read[id] = s.pages[id]
}

export const hasMedal = (s: SquadLife, id: SpecialistId, i: number): boolean => ((s.medals[id] >> i) & 1) === 1

export function medalCount(s: SquadLife, id: SpecialistId): number {
  let n = 0
  for (let i = 0; i < 3; i++) if (hasMedal(s, id, i)) n++
  return n
}

export interface NewMedal {
  readonly id: SpecialistId
  readonly i: number
}

/** Prende las insignias que se acaben de merecer (una ganada no se pierde aunque su cuenta vuelva a cero). */
export function awardMedals(s: SquadLife, f: ServiceFacts, out: NewMedal[]): NewMedal[] {
  out.length = 0
  for (const id of SPECIALIST_IDS) {
    for (let i = 0; i < 3; i++) {
      const k = SERVICE[id][i] as ServiceStat
      if (hasMedal(s, id, i) || f[k] < SERVICE_GOAL[k]) continue
      s.medals[id] |= 1 << i
      out.push({ id, i })
    }
  }
  return out
}

/** Guarda las cartas que tocan con la fecha de hoy. */
export function sendLetters(s: SquadLife, f: LetterFacts, day: string, out: LetterId[]): LetterId[] {
  out.length = 0
  for (const id of LETTER_IDS) {
    if (s.letters[id] !== undefined || f[id] < LETTER[id]) continue
    s.letters[id] = day
    out.push(id)
  }
  return out
}

/** Cartas recibidas (para el aviso de novedades). */
export function letterCount(s: SquadLife): number {
  let n = 0
  for (const id of LETTER_IDS) if (s.letters[id] !== undefined) n++
  return n
}

/** Un nombre de equipo: corto, en una línea y sin llaves (los textos las usan para sus huecos). '' = el de su oficio. */
export const cleanName = (v: string): string => cleanText(v, SQUAD_NAME_MAX, '{}<>|')

export function rename(s: SquadLife, id: SpecialistId, name: string): void {
  const n = cleanName(name)
  if (n === '') delete s.names[id]
  else s.names[id] = n
}

const rec = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const int = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0)

/** null = partida anterior a la sección: lo que ya cumpla entra sin avisar. Nunca lanza. */
export function parseSquadLife(v: unknown): SquadLife | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null
  const o = v as Record<string, unknown>
  const out = newSquadLife()
  const names = rec(o['names'])
  const pages = rec(o['pages'])
  const read = rec(o['read'])
  const medals = rec(o['medals'])
  for (const id of SPECIALIST_IDS) {
    const n = names[id]
    if (typeof n === 'string') rename(out, id, n)
    out.pages[id] = int(pages[id], DIARY_LEVELS.length)
    out.read[id] = int(read[id], out.pages[id])
    out.medals[id] = int(medals[id], 1e9) & 7
  }
  const letters = rec(o['letters'])
  for (const id of LETTER_IDS) {
    const day = letters[id]
    if (typeof day === 'string') out.letters[id] = /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : ''
  }
  return out
}
