import { isClassId, type ClassId } from './classes/ClassRegistry'
import { LIMITS } from './config'
import { RARITY_ORDER, type Rarity, type Weapon, type WeaponStatKey, type WeaponStats } from './items/WeaponSystem'
import { newProgress, type PlayerProgress } from './Progress'
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from './Settings'
import type { StatBlock } from './stats'
import { emptyUpgrades, UPGRADE_IDS, type UpgradeLevels } from './UpgradeSystem'
import { newAscensionState, PERK_IDS, type AscensionState } from './progression/AscensionSystem'
import { isPetId, newPetState, type PetState } from './entities/PetSystem'
import type { BestiaryState } from './progression/BestiarySystem'
import { resolveEnemyId } from './entities/EnemyRegistry'
import { ACHIEVEMENTS, type UnlockedAchievement } from './progression/AchievementSystem'
import { newDailyQuestState, parseDailyQuests, type DailyQuestState } from './progression/DailyQuestSystem'
import { migrateFromWaves, newExpeditionState, parseExpeditions, type ExpeditionState } from './world/ExpeditionSystem'
import { migrateBastion, newBastionState, parseBastion, type BastionState } from './bastion/BastionSystem'
import { newStreakState, parseStreak, type StreakState } from './progression/StreakSystem'
import { emptyCounters, newProductivityState, STAT_COUNTERS, type Counters, type ProductivityState } from './progression/ProductivityStats'

/**
 * Historial de versiones del guardado:
 *  1-2: fases iniciales (héroe plano / sin clases)  3: clases, armas, ajustes
 *  4: expansión (ascensión, campamento, mascotas, bestiario, logros, estadísticas)
 *  5: Tablón de Contratos (`dailyQuests`: fecha, 3 misiones con progreso/reclamo, re-tirada y cofre).
    Un guardado v4 no lo trae: se crea vacío y se generan las misiones del día al cargar.
 *  6: reservada (nunca publicada).
 *  7: Mapa del Reino (`expeditions`: región activa, tramo, progreso por región, Sellos, crisis).
    Un guardado ≤6 no lo trae: la oleada antigua y los sellos se convierten en regiones desbloqueadas
    con `highestTierCleared = max(1, ceil(oleada / 5))`. `hero.wave` sigue guardándose como nivel de poder.
 *  8: Bastión (`bastion`: Piedra de Reino, niveles, Bien Descansado), rachas (`streak`) y
    `lastSundayGreetingDate`. Un guardado ≤7 empieza con los edificios en ruinas (la Plaza según la
    racha más larga) y 5 Piedras de Reino de bienvenida si ya había partida.
 * `migrateSave` acepta cualquiera de ellas y rellena lo que falte con valores por defecto.
 */
export const SAVE_VERSION = 8

/** Formato persistido en localStorage. */
export interface SaveData {
  version: number
  hero: {
    level: number
    xp: number
    gold: number
    wave: number
    waveKills: number
    /** Instantánea informativa de las stats (se recalculan al cargar). */
    stats: StatBlock | null
  }
  upgrades: UpgradeLevels
  selectedClass: ClassId
  equippedWeapon: Weapon | null
  inventory: Weapon[]
  settings: Settings
  ascension: AscensionState
  pets: PetState
  /** Estadísticas de productividad (diarias + históricas). */
  productivity: ProductivityState
  bestiary: BestiaryState
  achievements: UnlockedAchievement[]
  /** v5: Tablón de Contratos. */
  dailyQuests: DailyQuestState
  /** v7: Mapa del Reino / expediciones. */
  expeditions: ExpeditionState
  /** v8: Bastión, rachas y Guardia Dominical. */
  bastion: BastionState
  streak: StreakState
  lastSundayGreetingDate: string
  savedAt: number
  /** Momento del guardado (ms epoch), para el progreso offline. */
  lastSavedTimestamp: number
}

/** Interfaz mínima de almacenamiento: se inyecta `window.localStorage` desde fuera de src/game. */
export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface LoadedGame {
  progress: PlayerProgress
  settings: Settings
  /** Null si el guardado no lo tenía (no se calcula progreso offline). */
  lastSavedTimestamp: number | null
  version: number
  productivity: ProductivityState
  bestiary: BestiaryState
  achievements: UnlockedAchievement[]
  dailyQuests: DailyQuestState
  expeditions: ExpeditionState
  bastion: BastionState
  streak: StreakState
  lastSundayGreetingDate: string
}

