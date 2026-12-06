import { isClassId, type ClassId } from './classes/ClassRegistry'
import { LIMITS } from './config'
import { RARITY_ORDER, type Rarity, type Weapon, type WeaponStatKey, type WeaponStats } from './items/WeaponSystem'
import { newProgress, type PlayerProgress } from './Progress'
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from './Settings'
import type { StatBlock } from './stats'
import { emptyUpgrades, UPGRADE_IDS, type UpgradeLevels } from './UpgradeSystem'

export const SAVE_VERSION = 3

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
  savedAt: number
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
  return {
    id: o['id'],
    name: o['name'].slice(0, 40),
    rarity: rarity as Rarity,
    wave: int(o['wave'], 1, 1),
    stats,
    sellValue: int(o['sellValue'], 1, 0),
  }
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
  const settings = o['settings'] === undefined ? { ...DEFAULT_SETTINGS } : sanitizeSettings(o['settings'])
  return { progress, settings }
}

export function serialize(progress: PlayerProgress, settings: Settings, stats: StatBlock | null, now: number): SaveData {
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
    savedAt: now,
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
