import { getLocale, t } from '../../i18n'
import { EXPEDITION } from '../config'
import { BIOME_ROSTERS, NIGHT_ENEMIES, pickBiomeEnemy, type EnemyTypeId } from '../entities/EnemyRegistry'
import type { Rng } from '../types'
import { biomeForWave } from './BiomeSystem'
import {
  CLASSIC_REGIONS,
  isPlayableRegionId,
  PLAYABLE_REGIONS,
  REGIONS,
  type PlayableRegionId,
  type RegionDefinition,
} from './RegionRegistry'

/**
 * Motor de Expediciones del Mapa del Reino. Lógica pura (sin DOM).
 * Cada región guarda su propia profundidad; una expedición son 5 tramos (4 de enemigos + Jefe).
 */

export interface RegionProgress {
  unlocked: boolean
  highestTierCleared: number
  /** Nivel elegido: 1..highestTierCleared + 1. */
  selectedTier: number
  bossKills: number
  sealObtained: boolean
  expeditionsCompleted: number
  /** Mejor nivel histórico (sobrevive a la Ascensión): desbloquea los capítulos de la historia. */
  bestTierEver: number
}

export interface ExpeditionState {
  activeRegion: PlayableRegionId
  /** Tramo actual 1..5 (5 = Jefe). */
  stage: number
  /** Enemigos derrotados en el tramo actual. */
  stageKills: number
  /** true = al vencer al Jefe sube de nivel; false = farmear el nivel actual. */
  autoAdvance: boolean
  regions: Record<PlayableRegionId, RegionProgress>
  /** Día local de la Crisis del Día y región elegida. */
  crisisDate: string
  crisisRegion: PlayableRegionId | null
  /** Hubo al menos una Ascensión (capítulo "ascendido"). */
  ascended: boolean
}

export type StoryChapterKey = 'chapter1' | 'chapter2' | 'chapterAscended'

export interface ExpeditionResult {
  region: PlayableRegionId
  tier: number
  crisis: boolean
  firstClear: boolean
  sealGained: boolean
  chapter: StoryChapterKey | null
}

export type KillOutcome =
  | { kind: 'none' }
  | { kind: 'stage'; stage: number }
  | { kind: 'completed'; result: ExpeditionResult }

export interface Banner {
  title: string
  subtitle: string
  time: number
}

function newRegionProgress(unlocked: boolean): RegionProgress {
  return {
    unlocked,
    highestTierCleared: 0,
    selectedTier: 1,
    bossKills: 0,
    sealObtained: false,
    expeditionsCompleted: 0,
    bestTierEver: 0,
  }
}

export function newExpeditionState(): ExpeditionState {
  return {
    activeRegion: 'forest',
    stage: 1,
    stageKills: 0,
    autoAdvance: true,
    regions: {
      forest: newRegionProgress(true),
      catacombs: newRegionProgress(false),
      volcano: newRegionProgress(false),
      tundra: newRegionProgress(false),
      abyssal_coast: newRegionProgress(false),
      astral_citadel: newRegionProgress(false),
      void_throne: newRegionProgress(false),
    },
    crisisDate: '',
    crisisRegion: null,
    ascended: false,
  }
}

/** Hash estable de una cadena (FNV-1a): Crisis del Día determinista por fecha. */
function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Siguiente enemigo de la expedición: tipo y si es la Élite que cierra la oleada. */
export interface NextEnemy {
  id: EnemyTypeId
  elite: boolean
}

export class ExpeditionSystem {
  /** Estandarte de Entrada (lo dibuja el renderer; aquí solo el estado). */
  banner: Banner | null = null
  /** Enemigos ya creados en la oleada actual (en pantalla o derrotados). No se guarda. */
  private spawned = 0
  /** Oleadas perdidas seguidas en el nivel actual (Retirada táctica). No se guarda. */
  private losses = 0

  constructor(public state: ExpeditionState) {}

  // ---------- Lectura ----------

  get region(): RegionDefinition {
    return REGIONS[this.state.activeRegion]
  }

  get progress(): RegionProgress {
    return this.state.regions[this.state.activeRegion]
  }

  get tier(): number {
    return this.progress.selectedTier
  }

