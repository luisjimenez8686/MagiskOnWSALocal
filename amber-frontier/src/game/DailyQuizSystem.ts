import { QUIZ } from './config'
import { asRec, posInt } from './ExpeditionSystem'
import { eats, isDinosaur, PALEO_FACTS, realMetres, TIMELINE, type Eats } from './paleoFacts'
import { PLANT_IDS, plantAllowed, PLANTS, type PlantId } from './paleoFlora'
import { cladeOf } from './progression/Cladogram'
import { isSpeciesId, PALEO, SPECIES_IDS, type SpeciesId } from './speciesCatalog'
import type { Rng } from './types'
import { mulberry } from './world/AtlasSystem'

/**
 * (L5·54) Pregunta Paleontológica del Día: una al día, siempre la misma para un mundo y un día dados, sacada de los datos reales de las
 * especies que ya se conocen. Acertar da un empujón al huevo y un fósil; fallar solo enseña la respuesta. El día lo da el calendario del
 * juego, que nunca retrocede: atrasar el reloj no trae otra pregunta. Lógica pura.
 */
export const QUIZ_KINDS = ['period', 'heavier', 'longer', 'older', 'diet', 'country', 'notDino', 'means', 'plant'] as const
export type QuizKind = (typeof QUIZ_KINDS)[number]

export interface QuizCard {
  day: number
  kind: QuizKind
  /** De quién se pregunta (null cuando las opciones son las protagonistas). */
  about: SpeciesId | null
  /** Especies, periodos, dietas, países o plantas, según la pregunta. */
  options: string[]
  /** Opción elegida; −1 = sin contestar. */
  picked: number
}

export interface QuizState {
  card: QuizCard | null
  right: number
  total: number
  /** Aciertos cobrados sin huevo en la incubadora: el empujón espera al siguiente. */
  owed: number
}

export const newQuizState = (): QuizState => ({ card: null, right: 0, total: 0, owed: 0 })

const PERIODS = ['permian', 'triassic', 'jurassic', 'cretaceous'] as const
/** Dietas que no se confunden entre sí: quien come carne puede comer pescado, y quien come de todo, cualquier cosa. */
const DIETS: readonly Eats[] = ['plants', 'meat', 'fish', 'insects', 'shells']
const COUNTRIES: readonly string[] = [...new Set(SPECIES_IDS.flatMap((id) => PALEO_FACTS[id].at))].sort()

const kilos = (id: SpeciesId): readonly [number, number] | null => PALEO_FACTS[id].kg
const isPlant = (v: string): v is PlantId => (PLANT_IDS as readonly string[]).includes(v)

/** ¿Vivió dentro de un solo periodo? (sin dudas en la frontera). */
function onePeriod(id: SpeciesId): boolean {
  const [from, to] = PALEO_FACTS[id].ma
  const p = TIMELINE.find(([name]) => name === PALEO[id][0])
  return p !== undefined && from <= p[1] + 1 && to >= p[2] - 1
}

/** La opción que gana a todas las demás con claridad, o −1. */
function best(options: readonly SpeciesId[], wins: (a: SpeciesId, b: SpeciesId) => boolean): number {
  return options.findIndex((a, i) => options.every((b, j) => i === j || wins(a, b)))
}
const outweighs = (a: SpeciesId, b: SpeciesId): boolean => {
  const x = kilos(a)
  const y = kilos(b)
  return x !== null && y !== null && x[0] >= y[1] * 1.4
}
const outgrows = (a: SpeciesId, b: SpeciesId): boolean => realMetres(a) >= realMetres(b) * 1.3
const predates = (a: SpeciesId, b: SpeciesId): boolean => PALEO_FACTS[a].ma[1] >= PALEO_FACTS[b].ma[0] + 5

/** Posición de la única respuesta correcta, o −1 si la pregunta no se sostiene. Sirve para hacerla, corregirla y comprobar lo guardado. */
export function quizAnswer(kind: QuizKind, about: SpeciesId | null, options: readonly string[]): number {
  if (new Set(options).size !== options.length) return -1
  const only = (hit: (v: string) => boolean): number => (options.filter(hit).length === 1 ? options.findIndex(hit) : -1)
  switch (kind) {
    case 'heavier': return options.every(isSpeciesId) ? best(options as SpeciesId[], outweighs) : -1
    case 'longer': return options.every(isSpeciesId) ? best(options as SpeciesId[], outgrows) : -1
    case 'older': return options.every(isSpeciesId) ? best(options as SpeciesId[], predates) : -1
    case 'notDino': return options.every(isSpeciesId) ? only((v) => isSpeciesId(v) && !isDinosaur(v)) : -1
    case 'plant': return options.every(isPlant) ? only((v) => isPlant(v) && PLANTS[v].ma[1] === 0) : -1
    case 'period': return about !== null && onePeriod(about) && options.every((v) => (PERIODS as readonly string[]).includes(v)) ? options.indexOf(PALEO[about][0]) : -1
    case 'diet': return about !== null && options.every((v) => (DIETS as readonly string[]).includes(v)) && !(options.includes('meat') && options.includes('fish')) ? options.indexOf(eats(about)) : -1
    case 'country': return about !== null && options.every((v) => COUNTRIES.includes(v)) ? only((v) => PALEO_FACTS[about].at.includes(v)) : -1
    case 'means': return about !== null && options.every(isSpeciesId) ? options.indexOf(about) : -1
  }
}

function shuffled<T>(list: readonly T[], r: Rng): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    const a = out[i] as T
    out[i] = out[j] as T
    out[j] = a
  }
  return out
}

