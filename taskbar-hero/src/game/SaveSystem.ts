import { tIn, type TranslationKey } from '../i18n'
import { parseExpansion, type ExpansionState } from './ExpansionState'
import { normalizeSockets, parseSockets } from './RuneSystem'
import { parseWardrobe, type WardrobeState } from './wardrobe/WardrobeSystem'
import { parseTalents, type TalentState } from './classes/TalentSystem'
import { parseHeroPath, type HeroPathState } from './classes/HeroPath'
import { CLASS_IDS, isClassId, type ClassId } from './classes/ClassRegistry'
import { LIMITS } from './config'
import {
  getItemDef,
  isValidDefId,
  ITEM_DEFS,
  ITEM_STAT_KEYS,
  RARITY_ORDER,
  sellValueFor,
  type Item,
  type ItemSlot,
  type ItemStats,
  type Rarity,
} from './items/ItemCatalog'
import { allEquipped, newInventory, type InventoryState } from './items/Inventory'
import { newProgress, type PlayerProgress } from './Progress'
import { parseKingdom, type KingdomState } from './kingdom/KingdomSystem'
import { parseMastery, type MasteryState } from './classes/ClassMastery'
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from './Settings'
import { legacyXpToNextLevel, xpToNextLevel, type StatBlock } from './stats'
import { emptyUpgrades, UPGRADE_IDS, type UpgradeLevels } from './UpgradeSystem'
import { newAscensionState, PERK_IDS, type AscensionState } from './progression/AscensionSystem'
import { isPetId, isPetStage, newPetState, type PetState } from './entities/PetSystem'
import { huntRanksOf, type BestiaryState, type HuntRankState } from './progression/BestiarySystem'
import { completedSets, countSetPieces, parseItemSets, type ItemSetState } from './ItemSets'
import { newRoadEventState, parseRoadEvents, type RoadEventState } from './world/WorldEventSystem'
import { resolveEnemyId } from './entities/EnemyRegistry'
import { ACHIEVEMENTS, type UnlockedAchievement } from './progression/AchievementSystem'
import { newDailyQuestState, parseDailyQuests, type DailyQuestState } from './progression/DailyQuestSystem'
import { migrateFromWaves, newExpeditionState, parseExpeditions, type ExpeditionState } from './world/ExpeditionSystem'
import { migrateBastion, newBastionState, parseBastion, type BastionState } from './bastion/BastionSystem'
import { newStreakState, parseStreak, type StreakState } from './progression/StreakSystem'
import { newStoryState, parseStory, type StoryState } from './story/StoryCampaign'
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
 *  9: Bóveda unificada (`vault`: 3 ranuras equipadas, 24 espacios, 6 rarezas, candados, números de
    serie, rarezas descubiertas). Un guardado ≤8 convierte `equippedWeapon` e `inventory` en objetos del
    catálogo (`defId` por el nombre del arma) sin perder ninguno; los Legendarios quedan con 🔒 y serie.
 * 10: curva de XP lenta (`xpToNextLevel = 120·nv^2.35 + 80·nv`) y racha ampliada (cofres de hito,
    título, Llama del Veterano, calendario). Un guardado ≤9 conserva su nivel y recalcula la XP para
    mantener el mismo % de progreso hacia el siguiente nivel; sin racha previa → 1 Escudo de bienvenida.
 * 11: equipo por héroe (`vault.equippedByClass`: arma/armadura/herramienta de cada uno de los 3 héroes)
    y bóveda de 36. Un guardado ≤10 pasa su único equipo (`vault.equipped`) al héroe activo y deja a los
    otros dos sin nada; ningún objeto se pierde.
 * 12: Grimorio (`path.heroPathChoices`: rama A/B de cada habilidad del Camino; `path.selectedUltimate`:
    Definitiva A/B por clase). Un guardado ≤11 empieza con todo en 'A' (lo de siempre).
 * 13: Guardarropa cosmético (`wardrobe`: aspectos registrados por defId, capas, tintes y aspecto por
    héroe). Un guardado ≤12 empieza con la Capa del Viajero y el Azul Real; los objetos que ya tiene y los
    hitos ya logrados se registran solos al cargar (sin avisos).
 * 14: Sets de Equipo (`itemSets.completed`), Maestría de Caza (`huntRanks`, instantánea derivada de las
    bajas del Bestiario) y Encuentros de Camino (`roadEvents`: temporizador y bendición del Altar). Un guardado
    ≤13 registra como completados los sets que ya lleva algún héroe y sus rangos salen de las bajas que ya tenía.
 * 15: Evolución de mascotas (`pets.stages`: etapa 0–2 por mascota, persiste al Ascender). Un guardado ≤14
    empieza con todas sus mascotas en la etapa 0.
 * 16: Expansión AM (`expansion`: runas, reliquias, votos, Fisura semanal, Guarnición, Auto-Herrería, Alquimia,
    perfiles, tareas del día, Códice, Libro Segundo) y ranuras de runa en los objetos (`sockets`). Un guardado ≤15
    empieza con todo vacío; los Míticos/Celestiales que ya tenía reciben sus 2 ranuras; nada se pierde.
 * `migrateSave` acepta cualquiera de ellas y rellena lo que falte con valores por defecto.
 */