  get isBossStage(): boolean {
    return this.state.stage >= EXPEDITION.stages
  }

  get isCrisis(): boolean {
    return this.state.crisisRegion === this.state.activeRegion
  }

  /** Nivel de poder ("oleada equivalente"): escala vida, daño, oro y nivel de objeto. */
  get powerWave(): number {
    return (this.tier - 1) * EXPEDITION.powerPerTier + this.state.stage + this.region.powerOffset
  }

  get seals(): number {
    return PLAYABLE_REGIONS.filter((id) => this.state.regions[id].sealObtained).length
  }

  get maxTierCleared(): number {
    return Math.max(...PLAYABLE_REGIONS.map((id) => this.state.regions[id].highestTierCleared))
  }

  /** Ascensión: 4 Sellos o un nivel ≥ 5 superado en cualquier región. */
  get canAscend(): boolean {
    return this.seals >= CLASSIC_REGIONS.length || this.maxTierCleared >= EXPEDITION.ascendTier
  }

  /** Fragmentos de Alma: crecen con la profundidad total y los Sellos. */
  get ascensionSouls(): number {
    if (!this.canAscend) return 0
    const tiers = PLAYABLE_REGIONS.reduce((sum, id) => sum + this.state.regions[id].highestTierCleared, 0)
    return Math.floor(Math.pow(tiers, 1.35)) + this.seals * 3
  }

  /** Oleadas de enemigos antes del Jefe. */
  get waveCount(): number {
    return EXPEDITION.stages - 1
  }

  /** Enemigos de la oleada actual: crece con el nivel de la expedición (el Jefe va solo). */
  get waveSize(): number {
    if (this.isBossStage) return 1
    return Math.min(EXPEDITION.maxWaveSize, EXPEDITION.enemiesPerStage + Math.floor((this.tier - 1) / EXPEDITION.waveGrowthEvery))
  }

  /** ¿Quedan enemigos por aparecer en esta oleada? (la cola visible se llena con ellos) */
  get canSpawnMore(): boolean {
    return this.spawned < this.waveSize
  }

  /** "Bosque Nv.2 · Oleada 3/4" o "Bosque Nv.2 · ¡Jefe!" para el mini HUD. */
  get hudLabel(): string {
    // Se lee cada frame: solo se recompone si cambió algo visible (sin asignaciones en el caso común).
    const c = this.hudCache
    const region = this.region.shortName
    const boss = this.isBossStage
    const locale = getLocale()
    if (
      c.text !== '' &&
      c.region === region &&
      c.locale === locale &&
      c.tier === this.tier &&
      c.boss === boss &&
      c.stage === this.state.stage &&
      c.kills === this.state.stageKills &&
      c.count === this.waveCount &&
      c.size === this.waveSize
    ) {
      return c.text
    }
    const where = t('ui.hud.regionTier', { region, tier: this.tier })
    c.text = boss
      ? t('ui.hud.boss', { where })
      : t('ui.hud.wave', { where, stage: this.state.stage, count: this.waveCount, kills: this.state.stageKills, size: this.waveSize })
    c.region = region
    c.locale = locale
    c.tier = this.tier
    c.boss = boss
    c.stage = this.state.stage
    c.kills = this.state.stageKills
    c.count = this.waveCount
    c.size = this.waveSize
    return c.text
  }

  private readonly hudCache = { text: '', region: '', locale: '', tier: 0, boss: false, stage: 0, kills: 0, count: 0, size: 0 }

  maxSelectableTier(id: PlayableRegionId): number {
    return this.state.regions[id].highestTierCleared + 1
  }

  chapterUnlocked(id: PlayableRegionId, key: StoryChapterKey): boolean {
    const r = this.state.regions[id]
    if (key === 'chapter1') return r.bestTierEver >= 1
    if (key === 'chapter2') return r.bestTierEver >= EXPEDITION.sealTier
    return this.state.ascended && r.bestTierEver >= 1
  }

