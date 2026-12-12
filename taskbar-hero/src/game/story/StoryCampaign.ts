import { localize, t, type TranslationKey } from '../../i18n'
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
  hero: { get name() { return t('story.char.hero.name') }, get title() { return t('story.char.hero.title') }, icon: '⚔️', color: '#93c5fd' },
  aldric: { get name() { return t('story.char.aldric.name') }, get title() { return t('story.char.aldric.title') }, icon: '🛡️', color: '#fde68a' },
  ondo: { get name() { return t('story.char.ondo.name') }, get title() { return t('story.char.ondo.title') }, icon: '📜', color: '#e7e5e4' },
  lyra: { get name() { return t('story.char.lyra.name') }, get title() { return t('story.char.lyra.title') }, icon: '🗺️', color: '#86efac' },
  maela: { get name() { return t('story.char.maela.name') }, get title() { return t('story.char.maela.title') }, icon: '🔨', color: '#fb923c' },
  corvin: { get name() { return t('story.char.corvin.name') }, get title() { return t('story.char.corvin.title') }, icon: '🏴‍☠️', color: '#5eead4' },
  selene: { get name() { return t('story.char.selene.name') }, get title() { return t('story.char.selene.title') }, icon: '🔮', color: '#c4b5fd' },
  eclipse: { get name() { return t('story.char.eclipse.name') }, get title() { return t('story.char.eclipse.title') }, icon: '👑', color: '#e879f9' },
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

const L = (speaker: CharacterId, text: TranslationKey): StoryLine => localize<StoryLine>({ speaker, text }, { text })