/** Reúne opciones en las que solo una sea la buena: añade candidatas de una en una mientras la pregunta siga teniendo respuesta. */
function gather(kind: QuizKind, about: SpeciesId | null, first: readonly string[], from: readonly string[], r: Rng): string[] | null {
  const out = [...first]
  for (const v of from) {
    if (out.length >= QUIZ.options) break
    if (out.includes(v) || quizAnswer(kind, about, [...out, v]) < 0) continue
    out.push(v)
  }
  return out.length === QUIZ.options ? shuffled(out, r) : null
}

/** Una pregunta de un tipo, o null si con esas especies no se puede plantear. */
function ask(kind: QuizKind, pool: readonly SpeciesId[], r: Rng): Pick<QuizCard, 'about' | 'options'> | null {
  const cast = shuffled(pool, r)
  const make = (about: SpeciesId | null, first: readonly string[], from: readonly string[]): Pick<QuizCard, 'about' | 'options'> | null => {
    const options = gather(kind, about, first, from, r)
    return options && { about, options }
  }
  switch (kind) {
    case 'heavier': case 'longer': case 'older':
      for (const id of cast) {
        const q = make(null, [id], cast)
        if (q) return q
      }
      return null
    case 'notDino': {
      const odd = cast.find((id) => !isDinosaur(id))
      return odd ? make(null, [odd], cast.filter((id) => isDinosaur(id) && cladeOf(id) !== 'theropod').concat(cast.filter(isDinosaur))) : null
    }
    case 'plant': {
      const plants = shuffled(PLANT_IDS.filter(plantAllowed), r)
      const alive = plants.find((id) => PLANTS[id].ma[1] === 0)
      return alive ? make(null, [alive], plants) : null
    }
    case 'period':
      for (const id of cast) {
        const q = make(id, [PALEO[id][0]], shuffled(PERIODS, r))
        if (q) return q
      }
      return null
    case 'diet':
      for (const id of cast) {
        if (!DIETS.includes(eats(id))) continue
        const q = make(id, [eats(id)], shuffled(DIETS, r))
        if (q) return q
      }
      return null
    case 'country':
      for (const id of cast) {
        const home = shuffled(PALEO_FACTS[id].at, r)[0]
        const q = home === undefined ? null : make(id, [home], shuffled(COUNTRIES, r))
        if (q) return q
      }
      return null
    case 'means': {
      const id = cast[0]
      return id ? make(id, [id], shuffled(SPECIES_IDS.filter((x) => cladeOf(x) !== cladeOf(id)), r)) : null
    }
  }
}

/** La pregunta de un día en un mundo. `known`: especies del Álbum; con pocas, se completan con `more`. */
export function quizFor(day: number, seed: number, known: readonly SpeciesId[], more: readonly SpeciesId[] = SPECIES_IDS): QuizCard {
  const r = mulberry((seed ^ Math.imul(day, 0x9e3779b1) ^ QUIZ.salt) >>> 0)
  const pool = known.length >= QUIZ.pool ? known : [...new Set([...known, ...more])]
  // Los tipos van por turnos, barajados cada vez que se da la vuelta: no se repite el mismo dos días seguidos salvo al cambiar de ronda.
  const n = QUIZ_KINDS.length
  const round = shuffled(QUIZ_KINDS, mulberry((seed ^ Math.imul(Math.floor(day / n), 0x85ebca6b)) >>> 0))
  for (let i = 0; i < n; i++) {
    const kind = round[(day + i) % n] ?? 'period'
    const q = ask(kind, pool, r)
    if (q) return { day, kind, ...q, picked: -1 }
  }
  return { day, kind: 'plant', about: null, options: ['ginkgo', 'calamites', 'lepidodendron'], picked: -1 }
}

export type QuizResult = 'right' | 'wrong'

export class DailyQuizSystem {
  state: QuizState = newQuizState()

  /** Pone la pregunta del día si aún no está. Devuelve si es nueva. */
  ensure(day: number, seed: number, known: () => readonly SpeciesId[], more: readonly SpeciesId[]): boolean {
    if (day <= 0 || this.state.card?.day === day) return false
    this.state.card = quizFor(day, seed, known(), more)
    return true
  }

  /** La pregunta de hoy, si aún se puede contestar. */
  get open(): boolean {
    return this.state.card !== null && this.state.card.picked < 0
  }

  answer(i: number): QuizResult | null {
    const c = this.state.card
    if (!c || c.picked >= 0 || i < 0 || i >= c.options.length || !Number.isInteger(i)) return null
    c.picked = i
    this.state.total++
    if (i !== quizAnswer(c.kind, c.about, c.options)) return 'wrong'
    this.state.right++
    return 'right'
  }
}

/** Una pregunta guardada que ya no se sostenga (datos corregidos, texto manipulado) se descarta: se hará otra. */
function parseCard(v: unknown): QuizCard | null {
  const o = asRec(v)
  const kind = QUIZ_KINDS.find((k) => k === o['kind'])
  const raw = Array.isArray(o['options']) ? o['options'].filter((x): x is string => typeof x === 'string') : []
  const about = isSpeciesId(o['about']) ? o['about'] : null
  const day = posInt(o['day'], 0, 0, 10_000_000)
  if (!kind || day <= 0 || raw.length !== QUIZ.options || quizAnswer(kind, about, raw) < 0) return null
  const picked = o['picked']
  return { day, kind, about, options: raw, picked: typeof picked === 'number' && Number.isInteger(picked) && picked >= 0 && picked < raw.length ? picked : -1 }
}

export function parseQuiz(v: unknown): QuizState {
  const o = asRec(v)
  const total = posInt(o['total'], 0, 0, 1e6)
  return { card: parseCard(o['card']), total, right: posInt(o['right'], 0, 0, total), owed: posInt(o['owed'], 0, 0, 9) }
}
