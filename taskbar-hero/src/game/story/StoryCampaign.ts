import { EXPEDITION } from '../config'
import type { ExpeditionState } from '../world/ExpeditionSystem'
import type { PlayableRegionId } from '../world/RegionRegistry'

/**
 * Crónica del Reino: la trama principal. Datos y reglas puras (sin DOM).
 *
 * Los actos se desbloquean con el avance real (primera expedición completada en cada región,
 * Sello de la Ciudadela Astral, primera Ascensión), así que no hace falta migración: un guardado
 * antiguo ve al instante los actos que ya "vivió". Solo se persiste qué actos se leyeron y
 * cuáles ya se anunciaron con un aviso.
 */

export type CharacterId = 'hero' | 'aldric' | 'ondo' | 'lyra' | 'maela' | 'corvin' | 'selene' | 'eclipse'

export interface StoryCharacter {
  name: string
  title: string
  icon: string
  color: string
}

export const CHARACTERS: Readonly<Record<CharacterId, StoryCharacter>> = {
  hero: { name: 'Tú', title: 'Héroe del Reino', icon: '⚔️', color: '#93c5fd' },
  aldric: { name: 'Sir Aldric', title: 'Caballero Mentor', icon: '🛡️', color: '#fde68a' },
  ondo: { name: 'Fray Ondo', title: 'Cronista del Reino', icon: '📜', color: '#e7e5e4' },
  lyra: { name: 'Lyra Hojaplata', title: 'Cartógrafa Élfica', icon: '🗺️', color: '#86efac' },
  maela: { name: 'Maela Yunquefuerte', title: 'Herrera Enana', icon: '🔨', color: '#fb923c' },
  corvin: { name: 'Corvin el Tuerto', title: 'Capitán Fantasma', icon: '🏴‍☠️', color: '#5eead4' },
  selene: { name: 'Selene', title: 'Oráculo de las Estrellas', icon: '🔮', color: '#c4b5fd' },
  eclipse: { name: 'Rey Eclipsado', title: 'Primer Rey del Reino', icon: '👑', color: '#e879f9' },
}

export interface StoryLine {
  speaker: CharacterId
  text: string
}

/** Condición de desbloqueo de un acto. */
export type ActTrigger =
  | { kind: 'start' }
  | { kind: 'region'; region: PlayableRegionId; tier: number }
  | { kind: 'ascended' }

export interface StoryAct {
  id: string
  title: string
  trigger: ActTrigger
  /** Pista para la lista cuando aún está bloqueado. */
  hint: string
  lines: readonly StoryLine[]
}

const L = (speaker: CharacterId, text: string): StoryLine => ({ speaker, text })