  /** ¿Se cumple la condición de desbloqueo? (cualquiera de sus requisitos). */
  meetsUnlock(id: PlayableRegionId, heroLevel: number): boolean {
    const c = REGIONS[id].unlockCondition
    if (c.heroLevel === undefined && c.seals === undefined && c.expeditionsIn === undefined && c.sealOf === undefined) return true
    if (c.heroLevel !== undefined && heroLevel >= c.heroLevel) return true
    // Requisito compuesto: Sello de esa región Y haber Ascendido (Trono del Vacío).
    if (c.sealOf !== undefined && this.state.regions[c.sealOf].sealObtained && (c.ascensions === undefined || this.state.ascended)) return true
    if (c.seals !== undefined && this.seals >= c.seals) return true
    const e = c.expeditionsIn
    return e !== undefined && this.state.regions[e.region].expeditionsCompleted >= e.count
  }

  // ---------- Encuentros ----------

  /** Siguiente enemigo de la expedición: tramos 1–4 del bioma, tramo 5 el Jefe de la Región. */
  nextEnemy(rng: Rng, nightChance: number): NextEnemy {
    const biome = this.region.biomeId
    // Si algún enemigo de la oleada se perdió (Jefe Pomodoro, viaje...), se repone.
    if (this.spawned >= this.waveSize) this.spawned = this.state.stageKills
    this.spawned++
    if (this.isBossStage) return { id: BIOME_ROSTERS[biome].boss, elite: false }
    // El último enemigo de cada oleada es la Élite del bioma.
    if (this.spawned >= this.waveSize) return { id: pickBiomeEnemy(rng, biome, this.state.stage), elite: true }
    if (nightChance > 0 && rng() < nightChance) return { id: NIGHT_ENEMIES[rng() < 0.5 ? 0 : 1] ?? 'vampire_bat', elite: false }
    return { id: pickBiomeEnemy(rng, biome, this.state.stage), elite: false }
  }

  /** El héroe cayó en una oleada: se repite desde su primer enemigo. */
  resetWave(): void {
    this.state.stageKills = 0
    this.spawned = 0
  }

  /**
   * Cuenta una oleada (o Jefe) perdida. Con Auto-Avanzar, tras `retreatAfterLosses` seguidas en
   * un nivel aún no superado, vuelve al último superado para entrenar. Devuelve el nivel al que
   * se retiró o null.
   */
  registerLoss(): number | null {
    this.losses++
    const r = this.progress
    if (!this.state.autoAdvance || this.losses < EXPEDITION.retreatAfterLosses) return null
    if (r.selectedTier <= Math.max(1, r.highestTierCleared)) return null
    this.losses = 0
    r.selectedTier = Math.max(1, r.highestTierCleared)
    this.state.stage = 1
    this.resetWave()
    return r.selectedTier
  }

  /** Registra una baja de la expedición. `regionBoss`: era el Jefe del tramo 5. */
  registerKill(regionBoss: boolean): KillOutcome {
    const s = this.state
    if (this.isBossStage) return regionBoss ? { kind: 'completed', result: this.complete() } : { kind: 'none' }
    s.stageKills++
    if (s.stageKills < this.waveSize) return { kind: 'none' }
    s.stageKills = 0
    this.spawned = 0
    this.losses = 0
    s.stage++
    return { kind: 'stage', stage: s.stage }
  }

  private complete(): ExpeditionResult {
    const s = this.state
    const id = s.activeRegion
    const r = s.regions[id]
    const tier = r.selectedTier
    const firstClear = tier > r.highestTierCleared
    const prevBest = r.bestTierEver
    r.highestTierCleared = Math.max(r.highestTierCleared, tier)
    r.bestTierEver = Math.max(r.bestTierEver, tier)
    r.bossKills++
    r.expeditionsCompleted++
    let sealGained = false
    if (!r.sealObtained && tier >= EXPEDITION.sealTier) {
      r.sealObtained = true
      sealGained = true
    }
    let chapter: StoryChapterKey | null = null
    if (prevBest < 1 && r.bestTierEver >= 1) chapter = s.ascended ? 'chapterAscended' : 'chapter1'
    if (prevBest < EXPEDITION.sealTier && r.bestTierEver >= EXPEDITION.sealTier) chapter = 'chapter2'
    const crisis = this.isCrisis
    if (s.autoAdvance) r.selectedTier = Math.min(tier + 1, this.maxSelectableTier(id))
    s.stage = 1
    s.stageKills = 0
    this.spawned = 0
    this.showBanner()
    return { region: id, tier, crisis, firstClear, sealGained, chapter }
  }