type Obj = Record<string, unknown>

function asObj(v: unknown): Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Obj) : {}
}

function num(v: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return Math.min(max, Math.max(min, v))
}

function int(v: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  return Math.floor(num(v, fallback, min, max))
}

const STAT_KEYS: readonly WeaponStatKey[] = ['attack', 'critChance', 'attackSpeed', 'maxHp']

function parseWeapon(v: unknown): Weapon | null {
  const o = asObj(v)
  const rarity = o['rarity']
  if (typeof o['id'] !== 'string' || typeof o['name'] !== 'string') return null
  if (typeof rarity !== 'string' || !RARITY_ORDER.includes(rarity as Rarity)) return null
  const rawStats = asObj(o['stats'])
  const stats: WeaponStats = {}
  for (const key of STAT_KEYS) {
    const value = rawStats[key]
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) stats[key] = value
  }
  const enchant = o['enchant']
  return {
    ...(enchant === 'fire' || enchant === 'ice' || enchant === 'lightning' ? { enchant } : {}),
    id: o['id'],
    name: o['name'].slice(0, 40),
    rarity: rarity as Rarity,
    wave: int(o['wave'], 1, 1),
    stats,
    sellValue: int(o['sellValue'], 1, 0),
  }
}

function parseAscension(v: unknown): AscensionState {
  const o = asObj(v)
  const out = newAscensionState()
  out.souls = int(o['souls'], 0, 0)
  out.ascensions = int(o['ascensions'], 0, 0)
  out.bestWave = int(o['bestWave'], 1, 1)
  const perks = asObj(o['perks'])
  for (const id of PERK_IDS) out.perks[id] = int(perks[id], 0, 0, 100)
  return out
}

function parsePets(v: unknown): PetState {
  const o = asObj(v)
  const out = newPetState()
  const list = Array.isArray(o['unlocked']) ? o['unlocked'] : []
  out.unlocked = [...new Set(list.filter(isPetId))]
  const active = o['active']
  out.active = isPetId(active) && out.unlocked.includes(active) ? active : null
  return out
}

function parseCounters(v: unknown): Counters {
  const o = asObj(v)
  const out = emptyCounters()
  for (const k of STAT_COUNTERS) out[k] = int(o[k], 0, 0)
  return out
}

function parseProductivity(v: unknown): ProductivityState {
  const o = asObj(v)
  const out = newProductivityState(typeof o['day'] === 'string' ? o['day'].slice(0, 10) : '')
  out.today = parseCounters(o['today'])
  out.total = parseCounters(o['total'])
  return out
}

function parseBestiary(v: unknown): BestiaryState {
  const out: BestiaryState = {}
  // IDs antiguos (slime, goblin, boss...) se mapean a los nuevos; si colisionan, se suman.
  for (const [k, n] of Object.entries(asObj(v))) {
    const id = resolveEnemyId(k)
    if (id) out[id] = (out[id] ?? 0) + int(n, 0, 0)
  }
  return out
}

const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id))

function parseAchievements(v: unknown): UnlockedAchievement[] {
  const list = Array.isArray(v) ? v : []
  const seen = new Set<string>()
  const out: UnlockedAchievement[] = []
  for (const item of list) {
    const o = asObj(item)
    const id = o['id']
    if (typeof id !== 'string' || !ACHIEVEMENT_IDS.has(id) || seen.has(id)) continue
    seen.add(id)
    out.push({ id, at: int(o['at'], 0, 0) })
  }
  return out
}

function parseUpgrades(v: unknown): UpgradeLevels {
  const o = asObj(v)
  const out = emptyUpgrades()
  for (const id of UPGRADE_IDS) out[id] = int(o[id], 0, 0, 10_000)
  return out
}

/**
 * Convierte cualquier guardado (de esta versión o de fases anteriores) en un estado válido.
 * Campos ausentes o corruptos → valores por defecto. Nunca lanza.
 */