export const ACTS: readonly StoryAct[] = [
  {
    id: 'prologue',
    title: 'Prólogo · La vela del cronista',
    trigger: { kind: 'start' },
    hint: '',
    lines: [
      L('ondo', 'Año 312 de la Corona. Escribo esta Crónica a la luz de una vela: el Reino se oscurece y nadie sabe por qué.'),
      L('aldric', 'Tú. Sí, tú, el que no se rinde frente a su escritorio. Los orcos queman la frontera y necesito una espada más.'),
      L('aldric', 'Cada tarea que terminas aviva tu fuerza. Cada descanso, tu espíritu. Así luchan los héroes de esta era.'),
      L('hero', '¿Y por dónde empiezo?'),
      L('lyra', 'Por el Bosque. Toma mi mapa: lo que conquistes, lo dibujaré. Lo que no… también, pero en rojo.'),
    ],
  },
  {
    id: 'forest',
    title: 'Acto I · Los que huían',
    trigger: { kind: 'region', region: 'forest', tier: 1 },
    hint: 'Completa una expedición en la Frontera del Bosque.',
    lines: [
      L('aldric', 'El Caudillo cayó. Pero fíjate en sus huellas: los orcos no atacaban. HUÍAN.'),
      L('lyra', 'Sus mapas señalan las Catacumbas del Juramento. Alguien grabó allí runas de fuego.'),
      L('ondo', 'Anoto: «El héroe salvó la frontera y descubrió que la frontera era solo el principio».'),
    ],
  },
  {
    id: 'catacombs',
    title: 'Acto II · La tumba sin nombre',
    trigger: { kind: 'region', region: 'catacombs', tier: 1 },
    hint: 'Completa una expedición en las Catacumbas del Juramento.',
    lines: [
      L('lyra', 'Los muertos guardaban la cripta de los Reyes… menos una tumba. Vacía. Con el nombre borrado a cincel.'),
      L('aldric', '…Hay tumbas que es mejor no abrir, chico.'),
      L('ondo', 'Sir Aldric se negó a hablar del rey sin nombre. Lo anoto, por si acaso.'),
      L('lyra', 'Los cultistas trabajaban para alguien en el este. En la Fragua del Dragón.'),
    ],
  },
  {
    id: 'volcano',
    title: 'Acto III · El yunque recuperado',
    trigger: { kind: 'region', region: 'volcano', tier: 1 },
    hint: 'Completa una expedición en la Fragua del Dragón.',
    lines: [
      L('maela', '¡Por mi barba! ¡Mis forjas vuelven a arder! Ese dragón llevaba un siglo durmiendo sobre mi yunque.'),
      L('maela', 'Te debo una. Tráeme tu botín de tres en tres y lo fundiré en algo mejor, como manda la tradición enana.'),
      L('maela', 'Y mira esto: escamas azules entre la ceniza. Hay otro dragón. Al norte.'),
    ],
  },
  {
    id: 'tundra',
    title: 'Acto IV · La joya negra',
    trigger: { kind: 'region', region: 'tundra', tier: 1 },
    hint: 'Completa una expedición en la Ciudadela de Escarcha.',
    lines: [
      L('ondo', 'Los caballeros no-muertos juraron lealtad a un rey que ya no existe. Pero ¿cuál?'),
      L('aldric', 'La Corona del Reino brilla de nuevo… salvo su joya central. Está negra, como si algo se hubiera tragado su luz.'),
      L('lyra', 'El mar ruge al oeste. Mis mapas antiguos llaman a esa costa «el lugar donde se ahogan las estrellas».'),
    ],
  },
  {
    id: 'coast',
    title: 'Acto V · La tripulación ahogada',
    trigger: { kind: 'region', region: 'abyssal_coast', tier: 1 },
    hint: 'Completa una expedición en la Costa Abisal.',
    lines: [
      L('corvin', 'Arr… ¿un vivo? Hacía siglos que no veía uno. Mi tripulación y yo servimos al Leviatán… hasta hoy.'),
      L('corvin', 'El Rey que devora la luz nos prometió la eternidad. Nos dio esto: una eternidad bajo el agua.'),
      L('corvin', 'Toma la llave de cristal que guardaba la bestia. Abre la Ciudadela del cielo. Y, héroe… húndelo por nosotros.'),
    ],
  },
  {
    id: 'astral',
    title: 'Acto VI · El escudero y el rey',
    trigger: { kind: 'region', region: 'astral_citadel', tier: 1 },
    hint: 'Completa una expedición en la Ciudadela Astral.',
    lines: [
      L('selene', 'Te esperaba. Las estrellas me hablaron de alguien que lucha sin moverse de su silla.'),
      L('eclipse', '¿Aldric te envía? Qué apropiado. Él era mi escudero cuando le pedí que apagara el sol conmigo.'),
      L('aldric', 'Y me negué, majestad. Por eso os enterraron en una tumba vacía con el nombre borrado.'),
      L('eclipse', 'Entonces terminemos lo que empezamos hace trescientos años.'),
    ],
  },
  {
    id: 'ascension',
    title: 'Interludio · Otra vida',
    trigger: { kind: 'ascended' },
    hint: 'Asciende por primera vez.',
    lines: [
      L('selene', 'Has renacido. Tu alma recuerda lo que tu cuerpo olvida: cada vida te hace más fuerte.'),
      L('ondo', 'Tacho la última página y empiezo otra. Esta Crónica no tiene fin mientras tú no lo tengas.'),
    ],
  },
  {
    id: 'epilogue',
    title: 'Epílogo · El Trono del Vacío',
    trigger: { kind: 'region', region: 'astral_citadel', tier: EXPEDITION.sealTier },
    hint: 'Consigue el Sello de las Estrellas en la Ciudadela Astral.',
    lines: [
      L('selene', 'La luz vuelve al cielo. Pero el Rey no murió: huyó al Trono del Vacío, adonde no llega ninguna estrella.'),
      L('aldric', 'Descansa, héroe. Termina tus tareas, tómate un té. Cuando el Vacío despierte, cabalgaremos juntos.'),
      L('ondo', 'Fin del Libro Primero. (Hay manchas de té en esta página. No pienso explicarlas.)'),
    ],
  },
]