  /** El héroe cayó ante el Jefe: vuelve al tramo 1 del mismo nivel (sin perder oro ni botín). */
  retreat(): void {
    this.state.stage = 1
    this.state.stageKills = 0
    this.spawned = 0
  }

  // ---------- Comandos del mapa ----------

  /** Viaje instantáneo. Devuelve false si la región está bloqueada. */
  travel(id: PlayableRegionId, tier?: number): boolean {
    const r = this.state.regions[id]
    if (!r.unlocked) return false
    if (tier !== undefined) r.selectedTier = Math.max(1, Math.min(Math.round(tier), this.maxSelectableTier(id)))
    this.state.activeRegion = id
    this.state.stage = 1
    this.state.stageKills = 0
    this.spawned = 0
    this.showBanner()
    return true
  }

  setTier(id: PlayableRegionId, tier: number): void {
    const r = this.state.regions[id]
    r.selectedTier = Math.max(1, Math.min(Math.round(tier), this.maxSelectableTier(id)))
  }

  setAutoAdvance(on: boolean): void {
    this.state.autoAdvance = on
  }

  /** Revisa desbloqueos (nivel del héroe, sellos, expediciones). Devuelve las regiones recién abiertas. */
  refreshUnlocks(heroLevel: number): PlayableRegionId[] {
    const opened: PlayableRegionId[] = []
    // Dos pasadas: un desbloqueo no depende de otro hoy, pero así es robusto si se añaden cadenas.
    for (let pass = 0; pass < 2; pass++) {
      for (const id of PLAYABLE_REGIONS) {
        const r = this.state.regions[id]
        if (!r.unlocked && this.meetsUnlock(id, heroLevel)) {
          r.unlocked = true
          opened.push(id)
        }
      }
    }
    return opened
  }

  /**
   * Crisis del Día: 1 región desbloqueada, elegida de forma determinista por fecha. Con protección
   * anti-retroceso: si el reloj marca un día anterior al guardado, se conserva la actual.
   * Devuelve true si cambió.
   */
  ensureCrisis(today: string): boolean {
    const s = this.state
    if (s.crisisDate !== '' && today <= s.crisisDate && s.crisisRegion !== null) return false
    const unlocked = PLAYABLE_REGIONS.filter((id) => s.regions[id].unlocked)
    s.crisisDate = today
    s.crisisRegion = unlocked[hashString(today) % unlocked.length] ?? 'forest'
    return true
  }

  /** Debug: pasa la Crisis a la siguiente región desbloqueada. */
  rotateCrisis(): void {
    const s = this.state
    const unlocked = PLAYABLE_REGIONS.filter((id) => s.regions[id].unlocked)
    const i = s.crisisRegion ? unlocked.indexOf(s.crisisRegion) : -1
    s.crisisRegion = unlocked[(i + 1) % unlocked.length] ?? 'forest'
  }

  /** Tras Ascender: niveles a 1; se conservan regiones, Sellos y capítulos. */
  onAscend(): void {
    const s = this.state
    s.ascended = true
    for (const id of PLAYABLE_REGIONS) {
      const r = s.regions[id]
      r.highestTierCleared = Math.min(r.highestTierCleared, 1)
      r.selectedTier = 1
    }
    s.stage = 1
    s.stageKills = 0
    this.spawned = 0
    this.showBanner()
  }

  /** Debug: salta al tramo del Jefe. */
  jumpToBoss(): void {
    this.state.stage = EXPEDITION.stages
    this.state.stageKills = 0
    this.spawned = 0
  }

  /** Debug: desbloquea las 4 regiones. */
  unlockAll(): void {
    for (const id of PLAYABLE_REGIONS) this.state.regions[id].unlocked = true
  }

  update(dt: number): void {
    if (this.banner) {
      this.banner.time += dt
      if (this.banner.time >= EXPEDITION.bannerSeconds) this.banner = null
    }
  }