export const ACTS: readonly StoryAct[] = [
  {
    id: 'prologue',
    get title() {
      return t('story.prologue.title')
    },
    trigger: { kind: 'start' },
    hint: '',
    lines: [
      L('ondo', 'story.prologue.0'),
      L('aldric', 'story.prologue.1'),
      L('aldric', 'story.prologue.2'),
      L('hero', 'story.prologue.3'),
      L('lyra', 'story.prologue.4'),
    ],
  },
  {
    id: 'forest',
    get title() {
      return t('story.forest.title')
    },
    trigger: { kind: 'region', region: 'forest', tier: 1 },
    get hint() {
      return t('story.forest.hint')
    },
    lines: [
      L('aldric', 'story.forest.0'),
      L('lyra', 'story.forest.1'),
      L('ondo', 'story.forest.2'),
    ],
  },
  {
    id: 'catacombs',
    get title() {
      return t('story.catacombs.title')
    },
    trigger: { kind: 'region', region: 'catacombs', tier: 1 },
    get hint() {
      return t('story.catacombs.hint')
    },
    lines: [
      L('lyra', 'story.catacombs.0'),
      L('aldric', 'story.catacombs.1'),
      L('ondo', 'story.catacombs.2'),
      L('lyra', 'story.catacombs.3'),
    ],
  },
  {
    id: 'volcano',
    get title() {
      return t('story.volcano.title')
    },
    trigger: { kind: 'region', region: 'volcano', tier: 1 },
    get hint() {
      return t('story.volcano.hint')
    },
    lines: [
      L('maela', 'story.volcano.0'),
      L('maela', 'story.volcano.1'),
      L('maela', 'story.volcano.2'),
    ],
  },
  {
    id: 'tundra',
    get title() {
      return t('story.tundra.title')
    },
    trigger: { kind: 'region', region: 'tundra', tier: 1 },
    get hint() {
      return t('story.tundra.hint')
    },
    lines: [
      L('ondo', 'story.tundra.0'),
      L('aldric', 'story.tundra.1'),
      L('lyra', 'story.tundra.2'),
    ],
  },
  {
    id: 'coast',
    get title() {
      return t('story.coast.title')
    },
    trigger: { kind: 'region', region: 'abyssal_coast', tier: 1 },
    get hint() {
      return t('story.coast.hint')
    },
    lines: [
      L('corvin', 'story.coast.0'),
      L('corvin', 'story.coast.1'),
      L('corvin', 'story.coast.2'),
    ],
  },
  {
    id: 'astral',
    get title() {
      return t('story.astral.title')
    },
    trigger: { kind: 'region', region: 'astral_citadel', tier: 1 },
    get hint() {
      return t('story.astral.hint')
    },
    lines: [
      L('selene', 'story.astral.0'),
      L('eclipse', 'story.astral.1'),
      L('aldric', 'story.astral.2'),
      L('eclipse', 'story.astral.3'),
    ],
  },
  {
    id: 'ascension',
    get title() {
      return t('story.ascension.title')
    },
    trigger: { kind: 'ascended' },
    get hint() {
      return t('story.ascension.hint')
    },
    lines: [
      L('selene', 'story.ascension.0'),
      L('ondo', 'story.ascension.1'),
    ],
  },
  {
    id: 'epilogue',
    get title() {
      return t('story.epilogue.title')
    },
    trigger: { kind: 'region', region: 'astral_citadel', tier: EXPEDITION.sealTier },
    get hint() {
      return t('story.epilogue.hint')
    },
    lines: [
      L('selene', 'story.epilogue.0'),
      L('aldric', 'story.epilogue.1'),
      L('ondo', 'story.epilogue.2'),
    ],
  },
  // ---- Libro Segundo: el Trono del Vacío ----
  {
    id: 'void1',
    get title() {
      return t('story.void1.title')
    },
    trigger: { kind: 'region', region: 'void_throne', tier: 1 },
    get hint() {
      return t('story.void1.hint')
    },
    lines: [
      L('ondo', 'story.void1.0'),
      L('selene', 'story.void1.1'),
      L('eclipse', 'story.void1.2'),
      L('hero', 'story.void1.3'),
    ],
  },
  {
    id: 'void2',
    get title() {
      return t('story.void2.title')
    },
    trigger: { kind: 'region', region: 'void_throne', tier: 2 },
    get hint() {
      return t('story.void2.hint')
    },
    lines: [
      L('maela', 'story.void2.0'),
      L('aldric', 'story.void2.1'),
      L('eclipse', 'story.void2.2'),
      L('ondo', 'story.void2.3'),
    ],
  },
  {
    id: 'void3',
    get title() {
      return t('story.void3.title')
    },
    trigger: { kind: 'region', region: 'void_throne', tier: EXPEDITION.sealTier },
    get hint() {
      return t('story.void3.hint')
    },
    lines: [
      L('eclipse', 'story.void3.0'),
      L('selene', 'story.void3.1'),
      L('maela', 'story.void3.2'),
      L('aldric', 'story.void3.3'),
      L('ondo', 'story.void3.4'),
    ],
  },
]

/**
 * Lo que dice un aliado cuando aparece el Jefe de la Región (aviso corto, sin bloquear nada).
 * Une a los personajes de la Crónica con el combate de cada escenario.
 */
export const BOSS_BARKS: Readonly<Record<PlayableRegionId, StoryLine>> = {
  forest: L('aldric', 'story.bark.forest'),
  catacombs: L('lyra', 'story.bark.catacombs'),
  volcano: L('maela', 'story.bark.volcano'),
  tundra: L('ondo', 'story.bark.tundra'),
  abyssal_coast: L('corvin', 'story.bark.abyssal_coast'),
  astral_citadel: L('selene', 'story.bark.astral_citadel'),
  void_throne: L('ondo', 'story.bark.void_throne'),
}

/** Actos que forman el Libro Primero (todo salvo el Interludio de la Ascensión). */
export const BOOK_TWO: readonly string[] = ['void1', 'void2', 'void3']
export const BOOK_ONE: readonly string[] = ACTS.filter((a) => a.trigger.kind !== 'ascended' && !BOOK_TWO.includes(a.id)).map((a) => a.id)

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