/**
 * Lo que dice un aliado cuando aparece el Jefe de la Región (aviso corto, sin bloquear nada).
 * Une a los personajes de la Crónica con el combate de cada escenario.
 */
export const BOSS_BARKS: Readonly<Record<PlayableRegionId, StoryLine>> = {
  forest: L('aldric', '¡Escudo arriba! Ese Caudillo pega fuerte.'),
  catacombs: L('lyra', 'Ese troll lleva siglos sin ver la luz.'),
  volcano: L('maela', '¡Ese dragón duerme sobre MI yunque!'),
  tundra: L('ondo', 'Anoto: «el frío no detuvo al héroe».'),
  abyssal_coast: L('corvin', '¡Cuidado con su cola, grumete!'),
  astral_citadel: L('selene', 'Su escudo de eclipse vuelve. ¡Rómpelo!'),
}

/** Actos que forman el Libro Primero (todo salvo el Interludio de la Ascensión). */
export const BOOK_ONE: readonly string[] = ACTS.filter((a) => a.trigger.kind !== 'ascended').map((a) => a.id)

export interface StoryState {
  /** Actos leídos hasta el final. */
  read: string[]
  /** Actos ya anunciados con un aviso (no se repite el aviso). */
  announced: string[]
}

export function newStoryState(): StoryState {
  return { read: [], announced: [] }
}

const ACT_IDS = new Set(ACTS.map((a) => a.id))

function idList(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const x of v) if (typeof x === 'string' && ACT_IDS.has(x) && !out.includes(x)) out.push(x)
  return out
}

export function parseStory(raw: unknown): StoryState {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return newStoryState()
  const o = raw as Record<string, unknown>
  return { read: idList(o['read']), announced: idList(o['announced']) }
}

export function getAct(id: string): StoryAct | undefined {
  return ACTS.find((a) => a.id === id)
}

export class StoryCampaign {
  constructor(public state: StoryState) {}

  isUnlocked(act: StoryAct, exp: ExpeditionState): boolean {
    const t = act.trigger
    switch (t.kind) {
      case 'start':
        return true
      case 'ascended':
        return exp.ascended
      case 'region':
        return exp.regions[t.region].bestTierEver >= t.tier
    }
  }

  isRead(id: string): boolean {
    return this.state.read.includes(id)
  }

  unlockedCount(exp: ExpeditionState): number {
    return ACTS.filter((a) => this.isUnlocked(a, exp)).length
  }

  unreadCount(exp: ExpeditionState): number {
    return ACTS.filter((a) => this.isUnlocked(a, exp) && !this.isRead(a.id)).length
  }

  /** Actos recién desbloqueados que aún no se anunciaron. Los marca como anunciados. */
  takeNewlyUnlocked(exp: ExpeditionState): StoryAct[] {
    const fresh = ACTS.filter((a) => this.isUnlocked(a, exp) && !this.state.announced.includes(a.id))
    for (const a of fresh) this.state.announced.push(a.id)
    return fresh
  }

  markRead(id: string): boolean {
    if (!ACT_IDS.has(id) || this.isRead(id)) return false
    this.state.read.push(id)
    return true
  }
}