  private showBanner(): void {
    this.banner = {
      title: t('exp.banner', { region: this.region.name.toUpperCase(), tier: this.tier }),
      subtitle: this.isCrisis ? t('exp.crisis', { text: this.region.crisisTitle }) : this.region.crisisTitle,
      time: 0,
    }
  }
}

// ---------- Persistencia ----------

const nonNegInt = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback

function parseRegion(v: unknown, fallbackUnlocked: boolean): RegionProgress {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {}
  const highest = Math.min(10_000, nonNegInt(o['highestTierCleared']))
  const r: RegionProgress = {
    unlocked: typeof o['unlocked'] === 'boolean' ? o['unlocked'] || fallbackUnlocked : fallbackUnlocked,
    highestTierCleared: highest,
    selectedTier: 1,
    bossKills: nonNegInt(o['bossKills']),
    sealObtained: o['sealObtained'] === true,
    expeditionsCompleted: nonNegInt(o['expeditionsCompleted']),
    bestTierEver: Math.max(highest, nonNegInt(o['bestTierEver'])),
  }
  r.selectedTier = Math.max(1, Math.min(nonNegInt(o['selectedTier'], 1), highest + 1))
  return r
}

/** Estado v7 guardado → estado válido. Nunca lanza. */
export function parseExpeditions(raw: unknown): ExpeditionState {
  const base = newExpeditionState()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return base
  const o = raw as Record<string, unknown>
  const regions = typeof o['regions'] === 'object' && o['regions'] !== null ? (o['regions'] as Record<string, unknown>) : {}
  for (const id of PLAYABLE_REGIONS) base.regions[id] = parseRegion(regions[id], id === 'forest')
  const active = o['activeRegion']
  base.activeRegion = isPlayableRegionId(active) && base.regions[active].unlocked ? active : 'forest'
  base.stage = Math.max(1, Math.min(EXPEDITION.stages, nonNegInt(o['stage'], 1)))
  base.stageKills = Math.min(EXPEDITION.maxWaveSize - 1, nonNegInt(o['stageKills']))
  base.autoAdvance = o['autoAdvance'] !== false
  base.crisisDate = typeof o['crisisDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o['crisisDate']) ? o['crisisDate'] : ''
  const crisis = o['crisisRegion']
  base.crisisRegion = isPlayableRegionId(crisis) && base.regions[crisis].unlocked ? crisis : null
  base.ascended = o['ascended'] === true
  return base
}

/**
 * Migración desde la estructura lineal (oleadas): cada 5 oleadas era un bioma en ciclo
 * (Bosque → Catacumbas → Volcán → Tundra). Se desbloquean las regiones alcanzadas y cada una
 * recibe `highestTierCleared ≈ max(1, ceil(wave / 5))` para no perder avance.
 * `seals`: lista opcional de regiones con Sello de guardados que la tuvieran.
 */
export function migrateFromWaves(wave: number, seals: unknown, ascensions: number): ExpeditionState {
  const s = newExpeditionState()
  const w = Math.max(1, Math.floor(wave))
  const sealList = Array.isArray(seals) ? seals : []
  // Partida nueva (oleada 1, sin sellos): nada que convertir.
  if (w <= 1 && sealList.length === 0) return s
  const reachedBiome = biomeForWave(w).id
  const classicIdx = (CLASSIC_REGIONS as readonly string[]).indexOf(reachedBiome)
  const reachedIdx = w > CLASSIC_REGIONS.length * EXPEDITION.powerPerTier ? CLASSIC_REGIONS.length - 1 : Math.max(0, classicIdx)
  const tier = Math.max(1, Math.ceil(w / EXPEDITION.powerPerTier))
  CLASSIC_REGIONS.forEach((id, i) => {
    const r = s.regions[id]
    if (i > reachedIdx && !sealList.includes(id)) return
    r.unlocked = true
    r.highestTierCleared = tier
    r.bestTierEver = r.highestTierCleared
    r.selectedTier = Math.max(1, r.highestTierCleared)
    r.sealObtained = sealList.includes(id)
  })
  // biomeForWave cicla tras el Páramo: la región activa es la más lejana alcanzada.
  s.activeRegion = CLASSIC_REGIONS[reachedIdx] ?? 'forest'
  s.ascended = ascensions > 0
  return s
}