export const SAVE_VERSION = 16

/** Formato persistido (archivo `saves/save.json` en escritorio, localStorage en el navegador). */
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
  /** v9: Bóveda unificada (arma, armadura, herramienta). Sustituye a equippedWeapon/inventory. */
  vault: InventoryState
  settings: Settings
  ascension: AscensionState
  pets: PetState
  /** Talentos de clase y Emblemas de Valor (opcional: guardados antiguos empiezan en 0). */
  talents?: TalentState
  /** Camino del Héroe (opcional en guardados antiguos). */
  path?: HeroPathState
  /** v13: Guardarropa cosmético (opcional en guardados antiguos). */
  wardrobe?: WardrobeState
  /** Reino (opcional: guardados antiguos empiezan sin recursos). */
  kingdom?: KingdomState
  mastery?: MasteryState
  /** v16: expansión AM (opcional en guardados antiguos). */
  expansion?: ExpansionState
  /** Estadísticas de productividad (diarias + históricas). */
  productivity: ProductivityState
  bestiary: BestiaryState
  /** v14: rangos de Maestría de Caza (informativo: se derivan de `bestiary`). */
  huntRanks?: HuntRankState
  /** v14: Sets de Equipo completados alguna vez. */
  itemSets?: ItemSetState
  /** v14: Encuentros de Camino (temporizador y bendición activa). */
  roadEvents?: RoadEventState
  achievements: UnlockedAchievement[]
  /** v5: Tablón de Contratos. */
  dailyQuests: DailyQuestState
  /** v7: Mapa del Reino / expediciones. */
  expeditions: ExpeditionState
  /** v8: Bastión, rachas y Guardia Dominical. */
  bastion: BastionState
  streak: StreakState
  /** Crónica del Reino: actos leídos y anunciados (opcional en guardados antiguos). */
  story: StoryState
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
  huntRanks: HuntRankState
  itemSets: ItemSetState
  roadEvents: RoadEventState
  achievements: UnlockedAchievement[]
  dailyQuests: DailyQuestState
  expeditions: ExpeditionState
  bastion: BastionState
  streak: StreakState
  story: StoryState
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

const SLOTS: readonly ItemSlot[] = ['weapon', 'armor', 'tool']

/** Plantilla para armas de guardados antiguos (antes del catálogo): por palabra clave del nombre. */
function legacyWeaponDefId(name: string, level: number): number {
  const exact = ITEM_DEFS.find((d) => d.slot === 'weapon' && name.startsWith(tIn('es', `item.${d.defId}` as TranslationKey)))
  if (exact) return exact.defId
  const n = name.toLowerCase()
  if (n.includes('arco') || n.includes('ballesta')) return level >= 21 ? 1006 : 1003
  if (n.includes('vara') || n.includes('báculo') || n.includes('cetro') || n.includes('grimorio')) return level >= 25 ? 1007 : 1004
  if (n.includes('hacha') || n.includes('martillo')) return 1008
  if (n.includes('claymore')) return 1005
  return level >= 17 ? 1005 : 1002
}

/**
 * Lee un objeto del formato actual o un arma del formato antiguo (`id`, `wave`, 4 rarezas):
 * nunca se pierde un objeto del jugador.
 */