export function migrateSave(raw: unknown): LoadedGame {
  const o = asObj(raw)
  const progress = newProgress()
  // Fases antiguas pudieron guardar el héroe plano en la raíz; aceptamos ambos.
  const h = Object.keys(asObj(o['hero'])).length > 0 ? asObj(o['hero']) : o
  progress.level = int(h['level'], 1, 1, 10_000)
  progress.xp = int(h['xp'], 0, 0)
  progress.gold = int(h['gold'], 0, 0)
  progress.wave = int(h['wave'] ?? o['wave'], 1, 1)
  progress.waveKills = int(h['waveKills'], 0, 0, 100)
  progress.upgrades = parseUpgrades(o['upgrades'])
  progress.classId = isClassId(o['selectedClass']) ? o['selectedClass'] : 'warrior'
  progress.inventory.equipped = parseWeapon(o['equippedWeapon'])
  const items = Array.isArray(o['inventory']) ? o['inventory'] : []
  progress.inventory.items = items
    .map(parseWeapon)
    .filter((w): w is Weapon => w !== null)
    .slice(0, LIMITS.inventory)
  progress.ascension = parseAscension(o['ascension'])
  progress.ascension.bestWave = Math.max(progress.ascension.bestWave, progress.wave)
  progress.pets = parsePets(o['pets'])
  const settings = o['settings'] === undefined ? { ...DEFAULT_SETTINGS } : sanitizeSettings(o['settings'])
  const streak = parseStreak(o['streak'])
  const ts = o['lastSavedTimestamp'] ?? o['savedAt']
  return {
    progress,
    settings,
    lastSavedTimestamp: typeof ts === 'number' && Number.isFinite(ts) && ts > 0 ? ts : null,
    version: int(o['version'] ?? o['saveVersion'], 1, 1),
    productivity: parseProductivity(o['productivity']),
    bestiary: parseBestiary(o['bestiary']),
    achievements: parseAchievements(o['achievements']),
    dailyQuests: parseDailyQuests(o['dailyQuests']),
    expeditions:
      o['expeditions'] !== undefined
        ? parseExpeditions(o['expeditions'])
        : migrateFromWaves(progress.wave, o['seals'], progress.ascension.ascensions),
    streak,
    bastion:
      o['bastion'] !== undefined
        ? parseBastion(o['bastion'])
        : migrateBastion(streak.longestStreak, Object.keys(o).length > 0 && o['hero'] !== undefined),
    lastSundayGreetingDate:
      typeof o['lastSundayGreetingDate'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o['lastSundayGreetingDate'])
        ? o['lastSundayGreetingDate']
        : '',
  }
}

/** Datos persistentes que no forman parte del progreso reiniciable. */
export interface MetaData {
  productivity: ProductivityState
  bestiary: BestiaryState
  achievements: UnlockedAchievement[]
  dailyQuests: DailyQuestState
  expeditions: ExpeditionState
  bastion: BastionState
  streak: StreakState
  lastSundayGreetingDate: string
}

export function serialize(
  progress: PlayerProgress,
  settings: Settings,
  stats: StatBlock | null,
  now: number,
  meta: MetaData = {
    productivity: newProductivityState(),
    bestiary: {},
    achievements: [],
    dailyQuests: newDailyQuestState(),
    expeditions: newExpeditionState(),
    bastion: newBastionState(),
    streak: newStreakState(),
    lastSundayGreetingDate: '',
  },
): SaveData {
  return {
    version: SAVE_VERSION,
    hero: {
      level: progress.level,
      xp: progress.xp,
      gold: progress.gold,
      wave: progress.wave,
      waveKills: progress.waveKills,
      stats,
    },
    upgrades: { ...progress.upgrades },
    selectedClass: progress.classId,
    equippedWeapon: progress.inventory.equipped,
    inventory: progress.inventory.items,
    settings: { ...settings },
    ascension: progress.ascension,
    pets: progress.pets,
    productivity: meta.productivity,
    bestiary: meta.bestiary,
    achievements: meta.achievements,
    dailyQuests: meta.dailyQuests,
    expeditions: meta.expeditions,
    bastion: meta.bastion,
    streak: meta.streak,
    lastSundayGreetingDate: meta.lastSundayGreetingDate,
    savedAt: now,
    lastSavedTimestamp: now,
  }
}

export class SaveSystem {
  constructor(
    private readonly storage: StorageLike,
    private readonly key: string,
  ) {}

  load(): LoadedGame | null {
    try {
      const text = this.storage.getItem(this.key)
      if (!text) return null
      return migrateSave(JSON.parse(text) as unknown)
    } catch {
      // Guardado corrupto: empezamos de cero en lugar de crashear.
      return null
    }
  }

  save(data: SaveData): boolean {
    try {
      this.storage.setItem(this.key, JSON.stringify(data))
      return true
    } catch {
      return false
    }
  }

  clear(): void {
    try {
      this.storage.removeItem(this.key)
    } catch {
      /* sin storage disponible */
    }
  }
}