function parseItem(v: unknown, fallbackNow: number): Item | null {
  const o = asObj(v)
  const rarity = o['rarity']
  const id = o['instanceId'] ?? o['id']
  if (typeof id !== 'string' || typeof o['name'] !== 'string') return null
  if (typeof rarity !== 'string' || !RARITY_ORDER.includes(rarity as Rarity)) return null
  const level = int(o['itemLevel'] ?? o['wave'], 1, 1)
  const name = o['name'].slice(0, 48)
  const rawDef = o['defId']
  const defId = typeof rawDef === 'number' && isValidDefId(rawDef) ? rawDef : legacyWeaponDefId(name, level)
  const def = getItemDef(defId)
  const slot: ItemSlot = def?.slot ?? 'weapon'
  if (rarity === 'mythic' && !(def && 'passive' in def && def.passive2 === undefined)) return null
  if (rarity === 'celestial' && !(def && 'passive2' in def)) return null
  const rawStats = asObj(o['stats'])
  const stats: ItemStats = {}
  for (const key of ITEM_STAT_KEYS) {
    const value = rawStats[key]
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) stats[key] = value
  }
  const enchant = o['enchant']
  const serial = o['serial']
  const item: Item = {
    instanceId: id,
    defId,
    slot,
    name,
    rarity: rarity as Rarity,
    itemLevel: level,
    stats,
    sellValue: int(o['sellValue'], sellValueFor(level, rarity as Rarity), 0),
    obtainedAt: int(o['obtainedAt'], fallbackNow, 0),
    locked: o['locked'] === true || ((rarity === 'legendary' || rarity === 'mythic' || rarity === 'celestial') && o['locked'] === undefined),
  }
  if (slot === 'weapon' && (enchant === 'fire' || enchant === 'ice' || enchant === 'lightning')) item.enchant = enchant
  if (typeof serial === 'number' && Number.isInteger(serial) && serial > 0) item.serial = serial
  if (o['origin'] === 'market') item.origin = 'market'
  const sockets = parseSockets(o['sockets'])
  if (sockets) item.sockets = sockets
  normalizeSockets(item)
  return item
}

function parseVault(o: Obj, now: number, activeClass: ClassId): InventoryState {
  const inv = newInventory()
  const vault = asObj(o['vault'])
  const legacy = o['vault'] === undefined
  const byClass = asObj(vault['equippedByClass'])
  const seen = new Set<string>()
  const parseLoadout = (raw: unknown, classId: ClassId): void => {
    const eq = asObj(raw)
    for (const slot of SLOTS) {
      const it = parseItem(eq[slot], now)
      if (!it || it.slot !== slot || seen.has(it.instanceId)) continue
      seen.add(it.instanceId)
      inv.equippedByClass[classId][slot] = it
    }
  }
  if (legacy) {
    const w = parseItem(o['equippedWeapon'], now)
    if (w && w.slot === 'weapon') inv.equippedByClass[activeClass].weapon = w
  } else if (vault['equippedByClass'] !== undefined) {
    for (const id of CLASS_IDS) parseLoadout(byClass[id], id)
  } else {
    // ≤ v10: un solo equipo → pasa al héroe activo; los otros dos empiezan sin nada.
    parseLoadout(vault['equipped'], activeClass)
  }
  const rawItems = legacy ? o['inventory'] : vault['items']
  const items = Array.isArray(rawItems) ? rawItems : []
  inv.items = items
    .map((x) => parseItem(x, now))
    .filter((w): w is Item => w !== null && !seen.has(w.instanceId))
    .slice(0, LIMITS.inventory)
  // Números de serie: los antiguos Legendarios reciben uno nuevo al migrar.
  let next = int(vault['nextSerial'], 1, 1)
  const all = [...inv.items, ...allEquipped(inv)]
  for (const it of all) if (it?.serial !== undefined) next = Math.max(next, it.serial + 1)
  for (const it of all) {
    if (it && it.serial === undefined && (it.rarity === 'legendary' || it.rarity === 'mythic' || it.rarity === 'celestial')) it.serial = next++
  }
  inv.nextSerial = next
  const disc = Array.isArray(vault['discovered']) ? vault['discovered'] : []
  const found = new Set<Rarity>(disc.filter((r): r is Rarity => typeof r === 'string' && RARITY_ORDER.includes(r as Rarity)))
  for (const it of all) if (it) found.add(it.rarity)
  inv.discovered = RARITY_ORDER.filter((r) => found.has(r))
  const myth = Array.isArray(vault['mythicsFound']) ? vault['mythicsFound'] : []
  inv.mythicsFound = [...new Set(myth.filter((d): d is number => typeof d === 'number' && isValidDefId(d) && d >= 9001))]
  return inv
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
  // v15: etapa de evolución (≤ v14 o corrupta → 0); solo para mascotas desbloqueadas.
  const stages = asObj(o['stages'])
  for (const id of out.unlocked) {
    const st = stages[id]
    if (isPetStage(st) && st > 0) out.stages[id] = st
  }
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
  const savedAt = o['lastSavedTimestamp'] ?? o['savedAt']
  progress.inventory = parseVault(o, typeof savedAt === 'number' && Number.isFinite(savedAt) ? savedAt : 0, progress.classId)
  progress.ascension = parseAscension(o['ascension'])
  progress.ascension.bestWave = Math.max(progress.ascension.bestWave, progress.wave)
  progress.pets = parsePets(o['pets'])
  progress.talents = parseTalents(o['talents'])
  progress.path = parseHeroPath(o['path'])
  progress.wardrobe = parseWardrobe(o['wardrobe'])
  progress.kingdom = parseKingdom(o['kingdom'])
  progress.mastery = parseMastery(o['mastery'])
  progress.expansion = parseExpansion(o['expansion'])
  const settings = o['settings'] === undefined ? { ...DEFAULT_SETTINGS } : sanitizeSettings(o['settings'])
  const streak = parseStreak(o['streak'])
  const version = int(o['version'] ?? o['saveVersion'], 1, 1)
  if (version < 10) {
    // Misma proporción de progreso con la nueva curva (el nivel no cambia).
    const ratio = Math.min(0.999, progress.xp / Math.max(1, legacyXpToNextLevel(progress.level)))
    progress.xp = Math.floor(ratio * xpToNextLevel(progress.level))
    if (o['streak'] === undefined && Object.keys(o).length > 0) streak.shields = Math.max(streak.shields, 1)
  }
  const ts = o['lastSavedTimestamp'] ?? o['savedAt']
  const bestiary = parseBestiary(o['bestiary'])
  const itemSets = parseItemSets(o['itemSets'])
  if (version < 14) {
    // Sets que ya lleva algún héroe al actualizar: cuentan como completados (sin aviso).
    for (const id of CLASS_IDS) {
      const l = progress.inventory.equippedByClass[id]
      for (const set of completedSets(countSetPieces([l.weapon, l.armor, l.tool], progress.level, progress.wave))) {
        if (!itemSets.completed.includes(set)) itemSets.completed.push(set)
      }
    }
  }
  return {
    progress,
    settings,
    lastSavedTimestamp: typeof ts === 'number' && Number.isFinite(ts) && ts > 0 ? ts : null,
    version: int(o['version'] ?? o['saveVersion'], 1, 1),
    productivity: parseProductivity(o['productivity']),
    bestiary,
    huntRanks: huntRanksOf(bestiary),
    itemSets,
    roadEvents: parseRoadEvents(o['roadEvents']),
    achievements: parseAchievements(o['achievements']),
    dailyQuests: parseDailyQuests(o['dailyQuests']),
    expeditions:
      o['expeditions'] !== undefined
        ? parseExpeditions(o['expeditions'])
        : migrateFromWaves(progress.wave, o['seals'], progress.ascension.ascensions),
    streak,
    story: parseStory(o['story']),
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
  itemSets?: ItemSetState
  roadEvents?: RoadEventState
  achievements: UnlockedAchievement[]
  dailyQuests: DailyQuestState
  expeditions: ExpeditionState
  bastion: BastionState
  streak: StreakState
  story: StoryState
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
    story: newStoryState(),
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
    vault: progress.inventory,
    settings: { ...settings },
    ascension: progress.ascension,
    pets: progress.pets,
    talents: progress.talents,
    path: progress.path,
    wardrobe: progress.wardrobe,
    kingdom: progress.kingdom,
    mastery: progress.mastery,
    expansion: progress.expansion,
    productivity: meta.productivity,
    bestiary: meta.bestiary,
    huntRanks: huntRanksOf(meta.bestiary),
    itemSets: meta.itemSets ?? { completed: [] },
    roadEvents: meta.roadEvents ?? newRoadEventState(),
    achievements: meta.achievements,
    dailyQuests: meta.dailyQuests,
    expeditions: meta.expeditions,
    bastion: meta.bastion,
    streak: meta.streak,
    story: meta.story,
    lastSundayGreetingDate: meta.lastSundayGreetingDate,
    savedAt: now,
    lastSavedTimestamp: now,
  }
}

/** Texto JSON → partida válida (migrada a la versión actual), o null si no es JSON. Nunca lanza. */
export function parseSaveText(text: string | null): LoadedGame | null {
  if (!text) return null
  try {
    return migrateSave(JSON.parse(text) as unknown)
  } catch {
    return null
  }
}

/**
 * Backend síncrono sobre una interfaz tipo localStorage (heredado; el renderer usa ahora
 * `src/platform/SaveStore.ts`: archivo en escritorio, localStorage en el navegador).
 */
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
