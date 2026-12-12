import { bossTrophiesMask } from './bastion/BastionLife'
import { addMods, newMods, type ExpansionMods } from './ExpansionMods'
import type { ExpansionState } from './ExpansionState'
import { addRune, reclaimRunes, rollRune, rollRuneDrop, runeFee, runeMods, runeName, socketRune, unsocketRune, type RuneId, type SocketResult } from './RuneSystem'
import { REACTIONS, type ReactionId } from './SynergySystem'
import { bestRelic, RELICS, relicMods, relicName, rollOffer, type RelicId } from './ExpeditionRelics'
import { t } from '../i18n'
import type { Item } from './items/ItemCatalog'
import {
  CAPES,
  DYES,
  emptyLoadout,
  reconcileUnlocks,
  setCape,
  setDye,
  setTransmog,
  type CapeId,
  type DyeId,
  type WardrobeContext,
  type WardrobeResult,
} from './wardrobe/WardrobeSystem'
import { CLASS_IDS, CLASSES, getClass, type ClassConfig, type ClassId } from './classes/ClassRegistry'
import { CombatSystem, type EffectiveStats } from './CombatSystem'
import { BackgroundSystem } from './world/BackgroundSystem'
import { MusicSystem } from './audio/MusicSystem'
import { WEATHER, WEATHER_INFO, WeatherSystem, weatherModifiers, type WeatherModifiers } from './world/WeatherSystem'
import { ULTIMATE, ULTIMATES, ultimateFor, UltimateSystem, type UltimateImpact, type UltimateKind } from './abilities/UltimateSystem'
import { BASTION, CRIT_HARD_CAP, LEVEL_MILESTONE_EVERY, LIMITS, DAILY_QUESTS, ENERGY, EXPEDITION, STREAK, FEET_SINK, GAME_FEEL, GAME_HEIGHT, GROUND_HEIGHT, HERO_BASE, POMODORO, SAVE } from './config'
import { Enemy, ENEMY_DEFS, waveScale, WAVE_SCALING } from './entities/Enemy'
import { Hero } from './entities/Hero'
import { feedCheck, Pet, PET_ARMY_RESERVE_HOURS, PET_DEFS, PET_TUNING, petModifiers, petStage, type FeedCheck, type PetId } from './entities/PetSystem'
import { Companion, companionMult, PARTY, partyDpsRatio } from './entities/Companion'
import { enchantCost, enchantEquipped, ENCHANTS, fuseCost, fuseSelection, nextRarity, type FusableRarity } from './items/ForgeSystem'
import { DAY_NIGHT, DayNightSystem, PHASE_LABEL, type DayPhaseOverride } from './world/DayNightSystem'
import { formatNumber } from './format'
import { Fx } from './Fx'
import {
  computeEquipmentBonuses,
  formatSerial,
  generateItem,
  MYTHIC_TUNING,
  CLASS_WEAPON_KIND,
  NO_EQUIPMENT_BONUSES,
  RARITIES,
  rarityIndex,
  type EquipmentBonuses,
  type Enchant,
  type ItemSlot,
  type MythicPassive,
  type Rarity,
  itemName,
} from './items/ItemCatalog'
import { QUICK_SELL_RARITIES, sellValueByRarity, addToInventory, allEquipped, canEquip, equippedList, equipItem, findItem, sellByRarity, sellItem, stampNewItem, toggleLock, unequipSlot } from './items/Inventory'
import { LocalMockInventoryProvider, type DropContext, type GrantedItem, type IInventoryProvider } from './integrations/InventoryBridge'
import { PomodoroSystem } from './PomodoroSystem'
import { ascend, buyPerk, perkModifiers, type PerkId } from './progression/AscensionSystem'
import { dayKey, newProductivityState, ProductivityStats } from './progression/ProductivityStats'
import { BestiarySystem } from './progression/BestiarySystem'
import { AchievementSystem, type AchievementDef } from './progression/AchievementSystem'
import { ToastQueue } from './progression/ToastQueue'
import {
  DailyQuestSystem,
  newDailyQuestState,
  questReward,
  QUEST_DEFS,
  type ChestRarity,
  type QuestId,
  type QuestReward,
} from './progression/DailyQuestSystem'
import { TWITCH, TwitchSystem, type ChatCommand } from './social/TwitchSystem'
import { CAMP, CampSystem, computeOfflineReward, type OfflineReward } from './progression/OfflineSystem'
import { newRoadEventState, ROAD_EVENTS, type BlessingKind, type RoadKind, WORLD_EVENTS, WorldEventSystem, type WorldEventKind } from './world/WorldEventSystem'
import { newProgress, type PlayerProgress } from './Progress'
import { serialize, type LoadedGame, type SaveData } from './SaveSystem'
import { DEFAULT_SETTINGS, type Settings } from './Settings'
import { computeStats, xpToNextLevel, type StatBlock } from './stats'
import { completedSets, countSetPieces, NO_SET_BONUSES, setBonuses, type ItemSetState, type SetBonuses, type SetCounts } from './ItemSets'
import type { Rng } from './types'
import { tryBuyUpgrade, type BuyResult, type UpgradeId } from './UpgradeSystem'
import { BiomeSystem, type BiomeId } from './world/BiomeSystem'
import { BastionSystem, BUILDINGS, newBastionState, type BastionModifiers, type BuildingId, type UpgradeCheck } from './bastion/BastionSystem'
import { BASTION_ANCHORS, BASTION_LAYOUT, SceneSystem } from './bastion/SceneSystem'
import { ACTS, BOSS_BARKS, CHARACTERS, newStoryState, StoryCampaign, type StoryAct } from './story/StoryCampaign'
import { newStreakState, streakBonus, StreakSystem, type GapOutcome, type StreakMilestone } from './progression/StreakSystem'
import { SundayBonusSystem, type SundayMultipliers } from './progression/SundayBonusSystem'
import { ExpeditionSystem, newExpeditionState, type ExpeditionResult } from './world/ExpeditionSystem'
import { PLAYABLE_REGIONS, MECHANICS, REGIONS, type MechanicDef, type PlayableRegionId } from './world/RegionRegistry'
import { BIOME_ROSTERS } from './entities/EnemyRegistry'
import { NO_MODS, type EnemyMods } from './entities/Enemy'
import { ELITE, ELITE_AFFIXES } from './entities/EliteAffixes'
import { heroPower, recommendedPower } from './progression/PowerRating'
import { familyPowerMult, MECHANIC_POWER, WEAPON_FAMILIES, weaponFamily, type WeaponFamilyDef } from './weaponStyles'
import { attunedEquipment, isPurchased } from './items/PurchaseRules'
import { applyVowsOnAscend, togglePendingVow, vowActive, VOWS, vowSoulsMult, type VowId } from './VowSystem'
import { ensureRiftWeek, isoWeekKey, recordRiftKill, RIFT, riftClaimed, riftMods } from './WeeklyRiftSystem'
import type { ArmyMode } from './ExpansionState'
import { AUTO_FORGE, noteAutoForge, shouldSellCommons, takeAutoForgeSummary, type AutoSellMode } from './AutoForgeSystem'
import { addBrew, alchemyMods, canStore, drink, ELIXIRS, elixirName, tickAlchemy, type ElixirId } from './AlchemySystem'
import { LOADOUTS, sanitizeName } from './LoadoutSystem'
import { ITEM_SLOTS } from './items/ItemCatalog'
import { CYCLES, ensureDeskDay, setTaskText, toggleTask, type PomoCycle } from './DeskSystem'
import { BANTER, nextBanterGap, pickBanter, type BanterLine } from './BanterSystem'
import { ensureLogDay, noteLoot } from './DayLog'
import { codexXpPct, pageTitleKey, rollCodexPage } from './CodexSystem'
import { bookTwoMods, canChooseBookTwo, chooseBookTwo, epilogueKey, titleKey, type BookTwoChoice } from './story/BookTwo'
import { INSPIRATION, InspirationTracker } from './InspirationSystem'
import {
  CITIES,
  cityTitle,
  describeCityBonus,
  FIELDS,
  KingdomSystem,
  MAX_CITY_LEVEL,
  newKingdomState,
  RESOURCE_IDS,
  RESOURCE_INFO,
  rollResourceDrop,
  type FieldId,
  type KingdomBuyResult,
  type KingdomCost,
  type KingdomModifiers,
  type ResourceBag,
} from './kingdom/KingdomSystem'
import {
  ARMY,
  armyBonuses,
  armyUpkeep,
  armyCapacity,
  armySize,
  barracksCost,
  MAX_BARRACKS_LEVEL,
  NO_ARMY,
  recruitCheck,
  UNITS,
  type ArmyBonuses,
  type RecruitCheck,
  type UnitId,
} from './kingdom/ArmySystem'
import { addMasteryXp, masteryNeed as masteryNeedFor, masteryBonuses, MASTERY_XP, newMasteryState, type MasteryBonuses } from './classes/ClassMastery'
import { NO_SKILLS, pathWeaponDef, pendingWeapons, skillSet, unlockedSkills, type PathBranch, type SkillSet } from './classes/HeroPath'
import {
  bossEmblems,
  eliteEmblems,
  heroRank,
  newTalentState,
  talentBonuses,
  tryBuyTalent,
  type HeroRank,
  type TalentBonuses,
  type TalentBuyResult,
} from './classes/TalentSystem'
import { rollLootSlot, type DropSource, type LootContext } from './items/LootEngine'

const VETERAN_FLAME = ['#fb923c', '#f59e0b', '#fde047'] as const
const RUNE_DROP_COLORS = ['#c4b5fd', '#a78bfa', '#fde68a', '#ffffff'] as const
const LIGHTNING_COLORS = ['#e0f2fe', '#7dd3fc', '#ffffff'] as const
const HOLY_COLORS = ['#ffffff', '#fff7cc', '#fde68a', '#facc15'] as const
const ARROW_COLORS = ['#34d399', '#a7f3d0', '#ffffff'] as const
const METEOR_COLORS = ['#f97316', '#fb923c', '#fde047', '#292524', '#7c2d12'] as const
const ULT_COLOR: Readonly<Record<UltimateKind, string>> = {
  holy: '#fde68a',
  arrowRain: '#34d399',
  meteor: '#fb923c',
  banner: '#facc15',
  hunterShot: '#a3e635',
  timeRift: '#a78bfa',
}
const RIFT_COLORS = ['#a78bfa', '#c4b5fd', '#22d3ee', '#ffffff'] as const

/**
 * Estado completo del juego y sus reglas. Lógica pura: sin DOM, sin Canvas, sin Electron.
 * Las capas de presentación leen sus getters y llaman a sus comandos.
 */
/** Colores del destello al recoger cada materia prima. */
const RESOURCE_SPARK = {
  wood: ['#a16207', '#ca8a04', '#fde68a'],
  stone: ['#9ca3af', '#d1d5db', '#f3f4f6'],
  wheat: ['#facc15', '#fde047', '#fef9c3'],
} as const

/** Lo que el equipo propio de un compañero aporta a su apoyo. */
export interface CompanionGear {
  attack: number
  maxHp: number
  /** Multiplicador de la Bendición del Paladín (arma × armadura, 1..maxHealFactor). */
  healFactor: number
  /** Encantamiento de SU arma (lo heredan sus proyectiles). */
  enchant: Enchant | null
}

const NO_COMPANION_GEAR: CompanionGear = { attack: 0, maxHp: 0, healFactor: 1, enchant: null }

export const COMPANION_GEAR = {
  /** Tope de la Bendición por equipo del Paladín compañero. */
  maxHealFactor: 2,
} as const

export class GameWorld {
  progress: PlayerProgress = newProgress()
  settings: Settings = { ...DEFAULT_SETTINGS }
  stats: StatBlock
  /** Bonos porcentuales y pasivas del equipo (se recalculan con las stats). */
  equipBonuses: EquipmentBonuses = NO_EQUIPMENT_BONUSES
  /** Bonos de los Sets de Equipo del líder (los de stats también los aplica cada compañero). */
  setMods: SetBonuses = NO_SET_BONUSES
  /** Sets completados alguna vez (v14). */
  itemSets: ItemSetState = { completed: [] }
  /** Modificadores agregados de la expansión AM (runas, reliquias...). Se recalculan con las stats. */
  expMods: ExpansionMods = newMods()
  /** Carga de energía sin el Bardo (Bastión + herramientas + set). */
  private baseChargeMult = 1
  private bardHealAcc = 0
  /**
   * Ventana oculta con la tecla del jefe (tick de 1 Hz): los temporizadores de los Encuentros de
   * Camino no avanzan. Lo fija main.ts; la lógica nunca consulta el DOM.
   */
  backgrounded = false
  /** Piezas válidas de cada set del líder (tooltip y guardado). */
  setCounts: SetCounts = { oak_frontier: 0, dragon_forge: 0, tide_frost: 0, astral_chronicler: 0 }
  /** Bonos de los Talentos de la clase actual (se recalculan con las stats). */
  talentMods: TalentBonuses = talentBonuses(newTalentState(), 'warrior')
  /** Clase con los Talentos aplicados (quemadura y robo de vida). */
  private classCfg: ClassConfig = getClass('warrior')
  /** Bonos de la Maestría de la clase actual y del Legado (se recalculan con las stats). */
  masteryMods: MasteryBonuses = masteryBonuses(newMasteryState(), 'warrior')
  /** Habilidades del Camino del Héroe activas (según clase y nivel). */
  skills: SkillSet = NO_SKILLS
  /** Reino (Madera, Trigo, producción y ciudades); su estado vive en progress.kingdom. */
  private readonly kingdomSys = new KingdomSystem(newKingdomState())
  /** Bonos de las ciudades (se recalculan con las stats). */
  kingdomMods: KingdomModifiers = this.kingdomSys.modifiers
  /** Bonos del ejército (cero si pasa hambre). */
  armyMods: ArmyBonuses = { ...NO_ARMY }
  private armyTimer = 0
  /** Segundos desplegado en Guarnición desde la última cosecha (se cobran en Trigo). */
  private garrisonDeploySec = 0
  /** Jefe mutado de la Fisura en combate (null si no hay). */
  private riftEnemy: Enemy | null = null
  private riftStartedAt = 0
  /** Resumen discreto de la Auto-Herrería. */
  private autoForgeSummaryTimer: number = AUTO_FORGE.summaryEvery
  /** Inspiración del Escriba (solo pulsos genéricos de actividad). */
  readonly inspiration = new InspirationTracker()
  /** Cuenta atrás para ir al Bastión tras el Jefe Pomodoro con el ciclo activo (-1 = nada). */
  private breakTimer = -1
  /** Charla en curso del trío (null = nadie habla). Se lee desde el Renderer. */
  banter: BanterLine | null = null
  private banterTimer: number = BANTER.minGap
  private banterMythic = false
  /** Los otros dos héroes del grupo, en fila detrás del líder. */
  companions: Companion[] = []
  /**
   * Stats de cada compañero con SU arma y armadura (nunca su herramienta: los bonos económicos son
   * solo del líder). Escalan su apoyo; se recalculan con las stats del líder.
   */
  /** Familia del arma del líder y de cada héroe (se recalcula con el equipo). */
  leaderFamily: WeaponFamilyDef = WEAPON_FAMILIES.light_sword
  readonly families: Record<ClassId, WeaponFamilyDef> = { warrior: WEAPON_FAMILIES.light_sword, archer: WEAPON_FAMILIES.shortbow, mage: WEAPON_FAMILIES.staff }
  companionStats: Record<ClassId, CompanionGear> = { warrior: NO_COMPANION_GEAR, archer: NO_COMPANION_GEAR, mage: NO_COMPANION_GEAR }
  /** Origen de los objetos (local hoy, Steam Inventory mañana). */
  readonly items: IInventoryProvider
  private auraTimer = 0
  /** Daño acumulado del lanzamiento en curso (para el evento ultimate_cast). */
  private ultDamage = 0
  /** Energía que devuelve el Disparo del Cazador al rematar (se suma al terminar el lanzamiento). */
  private ultRefund = 0
  private weatherBiome: BiomeId | null = null
  readonly hero: Hero
  readonly fx: Fx
  readonly combat: CombatSystem
  readonly pomodoro = new PomodoroSystem()
  /** Habilidades Definitivas por clase (energía, lanzamiento, cráter). */
  readonly ultimate = new UltimateSystem()
  /** Escenario con parallax (scroll suavizado y reloj ambiental). */
  readonly background = new BackgroundSystem()
  /** Clima dinámico por bioma (bonos por clase, rayos, partículas). */
  readonly weather: WeatherSystem
  /** Reproductor de música (estado declarativo; lo suena src/audio/MusicPlayer). */
  readonly music: MusicSystem
  /** Modificadores del clima de este frame (se recalculan en update). */
  weatherMods: WeatherModifiers = weatherModifiers('clear', 'warrior')
  private readonly ultImpacts: UltimateImpact[] = []
  readonly biome: BiomeSystem
  readonly camp = new CampSystem()
  readonly worldEvents: WorldEventSystem
  readonly dayNight: DayNightSystem
  readonly productivity: ProductivityStats
  readonly bestiary = new BestiarySystem()
  readonly achievements: AchievementSystem
  /** Tablón de Contratos: 3 misiones diarias. */
  readonly quests: DailyQuestSystem
  readonly toasts = new ToastQueue()
  /** Mapa del Reino: región activa, nivel y tramo de la expedición. */
  readonly expedition = new ExpeditionSystem(newExpeditionState())
  private crisisTimer = 0
  /** Estandarte dorado "¡NIVEL X ALCANZADO!" (solo presentación, lo dibuja el Renderer). */
  levelBanner: { title: string; subtitle: string; time: number } | null = null
  /** Botín Épico+ que espera a verse la expedición para caer al suelo (máx. 8). */
  /** El primer reconciliado del Guardarropa tras cargar no avisa (registra lo que ya había). */
  private wardrobeSilent = true
  private readonly pendingVisualDrops: { x: number; top: number; rarity: Rarity; color: string }[] = []
  private flameTimer = 0
  /** Escena visible (expedición o Bastión) con fundido. */
  readonly scene = new SceneSystem()
  /** Bastión Medieval: Piedra de Reino, edificios y Bien Descansado. */
  readonly bastion: BastionSystem
  /** Rachas diarias (objetivo del día, escudos, Refugio de Fin de Semana). */
  readonly streak: StreakSystem
  /** Crónica del Reino (trama principal). */
  readonly story = new StoryCampaign(newStoryState())
  private storyChecked = false
  /** Guardia Dominical (paga doble). */
  readonly sunday: SundayBonusSystem
  /** Último domingo en que se mostró el saludo dominical. */
  lastSundayGreetingDate = ''
  private dailyTimer = 0
  private sparkTimer = 0
  /** Se avisa al desbloquear un logro (puente opcional a Steam, fuera de src/game). */
  onAchievementUnlocked: ((def: AchievementDef) => void) | null = null
  readonly twitch: TwitchSystem
  /** Jefe del Chat en espera (si ya había un jefe en pantalla). */
  private pendingChatBoss: string | null = null
  /** Mascota activa en el mundo (null si ninguna). */
  pet: Pet | null = null
  /** Recompensa offline pendiente de reclamar (modal de bienvenida). */
  pendingOffline: OfflineReward | null = null
  width = 800
  readonly height = GAME_HEIGHT
  private saveTimer = 0
  /** true cuando hay cambios que conviene guardar ya. */
  saveRequested = false

  constructor(
    private readonly rng: Rng = Math.random,
    private readonly now: () => number = Date.now,
    hourNow: () => number = () => {
      const d = new Date(now())
      return d.getHours() + d.getMinutes() / 60
    },
  ) {
    this.dayNight = new DayNightSystem(hourNow)
    this.twitch = new TwitchSystem(now)
    this.fx = new Fx(rng)
    // El Bastión va antes de las stats: la Herrería modifica el equipo.
    this.sunday = new SundayBonusSystem(now)
    this.streak = new StreakSystem(newStreakState(), this.fx.bus)
    this.streak.attach()
    this.bastion = new BastionSystem(newBastionState(), this.fx.bus, () => this.sundayMults.stoneMultiplier)
    this.bastion.attach()
    this.items = new LocalMockInventoryProvider(() => this.progress.inventory, rng, now)
    this.syncFamilies()
    this.stats = this.computeStats()
    // Partida nueva: los compañeros también necesitan sus stats desde el primer frame.
    for (const id of CLASS_IDS) if (id !== this.progress.classId) this.companionStats[id] = this.computeCompanion(id)
    this.hero = new Hero(this.stats.maxHp)
    this.productivity = new ProductivityStats(newProductivityState(), now)
    this.productivity.attach(this.fx.bus)
    this.bestiary.attach(this.fx.bus, (enemy, rank) => {
      if (rank === 0) return
      this.toasts.push(t('hunt.rankUp', { rank: t(`hunt.rank${rank}`) }), `${ENEMY_DEFS[enemy].name}: ${t(`hunt.perk${rank}`)}`)
    })
    this.fx.bus.on('bastion_upgraded', () => this.applyBastionModifiers())
    this.fx.bus.on('streak_milestone_reached', (e) => {
      this.toasts.push(t('gw.streakChest.title', { days: e.day }), t('gw.streakChest.body'))
      this.fx.events.push({ type: 'questReady' })
    })
    this.fx.bus.on('streak_day_completed', (e) => {
      this.toasts.push(t('gw.streakDay.title', { day: e.streak }), t('gw.streakDay.body'))
      if (this.bastion.syncCourtyard(this.streak.state.longestStreak)) {
        this.toasts.push(t('gw.courtyard.title'), t('gw.courtyard.body', { level: this.bastion.level('courtyard') }))
      }
      this.saveRequested = true
    })
    this.quests = new DailyQuestSystem(newDailyQuestState(), rng, now, this.fx.bus)
    this.quests.attach()
    this.quests.onCompleted = (def) => {
      this.toasts.push(t('gw2.questReady'), def.description)
      this.fx.events.push({ type: 'questReady' })
      this.saveRequested = true
    }
    // Los logros se enganchan los últimos: leen contadores ya actualizados.
    this.achievements = new AchievementSystem(
      [],
      () => ({
        progress: this.progress,
        totals: this.productivity.total,
        bestiary: this.bestiary,
        quests: this.quests.state,
        expeditions: this.expedition.state,
        bastion: this.bastion.state,
        sundayActive: this.sundayMults.isActive,
        storyRead: this.story.state.read,
      }),
      now,
    )
    this.achievements.attach(this.fx.bus, (def) => {
      this.toasts.push(t('gw.achievement'), def.name)
      this.fx.events.push({ type: 'achievement' })
      this.onAchievementUnlocked?.(def)
      this.fx.bus.emit({ type: 'achievement_unlocked', id: def.id })
      this.saveRequested = true
    })
    this.biome = new BiomeSystem(rng)
    this.weather = new WeatherSystem(rng)
    this.music = new MusicSystem(rng)
    this.worldEvents = new WorldEventSystem(rng)
    this.combat = new CombatSystem(this.hero, this.fx, rng, {
      effectiveStats: () => this.effectiveStats(),
      classConfig: () => this.classConfig,
      createNextEnemy: () => this.createNextEnemy(),
      // La fila solo se llena con enemigos de la expedición (nunca con el Jefe del Chat).
      canQueue: () => this.pendingChatBoss === null && this.expedition.canSpawnMore,
      onEnemyKilled: (e) => this.onEnemyKilled(e),
      onScroll: (dx) => {
        this.biome.scroll(dx)
        this.background.push(dx)
        this.ultimate.scroll(dx)
      },
      onHeroAttack: () => this.ultimate.charge(ULTIMATE.perAttack + this.skills.energyPerHit),
      lifestealBonus: () => this.weatherMods.lifestealBonus,
      enemyAttackSpeedMult: () => this.weatherMods.enemyAttackSpeedMult * (this.hero.riftTime > 0 ? ULTIMATE.timeRift.enemyAttackSpeedMult : 1),
      enchant: () => this.progress.inventory.equippedByClass[this.progress.classId].weapon?.enchant ?? null,
      damageMult: (e) =>
        this.bestiary.damageMult(e.def.id) *
        this.mechanic.damageMult *
        (e.vulnerableTime > 0 ? ULTIMATE.arrowRain.vulnerableMult : 1) *
        this.weatherMods.damageMult *
        (this.dayNight.isNight ? 1 + this.equipBonuses.nightDamagePercent : 1) *
        (e.elite || e.def.isBoss ? 1 + this.talentMods.eliteDmg + this.masteryMods.eliteDmg + this.setMods.eliteDmg + this.expMods.eliteBossDmgPct : 1) *
        (e.def.isBoss ? 1 + this.expMods.bossDmgPct : 1),
      fireEnchantMult: () => 1 + this.setMods.burnPct,
      equipment: () => this.equipBonuses,
      onHeroDown: (e) => this.onHeroDown(e),
      skills: () => this.skills,
      blockChance: () => this.masteryMods.block,
      family: () => this.leaderFamily,
      onParry: () => {
        // +15 de energía directa (sin multiplicadores), también con la barra casi llena.
        if (!this.ultimate.casting) this.ultimate.energy = Math.min(ULTIMATE.max, this.ultimate.energy + GAME_FEEL.parryEnergy)
      },
      onReaction: (kind) => this.onReaction(kind),
    })
    this.hero.x = Math.round(this.width * HERO_BASE.startRatio)
    this.layout()
  }

  // ---------- Lectura ----------

  get groundTop(): number {
    return this.height - GROUND_HEIGHT
  }

  get feetY(): number {
    return this.groundTop + FEET_SINK
  }

  get classConfig(): ClassConfig {
    return this.classCfg
  }

  /** Rango del héroe según sus Talentos de clase. */
  get heroRank(): HeroRank {
    return heroRank(this.progress.talents, this.progress.classId)
  }

  /** Compra un rango de Talento de la clase actual con Emblemas de Valor. */
  buyTalent(id: string): TalentBuyResult {
    const p = this.progress
    const before = this.heroRank.tier
    const result = tryBuyTalent(p.talents, p.classId, id)
    if (!result.ok) return result
    this.refreshStats('healDiff')
    const rank = this.heroRank
    if (rank.tier > before) {
      this.toasts.push(t('gw.newRank'), `${CLASSES[p.classId].name} ${rank.title}`)
      this.fx.particles.goldenAura(this.hero.centerX, this.hero.feetY, 30, 14)
      this.fx.events.push({ type: 'levelUp', level: p.level })
    }
    this.fx.bus.emit({ type: 'talent_purchased', talent: id, rankTier: rank.tier })
    this.requestSave()
    return result
  }

  private addEmblems(n: number, x: number, y: number): void {
    if (n <= 0) return
    const t = this.progress.talents
    t.emblems += n
    t.lifetimeEmblems += n
    this.fx.text(`+${n} 🎖️`, x, y, 'info', '#fde68a')
  }

  // ---------- Camino del Héroe ----------

  /** Avisa de las habilidades desbloqueadas al pasar de `from` a `to`. */
  private announceSkills(from: number, to: number): void {
    const p = this.progress
    for (const s of unlockedSkills(p.classId, to, p.path.heroPathChoices[p.classId])) {
      if (s.level > from && s.level <= to) {
        this.toasts.push(t('gw2.newSkill', { skill: `${s.icon} ${s.name}` }), s.text, 5, '#fde68a')
        this.fx.bus.emit({ type: 'skill_unlocked', skill: s.id })
      }
    }
  }

  /** ¿Se está luchando contra el Jefe de la Región? (el Grimorio y la Definitiva quedan bloqueados) */
  get inRegionBossFight(): boolean {
    const e = this.combat.enemy
    return !!e && !e.dead && this.isRegionBoss(e)
  }

  /**
   * Grimorio: elige la rama A/B de la habilidad `index` (0..4) de una clase. Gratis, cuando quieras,
   * salvo en plena pelea contra el Jefe de la Región.
   */
  chooseSkillBranch(classId: ClassId, index: number, branch: PathBranch): 'ok' | 'boss' | 'same' {
    const list = this.progress.path.heroPathChoices[classId]
    if (index < 0 || index >= list.length) return 'same'
    if (list[index] === branch) return 'same'
    if (this.inRegionBossFight) return 'boss'
    list[index] = branch
    this.refreshStats('keepRatio')
    this.requestSave()
    return 'ok'
  }

  /**
   * Entrega el arma del Camino que toque a la clase actual. Si hay varias pendientes (guardado
   * antiguo o cambio de clase a nivel alto) se entrega solo la mejor y las demás se dan por vistas.
   */
  claimPathWeapons(): void {
    const p = this.progress
    const pending = pendingWeapons(p.path, p.classId, p.level)
    const best = pending[pending.length - 1]
    if (!best) return
    if (p.inventory.items.length >= LIMITS.inventory) return // Se reintenta al liberar espacio (próximo nivel o carga).
    const def = pathWeaponDef(p.classId, best)
    for (const w of pending) p.path.claimed[p.classId].push(w.level)
    if (!def) return
    const item = generateItem(this.rng, 'weapon', Math.max(p.wave, p.level), best.rarity, this.now(), def.defId)
    stampNewItem(p.inventory, item, this.rng)
    const stored = addToInventory(p.inventory, item)
    const h = this.hero
    this.presentDrop({ item, stored }, h.centerX + 16, h.feetY - h.height, false)
    this.toasts.push(t('gw.pathWeapon', { level: best.level }), `${itemName(item)} (${RARITIES[item.rarity].label})`, 5, RARITIES[item.rarity].color)
    this.requestSave()
  }

  /** Debug: Emblemas para probar los Talentos. */
  debugGiveEmblems(n = 50): void {
    this.addEmblems(n, this.hero.centerX, this.hero.feetY - 60)
    this.requestSave()
  }

  get xpToNext(): number {
    return xpToNextLevel(this.progress.level)
  }

  get perks(): ReturnType<typeof perkModifiers> {
    return perkModifiers(this.progress.ascension, this.progress.wave)
  }

  /** Multiplicador permanente de oro (Ascensión + mascota). */
  /** Oro pasivo (también offline): perks, mascota y Taberna. Sin Guardia Dominical. */
  get passiveGoldMult(): number {
    return (
      this.perks.goldMult *
      petModifiers(this.progress.pets).goldMult *
      this.bastion.modifiers.goldMult *
      this.kingdomMods.goldMult *
      (1 + this.equipBonuses.goldPercent)
    )
  }

  /** Suerte de rareza total (perks/mascotas + equipo, tope +15% del equipo). */
  get lootLuck(): number {
    return this.perks.luckMult * (1 + this.equipBonuses.luckPercent) * (1 + this.setMods.luckPct)
  }

  hasPassive(p: MythicPassive): boolean {
    return this.equipBonuses.passives.includes(p)
  }

  get bastionMods(): BastionModifiers {
    return this.bastion.modifiers
  }

  /** Guardia Dominical (1x el resto de la semana o si el reloj retrocedió). */
  get sundayMults(): SundayMultipliers {
    return this.sunday.getSundayMultipliers()
  }

  /** Descuento de la Herrería en la Forja. */
  get forgeCostMult(): number {
    return this.bastion.modifiers.forgeCostMult * Math.max(0.5, 1 + this.expMods.forgeCostPct)
  }

  /** Minutos restantes de Bien Descansado (0 si no hay). */
  get restedMinutesLeft(): number {
    return Math.ceil(this.bastion.state.restedSeconds / 60)
  }

  /** Bien Descansado activo en combate (no cuenta mientras se acumula en el Bastión). */
  private get restedInCombat(): boolean {
    return this.bastion.restedActive && !this.scene.inBastion
  }

  /** Multiplicador total de oro (Pomodoro + Ascensión + mascota). */
  get goldMult(): number {
    return this.pomodoro.rewardMult * this.passiveGoldMult * (1 + this.streakBonus) * this.weatherMods.goldMult * this.setGoldMult * this.blessingMult('gold') * (1 + this.expMods.goldPct)
  }

  /** Oro extra del set Roble y Frontera en sus regiones (Bosque y Catacumbas). */
  private get setGoldMult(): number {
    const sm = this.setMods
    return sm.regionGoldPct > 0 && (sm.regionGold as readonly string[]).includes(this.expedition.region.id) ? 1 + sm.regionGoldPct : 1
  }

  /** Bono pasivo de constancia (+5% XP y Oro por día de racha, tope +35%). */
  get streakBonus(): number {
    return streakBonus(this.streak.state.currentStreak)
  }

  get canAscend(): boolean {
    return this.expedition.canAscend
  }

  get soulsOnAscend(): number {
    return Math.floor(this.expedition.ascensionSouls * vowSoulsMult(this.exp.vows))
  }

  /** Índice de Poder del héroe (vida efectiva × daño por segundo). */
  get heroPower(): number {
    const e = this.effectiveStats()
    return Math.round(
      heroPower({
        // La mecánica de la familia vale un 5% (velocidad y daño ya están en las stats efectivas).
        attack: e.attack * MECHANIC_POWER,
        attackSpeed: e.attackSpeed,
        critChance: e.critChance,
        critMultiplier: e.critMultiplier,
        maxHp: this.stats.maxHp,
        defensePercent: this.equipBonuses.defensePercent,
        extraDps: e.attack * (this.armyMods.meleeDps + this.armyMods.rangedDps) + this.partyDps + this.petDps(e.attack),
      }),
    )
  }

  /** Poder recomendado de un nivel de expedición. */
  recommendedPower(region: PlayableRegionId, tier: number): number {
    return Math.round(recommendedPower(region, tier))
  }

  /** Mecánica de combate de la región activa. */
  get mechanic(): MechanicDef {
    return MECHANICS[this.expedition.region.worldMechanic]
  }

  effectiveStats(): EffectiveStats {
    const s = this.stats
    return {
      attack: Math.round(
        s.attack * this.weatherMods.attackMult * this.leaderFamily.damageMult * (this.hero.bannerTime > 0 ? this.hero.bannerMult : 1),
      ),
      attackSpeed:
        s.attackSpeed *
        this.hero.attackSpeedMultiplier() *
        this.perks.attackSpeedMult *
        this.weatherMods.attackSpeedMult *
        this.leaderFamily.speedMult,
      critChance: Math.min(CRIT_HARD_CAP, s.critChance + this.mechanic.critBonus + this.weatherMods.critBonus),
      critMultiplier: HERO_BASE.critMultiplier + this.talentMods.critDmg + this.masteryMods.critDmg + (this.mechanic.critDamageBonus ?? 0),
    }
  }

  pomodoroRemaining(): number {
    return this.pomodoro.remaining(this.now())
  }

  // ---------- Ciclo ----------

  resize(width: number): void {
    this.width = width
    this.layout()
  }

  private layout(): void {
    this.hero.feetY = this.feetY
    this.hero.x = Math.min(this.hero.x, this.combat.anchorX)
    this.combat.resize(this.width, this.feetY)
    this.fx.particles.groundY = this.feetY
    this.worldEvents.resize(this.width, this.feetY)
  }

  update(dt: number): void {
    // Primer tick (ya cargada la partida): avisos pendientes de la Crónica.
    if (!this.storyChecked) {
      this.storyChecked = true
      this.announceStory()
      // Guardados que ya superaron hitos del Camino: entrega el arma que corresponda.
      this.claimPathWeapons()
    }
    if (this.pomodoro.update(this.now())) this.summonPomodoroBoss()
    if (this.dayNight.update(dt)) this.onPhaseChanged()
    this.dailyTimer -= dt
    if (this.dailyTimer <= 0) {
      this.dailyTimer = 1
      this.dailyCheck()
    }
    this.updateCamp(dt)
    this.updateScene(dt)
    this.fx.impactEnabled = this.settings.impactFxEnabled
    // Hitstop: solo el combate (y el apoyo del grupo) se congela 1–3 frames; Pomodoro, actividad,
    // escena, clima y guardado siguen su curso.
    const frozen = this.fx.consumeHitstop()
    if (!frozen) this.combat.update(dt)
    this.updateMasteryRegen(dt)
    this.background.update(dt)
    this.updateWeather(dt)
    this.music.applyPrefs(this.settings)
    this.music.syncPomodoro(this.pomodoro.state)
    this.updateUltimate(dt)
    this.expedition.update(dt)
    this.crisisTimer -= dt
    if (this.crisisTimer <= 0) {
      this.crisisTimer = 1
      this.expedition.ensureCrisis(dayKey(this.now()))
      this.ensureRift()
      this.runAutoForge()
      if (ensureDeskDay(this.exp.desk, dayKey(this.now()))) this.requestSave()
      ensureLogDay(this.exp.dayLog, dayKey(this.now()))
    }
    if (this.pomodoro.state === 'focus') this.exp.dayLog.focusSeconds += dt
    this.updateBanter(dt)
    this.updateAlchemy(dt)
    this.updateDesk(dt)
    this.quests.update(dt, {
      trackerEnabled: this.settings.activityEnabled,
      fighting: !this.combat.resting && !this.hero.dead,
    })
    this.updatePet(dt, this.hero.anim.name === 'walk')
    if (!frozen) {
      this.updateParty(dt, this.hero.anim.name === 'walk')
      this.updateArmy(dt)
    }
    this.updateDrops(dt)
    this.updateAura(dt)
    this.updateVeteranFlame(dt)
    if (this.levelBanner) {
      this.levelBanner.time += dt
      if (this.levelBanner.time >= EXPEDITION.bannerSeconds) this.levelBanner = null
    }
    if (!this.scene.inBastion) this.updateWorldEvents(dt)
    this.updateRoadEvents(dt)
    this.updateRelics(dt)
    this.biome.update(dt, this.width, this.groundTop)
    this.fx.update(dt)
    this.toasts.update(dt)
    this.saveTimer += dt
    if (this.saveTimer >= SAVE.intervalSeconds) this.saveRequested = true
  }

  /** Lo llama quien guarda, tras persistir. */
  markSaved(): void {
    this.saveTimer = 0
    this.saveRequested = false
  }

  // ---------- Interacción ----------

  isInteractiveAt(x: number, y: number): boolean {
    // El Bastión es decorativo: nunca bloquea clics hacia el escritorio.
    if (this.scene.blend > 0) return false
    return (
      this.worldEvents.hitGoblin(x, y) ||
      this.worldEvents.hitMerchant(x, y) ||
      this.worldEvents.hitAltar(x, y) !== null ||
      this.worldEvents.hitAltarBody(x, y) ||
      this.fx.drops.hitTest(x, y) >= 0 ||
      this.combat.enemy?.hitTest(x, y) === true ||
      this.hero.hitTest(x, y) ||
      this.pet?.hitTest(x, y) === true
    )
  }

  /** Clic dentro del canvas (coordenadas lógicas). Devuelve true si algo lo consumió. */
  click(x: number, y: number): boolean {
    if (this.scene.blend > 0) return false
    if (this.worldEvents.hitGoblin(x, y)) {
      this.catchGoblin(false)
      return true
    }
    if (this.worldEvents.hitMerchant(x, y)) {
      this.fx.events.push({ type: 'merchantOpened' })
      return true
    }
    const blessing = this.worldEvents.hitAltar(x, y)
    if (blessing) {
      this.chooseBlessing(blessing)
      return true
    }
    if (this.worldEvents.hitAltarBody(x, y)) {
      const r = this.worldEvents.road
      if (r) this.fx.events.push({ type: 'altarOpened', x: r.centerX, y: r.feetY - r.height })
      return true
    }
    const drop = this.fx.drops.hitTest(x, y)
    if (drop >= 0) {
      this.collectDrop(drop)
      return true
    }
    const enemy = this.combat.enemy
    if (enemy?.hitTest(x, y)) {
      const hit = this.combat.manualHit()
      if (hit) this.fx.bus.emit({ type: 'manual_click_attack' })
      return hit
    }
    if (this.hero.hitTest(x, y)) {
      const hero = this.hero
      // Golpe avisado de un jefe: el clic en el líder es una parada (o la pierde si es muy pronto).
      if (this.combat.tryParry() !== 'none') return true
      // Modo manual: clic sobre el héroe con la barra llena lanza la Definitiva.
      if (!this.settings.autoUltimate && this.ultimate.ready) {
        if (!this.castUltimate()) this.fx.text(t('gw.noTarget'), hero.centerX, hero.feetY - hero.height - 14, 'info')
        return true
      }
      if (hero.tryBoost()) {
        this.fx.text(t('gw.fury'), hero.centerX, hero.feetY - hero.height - 14, 'info', '#38bdf8')
        this.fx.particles.puff(hero.centerX, hero.centerY, ['#38bdf8', '#e0f2fe'], 8, 10)
        this.fx.events.push({ type: 'boost' })
      } else if (!hero.dead) {
        this.fx.text(t('gw.readyIn', { s: Math.ceil(hero.boostCooldown) }), hero.centerX, hero.feetY - hero.height - 14, 'info')
      }
      return true
    }
    if (this.pet?.hitTest(x, y)) {
      this.pet.pet()
      this.fx.particles.puff(this.pet.centerX, this.pet.drawFeetY - this.pet.height, ['#f472b6', '#fbcfe8'], 4, 4)
      return true
    }
    return false
  }

  /** Pulso de actividad laboral (teclado/ratón global). */
  activityPulse(): void {
    this.fx.bus.emit({ type: 'activity_pulse' })
    this.inspiration.pulse()
    if (this.camp.activity() && this.scene.enteredViaAfk) {
      this.leaveBastion()
      this.fx.notify(t('gw.backToAdventure'), 2)
    }
    this.ultimate.charge(ULTIMATE.perPulse)
  }

  // ---------- Clima ----------

  private updateWeather(dt: number): void {
    const w = this.weather
    const set = this.settings
    const biome = this.biome.current.id
    let changed = w.setMode(set.weatherMode, set.weatherEnabled)
    if (biome !== this.weatherBiome) {
      this.weatherBiome = biome
      if (w.onBiome(biome)) changed = true
    }
    if (w.update(dt, this.width, this.groundTop)) changed = true
    if (changed && w.enabled) {
      const info = WEATHER_INFO[w.kind]
      this.fx.notify(`${info.icon} ${info.name}`, 2.5)
      this.fx.bus.emit({ type: 'weather_changed', weather: w.kind, biome })
    }
    this.weatherMods = w.modifiers(this.progress.classId)
    this.ultimate.weatherMult = this.weatherMods.energyChargeMult
    if (w.strikeX !== null) this.onLightning()
  }

  /** Cae un rayo: 40% de probabilidad de golpear al enemigo vivo (0.5x ataque, chispas celestes). */
  private onLightning(): void {
    this.fx.events.push({ type: 'thunder' })
    const enemy = this.combat.enemy
    if (!enemy || enemy.dead || this.scene.inBastion || this.rng() >= WEATHER.lightningHitChance) return
    this.weather.redirectLightning(enemy.centerX)
    this.combat.ultimateStrike(WEATHER.lightningDamageRatio, 'roll')
    if (!enemy.dead) this.combat.reactLightning(enemy)
    this.fx.particles.puff(enemy.centerX, enemy.feetY - enemy.height / 2, LIGHTNING_COLORS, 4, 10)
  }

  /** Debug/ajustes: clima activo legible para el HUD. */
  get weatherLabel(): string {
    return this.weatherMods.label
  }

  // ---------- Habilidades Definitivas ----------

  /** Lanza la Definitiva de la clase (botón [⚡ ULT] o clic en el héroe). Solo con enemigo en rango. */
  castUltimate(): boolean {
    const enemy = this.combat.enemy
    if (!enemy || !this.combat.enemyInRange || this.scene.inBastion) return false
    const kind = this.ultimateKind
    const h = this.hero
    if (!this.ultimate.begin(kind, h.centerX, enemy.centerX)) return false
    this.ultDamage = 0
    this.fx.events.push({ type: 'ultimate', kind })
    this.fx.text(ULTIMATES[kind].name, h.centerX, h.feetY - h.height - 24, 'levelUp', ULT_COLOR[kind])
    if (kind === 'holy' || kind === 'banner') this.fx.particles.goldenAura(h.centerX, h.feetY, h.width + 6, 8)
    if (kind === 'timeRift') {
      h.riftTime = ULTIMATE.timeRift.seconds
      h.cooldownRate = ULTIMATE.timeRift.cooldownRate
    }
    return true
  }

  /** Definitiva elegida del líder (A o B del Grimorio). */
  get ultimateKind(): UltimateKind {
    const id = this.progress.classId
    return ultimateFor(id, this.progress.path.selectedUltimate[id])
  }

  /**
   * Grimorio: elige la Definitiva A/B de una clase. Bloqueado contra el Jefe de la Región y mientras se
   * lanza; si es la del líder, la energía se recorta al 50% (no se puede «guardar» una carga llena).
   */
  selectUltimate(classId: ClassId, branch: PathBranch): 'ok' | 'boss' | 'busy' | 'same' {
    const sel = this.progress.path.selectedUltimate
    if (sel[classId] === branch) return 'same'
    if (this.inRegionBossFight) return 'boss'
    if (classId === this.progress.classId && this.ultimate.casting) return 'busy'
    sel[classId] = branch
    if (classId === this.progress.classId) this.ultimate.energy = Math.min(this.ultimate.energy, ULTIMATE.switchEnergyCap)
    this.requestSave()
    return 'ok'
  }

  /** Debug: "Cargar 100% Energía". */
  debugChargeUltimate(): void {
    this.ultimate.energy = ULTIMATE.max
  }

  private updateUltimate(dt: number): void {
    const u = this.ultimate
    if (u.ready && !u.casting && this.settings.autoUltimate && this.combat.enemyInRange) this.castUltimate()
    const enemy = this.combat.enemy
    if (enemy && !enemy.dead && u.cast) u.retarget(enemy.centerX)
    u.update(dt, this.ultImpacts)
    for (const imp of this.ultImpacts) this.applyUltimateImpact(imp)
    if (this.ultRefund > 0 && !u.casting) {
      u.charge(this.ultRefund / Math.max(0.01, u.chargeMult * u.weatherMult))
      this.ultRefund = 0
    }
  }

  private applyUltimateImpact(imp: UltimateImpact): void {
    const h = this.hero
    const enemy = this.combat.enemy
    const fx = this.fx
    switch (imp.kind) {
      case 'holy': {
        this.ultDamage += this.combat.ultimateStrike(imp.damageRatio * (1 + this.setMods.ultPct), 'force')
        const heal = Math.round(this.stats.maxHp * ULTIMATE.holy.healRatio)
        h.heal(heal)
        fx.text(`+${formatNumber(heal)} HP`, h.centerX, h.feetY - h.height - 10, 'heal')
        h.hasteTime = ULTIMATE.holy.hasteSeconds
        h.hasteMult = ULTIMATE.holy.hasteMult
        fx.shake.shakeCustom(6, 0.2)
        const x = this.ultimate.cast?.targetX ?? h.centerX
        fx.particles.puff(x, this.feetY - 6, HOLY_COLORS, 20, 14)
        break
      }
      case 'arrowRain': {
        this.ultDamage += this.combat.ultimateStrike(imp.damageRatio * (1 + this.setMods.ultPct), 'roll')
        const target = this.combat.enemy ?? enemy
        if (target && !target.dead) target.vulnerableTime = ULTIMATE.arrowRain.vulnerableSeconds
        fx.shake.shakeCustom(2, 0.06)
        const x = this.ultimate.cast?.targetX ?? h.centerX
        fx.particles.puff(x, this.feetY - 4, ARROW_COLORS, 3, 8)
        break
      }
      case 'meteor': {
        const target = enemy
        this.ultDamage += this.combat.ultimateStrike(imp.damageRatio * (1 + this.setMods.ultPct), 'roll')
        if (target && !target.dead) {
          const r = ULTIMATE.meteor
          target.applyBurn(Math.max(1, Math.round(this.stats.attack * r.burnRatio)), r.burnTicks, r.burnSeconds)
        }
        fx.shake.shakeCustom(8, 0.28)
        const x = this.ultimate.cast?.targetX ?? h.centerX
        fx.particles.puff(x, this.feetY - 6, METEOR_COLORS, 25, 18)
        break
      }
      case 'banner': {
        this.ultDamage += this.combat.ultimateStrike(imp.damageRatio * (1 + this.setMods.ultPct), 'roll')
        const b = ULTIMATE.banner
        const shield = Math.round(this.stats.maxHp * b.shieldRatio)
        h.shield = Math.max(0, h.shield - h.bannerShield) + shield
        h.bannerShield = shield
        h.bannerTime = b.seconds
        h.bannerMult = b.mult
        fx.text(`+${formatNumber(shield)} escudo`, h.centerX, h.feetY - h.height - 10, 'heal', '#fde68a')
        fx.shake.shakeCustom(5, 0.18)
        fx.particles.goldenAura(h.centerX, h.feetY, h.width + 14, 14)
        break
      }
      case 'hunterShot': {
        const target = enemy
        this.ultDamage += this.combat.ultimateStrike(imp.damageRatio * (1 + this.setMods.ultPct), 'force', true)
        if (target && target.dead) {
          this.ultRefund = ULTIMATE.hunterShot.energyOnKill
          fx.text(t('gw.energyGain', { n: ULTIMATE.hunterShot.energyOnKill }), h.centerX, h.feetY - h.height - 10, 'info', '#a3e635')
        }
        fx.shake.shakeCustom(6, 0.16)
        const x = this.ultimate.cast?.targetX ?? h.centerX
        fx.particles.puff(x, this.feetY - 14, ARROW_COLORS, 14, 10)
        break
      }
      case 'timeRift': {
        this.ultDamage += this.combat.ultimateStrike(imp.damageRatio * (1 + this.setMods.ultPct), 'roll')
        fx.shake.shakeCustom(3, 0.1)
        const x = this.ultimate.cast?.targetX ?? h.centerX
        fx.particles.puff(x, this.feetY - 16, RIFT_COLORS, 12, 14)
        break
      }
    }
    if (imp.final) {
      this.fx.bus.emit({ type: 'ultimate_cast', classId: this.progress.classId, damage: this.ultDamage })
      this.fx.impact('elite')
    }
  }

  buyUpgrade(id: UpgradeId): BuyResult {
    const result = tryBuyUpgrade(this.progress.upgrades, id, this.progress.gold)
    if (result.ok) {
      this.progress.gold -= result.cost
      this.fx.bus.emit({ type: 'upgrade_purchased', id })
      this.refreshStats(id === 'armor' ? 'healDiff' : 'keepRatio')
      this.requestSave()
    }
    return result
  }

  selectClass(id: ClassId): void {
    if (this.progress.classId === id || !(id in CLASSES)) return
    this.progress.classId = id
    this.fx.bus.emit({ type: 'class_changed', classId: id })
    this.refreshStats('keepRatio')
    this.claimPathWeapons()
    this.combat.projectiles.clear()
    this.requestSave()
  }

  /** Equipa un objeto de la bóveda en un héroe (por defecto, el líder). */
  equip(instanceId: string, classId: ClassId = this.progress.classId): boolean {
    if (!equipItem(this.progress.inventory, instanceId, classId)) return false
    const it = findItem(this.progress.inventory, instanceId)
    if (it && (it.rarity === 'mythic' || it.rarity === 'celestial')) this.banterMythic = true
    this.onEquipmentChanged(classId)
    return true
  }

  unequip(slot: ItemSlot, classId: ClassId = this.progress.classId): boolean {
    if (!unequipSlot(this.progress.inventory, slot, classId)) return false
    this.onEquipmentChanged(classId)
    return true
  }

  /** ¿Puede ese héroe equipar ese objeto de la bóveda? (las armas, solo las de su tipo) */
  canEquip(instanceId: string, classId: ClassId): boolean {
    const it = findItem(this.progress.inventory, instanceId)
    return it !== null && canEquip(it, classId)
  }

  private onEquipmentChanged(classId: ClassId): void {
    this.refreshStats('keepRatio')
    this.fx.bus.emit({ type: 'hero_equipment_changed', classId })
    this.requestSave()
  }

  /** Vende un objeto de la bóveda (los bloqueados 🔒 no se venden). */
  sell(instanceId: string): void {
    const it = findItem(this.progress.inventory, instanceId)
    if (it) reclaimRunes(this.exp.runes, it)
    this.addGold(sellItem(this.progress.inventory, instanceId))
    this.requestSave()
  }

  /** "Vender Comunes y Poco Comunes": ignora equipados y bloqueados. */
  /** Oro que daría la Venta rápida (≤ Poco Común, sin candados ni equipados). */
  get quickSellValue(): number {
    return sellValueByRarity(this.progress.inventory, QUICK_SELL_RARITIES)
  }

  sellCommonAndUncommon(): number {
    const gold = sellByRarity(this.progress.inventory, QUICK_SELL_RARITIES)
    this.addGold(gold)
    this.requestSave()
    return gold
  }

  toggleItemLock(instanceId: string): void {
    if (toggleLock(this.progress.inventory, instanceId)) this.requestSave()
  }

  startPomodoro(seconds: number): void {
    this.pomodoro.start(seconds, this.now())
  }

  cancelPomodoro(): void {
    this.pomodoro.cancel()
  }

  updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch }
    this.requestSave()
  }

  // ---------- Ascensión ----------

  ascend(): number {
    if (!this.expedition.canAscend) return 0
    const wave = this.progress.wave
    // Las runas de lo que no se conserva vuelven al saco (las runas persisten al Ascender).
    this.reclaimRunesOnAscend()
    this.clearRelics()
    const souls = ascend(this.progress, this.soulsOnAscend)
    if (souls <= 0) return 0
    const kept = applyVowsOnAscend(this.exp.vows)
    if (kept.length > 0) this.toasts.push(t('vow.toast.title'), t('vow.toast.body', { n: kept.length }), 5, '#fde68a')
    this.riftEnemy = null
    // Se conservan regiones desbloqueadas, Sellos y capítulos; los niveles vuelven a 1.
    this.expedition.onAscend()
    this.resetEncounter()
    this.hero.revive()
    this.hero.x = Math.round(this.width * HERO_BASE.startRatio)
    this.syncPower()
    this.refreshStats('full')
    this.fx.notify(t('gw.ascension', { souls }), 4)
    this.announceStory()
    this.fx.particles.goldenAura(this.hero.centerX, this.hero.feetY, 40, 20)
    this.fx.events.push({ type: 'levelUp', level: 1 })
    this.fx.bus.emit({ type: 'ascension', souls, wave })
    this.requestSave()
    return souls
  }

  buyPerk(id: PerkId): boolean {
    const ok = buyPerk(this.progress.ascension, id)
    if (ok) {
      this.refreshStats('keepRatio')
      this.requestSave()
    }
    return ok
  }

  // ---------- Offline y campamento ----------

  /** Calcula la recompensa offline al cargar (se reclama desde el modal). */
  computeOffline(lastSavedTimestamp: number | null): OfflineReward | null {
    if (lastSavedTimestamp === null) return null
    // Sin Guardia Dominical: la paga doble premia estar activo.
    this.pendingOffline = computeOfflineReward(
      this.now() - lastSavedTimestamp,
      this.stats,
      this.progress.wave,
      this.passiveGoldMult,
      this.bastion.modifiers.offlineEfficiencyMult,
    )
    return this.pendingOffline
  }

  claimOffline(): void {
    const r = this.pendingOffline
    if (!r) return
    this.pendingOffline = null
    this.addGold(r.gold)
    this.fx.text(`+${formatNumber(r.gold)}🪙`, this.hero.centerX, this.hero.feetY - this.hero.height - 14, 'gold')
    this.fx.particles.coins(this.hero.centerX, this.hero.feetY - this.hero.height, 6)
    this.fx.events.push({ type: 'coin' })
    this.requestSave()
  }

  /** Botón de prueba: acampar ya. */
  forceCamp(): void {
    this.camp.forceIdle()
  }

  private updateCamp(dt: number): void {
    const camp = this.camp
    camp.thresholdSeconds = this.settings.afkMinutes * 60
    // Sin seguimiento de actividad no podemos saber si el usuario está ausente.
    const tracking = this.settings.activityEnabled
    if (!tracking && camp.active) {
      camp.activity()
      if (this.scene.enteredViaAfk) this.leaveBastion()
    }
    const canStart =
      tracking && !this.scene.inBastion && !this.combat.enemy && !this.hero.dead && this.pomodoro.state !== 'boss_fight'
    // AFK: en lugar de una fogata suelta, el héroe vuelve a su Bastión.
    if (camp.update(dt, canStart)) {
      this.enterBastion(true)
      this.fx.bus.emit({ type: 'camp_started' })
    }
  }

  // ---------- Bastión ----------

  private updateScene(dt: number): void {
    if (this.scene.update(dt)) this.leaveBastion()
    if (this.scene.inBastion) {
      const hero = this.hero
      hero.heal(hero.maxHp * CAMP.hpRegenPerSecond * dt)
      // Descansando se carga, pero nunca se lanza sola en el Bastión.
      const u = this.ultimate
      u.energy = Math.min(ENERGY.max - 1, Math.max(u.energy, u.energy + CAMP.energyPerSecond * dt))
      this.bastion.accrueRested(dt)
      this.bastionParticles(dt)
    } else if (!this.combat.resting && !this.hero.dead) {
      this.bastion.consumeRested(dt)
    }
    const active = !this.scene.inBastion && !this.combat.resting && !this.hero.dead
    this.streak.update(dt, active, this.bastion.modifiers.maxShields)
  }

  /** Chispas de la fogata y humo/chispas de la forja (posiciones compartidas con el renderer). */
  private bastionParticles(dt: number): void {
    this.sparkTimer -= dt
    if (this.sparkTimer > 0) return
    this.sparkTimer = CAMP.sparkInterval
    const fireX = this.width * BASTION_LAYOUT.courtyard
    this.fx.particles.puff(fireX, this.feetY - BASTION_ANCHORS.fireTop, ['#fdba74', '#fde047', '#fb923c'], 1, 2)
    const smithy = this.bastion.level('smithy')
    if (smithy >= 2) {
      const cx = this.width * BASTION_LAYOUT.smithy + BASTION_ANCHORS.chimneyDx
      const colors = this.rng() < 0.35 ? ['#fbbf24', '#f97316'] : ['#9ca3af', '#6b7280', '#d1d5db']
      this.fx.particles.puff(cx, this.feetY - BASTION_ANCHORS.chimneyTop, colors, 1, 2)
    }
  }

  /** Entra al Bastión (AFK o visita). `autoReturn` > 0: vuelve sola tras esos segundos. */
  enterBastion(viaAfk: boolean, autoReturn = 0): boolean {
    if (this.pomodoro.state === 'boss_fight') return false
    if (!this.scene.enter(viaAfk, autoReturn)) return false
    this.combat.resting = true
    this.resetEncounter()
    if (this.hero.dead) this.hero.revive()
    this.fx.notify(viaAfk ? t('gw.bastionAfk') : t('gw.bastionWelcome'), 3)
    return true
  }

  /** Vuelve a la expedición aplicando el Bien Descansado acumulado. */
  leaveBastion(): void {
    const seconds = this.scene.leave()
    this.endBreak()
    this.camp.activity()
    this.combat.resting = false
    if (seconds >= BASTION.restedMinSeconds && this.bastion.restedActive) {
      this.toasts.push(
        t('gw.rested.title', { min: this.restedMinutesLeft }),
        t('gw.rested.body'),
      )
    }
  }

  /** UI / debug: alterna la visita al Bastión. */
  toggleBastionVisit(): void {
    if (this.scene.inBastion) this.leaveBastion()
    else this.enterBastion(false)
  }

  private bastionMilestones(): { seals: number; longestStreak: number; contractsCompleted: number } {
    return {
      seals: this.expedition.seals,
      longestStreak: this.streak.state.longestStreak,
      contractsCompleted: this.quests.state.lifetimeCompleted,
    }
  }

  checkBuilding(id: BuildingId): UpgradeCheck {
    return this.bastion.check(id, this.progress.gold, this.bastionMilestones())
  }

  /** Reconstruye / mejora un edificio (oro + Piedra de Reino). */
  upgradeBuilding(id: BuildingId): boolean {
    const gold = this.bastion.upgrade(id, this.progress.gold, this.bastionMilestones())
    if (gold === null) return false
    this.progress.gold -= gold
    this.fx.bus.emit({ type: 'gold_changed', gold: this.progress.gold })
    this.fx.events.push({ type: 'bastionBuilt' })
    this.toasts.push(`🏰 ${BUILDINGS[id].name} · ${t('common.levelOf', { lv: this.bastion.level(id), max: 3 })}`, BUILDINGS[id].bonusText(this.bastion.level(id)))
    this.requestSave()
    return true
  }

  /** Compra un Escudo de Racha en la Taberna. */
  buyStreakShield(): boolean {
    if (this.progress.gold < STREAK.shieldCost) return false
    if (!this.streak.addShield(this.bastion.modifiers.maxShields)) return false
    this.progress.gold -= STREAK.shieldCost
    this.fx.bus.emit({ type: 'gold_changed', gold: this.progress.gold })
    this.fx.events.push({ type: 'coin' })
    this.requestSave()
    return true
  }

  private applyBastionModifiers(): void {
    this.refreshStats('keepRatio')
  }

  /** 1 vez por segundo: reloj dominical, cambio de día, racha y saludo del domingo. */
  // ---------- Guardarropa (solo apariencia) ----------

  /** Registra aspectos de objetos poseídos y desbloquea capas/tintes por hitos. Aviso discreto. */
  /** Trofeos del Bastión: bit por cada Jefe de Región vencido al menos una vez. Se recalcula a 1 Hz. */
  bossTrophies = 0

  private reconcileWardrobe(): void {
    const regions = this.expedition.state.regions
    this.bossTrophies = bossTrophiesMask((r) => regions[r].highestTierCleared >= 1 || regions[r].sealObtained)
    const p = this.progress
    const items: Item[] = [...p.inventory.items]
    for (const it of allEquipped(p.inventory)) if (it) items.push(it)
    const exp = this.expedition.state.regions
    const ctx: WardrobeContext = {
      heroLevel: p.level,
      items,
      sealed: (r) => exp[r].sealObtained,
      tierCleared: (r) => exp[r].highestTierCleared,
      cityLevel: (r) => p.kingdom.cities[r],
      bossKills: (id) => this.bestiary.kills(id),
      totalBosses: this.productivity.total.bosses,
      pomodoros: this.productivity.total.pomodoros,
      hasAchievement: (id) => this.achievements.isUnlocked(id),
      ascensions: p.ascension.ascensions,
      longestStreak: this.streak.state.longestStreak,
    }
    const got = reconcileUnlocks(p.wardrobe, ctx)
    const silent = this.wardrobeSilent
    this.wardrobeSilent = false
    if (got.length === 0) return
    this.requestSave()
    if (silent) return
    // Discreto: como mucho 2 avisos cortos por tanda.
    for (const u of got.slice(0, 2)) {
      if (u.kind === 'item') this.toasts.push(t('wardrobe.toastItem'), u.name, 2.5, '#c4b5fd')
      else if (u.kind === 'cape') this.toasts.push(t('wardrobe.toastCape'), t(`wardrobe.cape.${u.id}`), 3.5, CAPES[u.id].trim)
      else this.toasts.push(t('wardrobe.toastDye'), t(`wardrobe.dye.${u.id}`), 3.5, DYES[u.id].primary)
    }
  }

  private appearanceChanged(classId: ClassId, r: WardrobeResult): WardrobeResult {
    if (r === 'ok') {
      this.fx.bus.emit({ type: 'hero_appearance_changed', classId })
      this.requestSave()
    }
    return r
  }

  /** Transfiguración de arma/armadura (`null` = se ve el equipo real). */
  setWardrobeTransmog(classId: ClassId, slot: 'weapon' | 'armor', defId: number | null): WardrobeResult {
    return this.appearanceChanged(classId, setTransmog(this.progress.wardrobe, classId, slot, defId))
  }

  setWardrobeCape(classId: ClassId, id: CapeId | null): WardrobeResult {
    return this.appearanceChanged(classId, setCape(this.progress.wardrobe, classId, id))
  }

  setWardrobeDye(classId: ClassId, id: DyeId | null): WardrobeResult {
    return this.appearanceChanged(classId, setDye(this.progress.wardrobe, classId, id))
  }

  setWardrobeFlag(classId: ClassId, flag: 'hideHelm' | 'hideEnchantGlow', on: boolean): void {
    this.progress.wardrobe.loadoutByClass[classId][flag] = on
    this.appearanceChanged(classId, 'ok')
  }

  /** «Original»: quita todo el aspecto cosmético del héroe. */
  resetWardrobe(classId: ClassId): void {
    this.progress.wardrobe.loadoutByClass[classId] = emptyLoadout()
    this.appearanceChanged(classId, 'ok')
  }

  private dailyCheck(): void {
    this.sunday.tick()
    this.produceKingdom()
    const today = dayKey(this.now())
    this.onStreakGap(this.streak.ensureToday(today, this.settings.workdayMode, this.bastion.modifiers.maxShields))
    this.bastion.syncCourtyard(this.streak.state.longestStreak)
    this.reconcileWardrobe()
    if (this.sundayMults.isActive && this.lastSundayGreetingDate !== today) {
      this.lastSundayGreetingDate = today
      this.toasts.push(
        t('gw.sunday.title'),
        t('gw.sunday.body'),
      )
      this.saveRequested = true
    }
  }

  private onStreakGap(out: GapOutcome): void {
    switch (out.kind) {
      case 'weekendRefuge':
        // Lunes tras el Refugio: racha intacta, visita breve al Bastión y buff completo.
        this.bastion.fillRested()
        this.enterBastion(false, BASTION.weekendVisitSeconds)
        this.toasts.push(t('gw.weekend.title'), t('gw.weekend.body'))
        break
      case 'shieldUsed':
        this.toasts.push(t('gw.shield.title'), t('gw.shield.body', { days: out.streak }))
        break
      case 'broken':
        this.toasts.push(t('gw.streakReset.title'), t('gw.streakReset.body', { days: out.previous }))
        break
      case 'none':
        return
    }
    this.saveRequested = true
  }

  /** Debug: +50 Piedra de Reino y +2000 oro. */
  debugGiveBastion(): void {
    this.bastion.debugGrant(50)
    this.addGold(2000)
    this.requestSave()
  }

  /** Debug: Guardia Dominical simulada. */
  setDebugSunday(on: boolean): void {
    this.sunday.debugForceSunday = on
    if (on) this.dailyTimer = 0
  }

  /** Debug: completa el objetivo de racha de hoy. */
  debugCompleteStreakDay(): void {
    if (this.streak.debugComplete(this.bastion.modifiers.maxShields)) this.requestSave()
  }

  /** Debug: "Simular +1 Día de Racha" (colores de la llama, bonos, escudos y cofres). */
  debugAdvanceStreakDay(): void {
    this.streak.debugAdvanceDay(this.bastion.modifiers.maxShields)
    this.requestSave()
  }

  /**
   * Reclama el Cofre de Racha pendiente más bajo.
   * Día 3: Raro + oro · 7: Épico + Escudo · 14: Épico/Legendario (25%) + título "Guardia Constante" ·
   * 30: Legendario (2% Mítico) + aura "Llama del Veterano" · 60: Legendario (5% Mítico) + oro.
   */
  claimStreakChest(): StreakMilestone | null {
    const day = this.streak.pendingMilestones[0]
    if (day === undefined || !this.streak.claimMilestone(day)) return null
    const ctx = this.dropContext()
    const roll = this.rng()
    let min: Rarity = 'rare'
    let gold = 0
    let extra = ''
    switch (day) {
      case 3:
        gold = STREAK.chestGoldBase + this.progress.wave * STREAK.chestGoldPerWave
        break
      case 7:
        min = 'epic'
        if (this.streak.addShield(this.bastion.modifiers.maxShields)) extra = t('gw.chest.shield')
        break
      case 14:
        min = roll < 0.25 ? 'legendary' : 'epic'
        this.streak.state.titleUnlocked = true
        extra = t('gw.chest.title')
        break
      case 30:
        min = roll < 0.02 ? 'mythic' : 'legendary'
        this.streak.state.veteranFlame = true
        extra = t('gw.chest.aura')
        break
      case 60:
        min = roll < 0.05 ? 'mythic' : 'legendary'
        gold = (STREAK.chestGoldBase + this.progress.wave * STREAK.chestGoldPerWave) * 4
        break
    }
    const g = this.items.grantGuaranteed(ctx, min)
    const h = this.hero
    this.fx.particles.goldenAura(h.centerX, h.feetY, h.width + 12, 16)
    this.fx.events.push({ type: 'guildChest' })
    this.presentDrop(g, h.centerX, h.feetY - h.height, false)
    if (gold > 0) this.addGold(gold)
    this.toasts.push(t('gw.streakChestDay', { day }), `${itemName(g.item)}${gold > 0 ? t('gw.plusGold', { gold: formatNumber(gold) }) : ''}${extra}`)
    this.requestSave()
    return day
  }

  // ---------- Eventos sorpresa ----------

  triggerWorldEvent(kind: WorldEventKind): void {
    this.worldEvents.trigger(kind, this.width, this.feetY, this.progress.wave, this.lootLuck, this.now())
    this.fx.notify(kind === 'goblin' ? t('gw.goblin') : t('gw.merchant'), 3)
    this.fx.events.push({ type: 'eventSpawned' })
  }

  // ---------- Encuentros de Camino ----------

  /** Lanza un Encuentro de Camino (temporizador o botón de prueba). */
  triggerRoadEvent(kind: RoadKind): void {
    // La caravana nunca acompaña a una oleada de Jefe (también desde el botón de prueba).
    if (kind === 'caravan' && this.expedition.isBossStage) kind = 'bard'
    const ev = this.worldEvents
    ev.goblin = null
    ev.merchant = null
    ev.triggerRoad(kind, this.width, this.feetY)
    this.fx.notify(t(`road.${kind}.spawn`), 4)
    this.fx.events.push({ type: 'roadEvent', kind })
  }

  private updateRoadEvents(dt: number): void {
    const ev = this.worldEvents
    const start = ev.updateRoad(
      dt,
      !this.scene.inBastion && !this.combat.resting,
      this.backgrounded,
      this.expedition.isBossStage,
    )
    if (start) this.triggerRoadEvent(start)
    // Bardo: +25% de carga de energía y +2% de vida máxima por segundo mientras toca.
    const bard = ev.bardPlaying && !this.scene.inBastion
    this.ultimate.chargeMult = this.baseChargeMult * (bard ? 1 + ROAD_EVENTS.bardEnergyPct : 1)
    if (!bard || this.hero.dead || this.hero.hp >= this.hero.maxHp) {
      this.bardHealAcc = 0
      return
    }
    this.bardHealAcc += dt
    if (this.bardHealAcc < 1) return
    this.bardHealAcc -= 1
    const h = this.hero
    const amount = Math.max(1, Math.round(h.maxHp * ROAD_EVENTS.bardRegenPct))
    h.heal(amount)
    this.fx.text(`+${amount}`, h.centerX - 10, h.feetY - h.height - 2, 'heal', '#86efac')
  }

  /** Multiplicador de la bendición del Altar (1 si no hay o es de la otra clase). */
  blessingMult(kind: BlessingKind): number {
    return this.worldEvents.blessing === kind ? 1 + ROAD_EVENTS.blessingPct : 1
  }

  /** Elige la bendición del Altar (orbes del canvas o mini-popover). Ignora si no hay Altar pendiente. */
  chooseBlessing(choice: BlessingKind): void {
    const ev = this.worldEvents
    const r = ev.road
    if (!r || r.kind !== 'altar' || r.resolved) return
    ev.bless(choice)
    if (r) {
      this.fx.particles.puff(r.centerX, r.feetY - r.height, choice === 'gold' ? ['#fde047', '#facc15', '#fff7cc'] : ['#93c5fd', '#c4b5fd', '#ffffff'], 12, 14)
      this.fx.text(t(`road.blessing.${choice}`), r.centerX, r.feetY - r.height - 24, 'info', choice === 'gold' ? '#fde047' : '#93c5fd')
    }
    this.toasts.push(t('road.altar.title'), t(`road.blessing.${choice}.toast`))
    this.fx.events.push({ type: 'roadEvent', kind: 'altar' })
    this.requestSave()
  }

  /** La oleada escoltada terminó sin que cayera el líder: la caravana paga en materias primas. */
  private caravanSafe(): void {
    const ev = this.worldEvents
    const r = ev.road
    if (!r || !ev.caravanActive) return
    const exp = this.expedition
    const regionIdx = Math.max(0, PLAYABLE_REGIONS.indexOf(exp.state.activeRegion))
    const n = Math.round((ROAD_EVENTS.caravanBase + regionIdx * ROAD_EVENTS.caravanPerRegion) * (1 + (Math.max(1, exp.tier) - 1) * ROAD_EVENTS.caravanPerTier))
    ev.resolveRoad()
    this.gainResources({ wood: n, stone: Math.max(1, Math.round(n * 0.6)), wheat: n }, r.centerX, r.feetY - r.height - 10)
    this.toasts.push(t('road.caravan.title'), t('road.caravan.safe'))
    this.fx.events.push({ type: 'coin' })
    this.requestSave()
  }

  private caravanLost(): void {
    const ev = this.worldEvents
    if (!ev.caravanActive) return
    ev.resolveRoad()
    this.fx.notify(t('road.caravan.lost'), 3)
  }

  private updateWorldEvents(dt: number): void {
    const start = this.worldEvents.update(dt, this.width)
    if (start) this.triggerWorldEvent(start)
  }

  catchGoblin(byPet: boolean): void {
    const g = this.worldEvents.goblin
    if (!g || g.caught) return
    g.caught = true
    const wave = this.progress.wave
    const gold = Math.round(
      ENEMY_DEFS.orc_warrior.gold *
        waveScale(wave, WAVE_SCALING.reward) *
        WORLD_EVENTS.goblinGoldMult *
        this.goldMult *
        this.sundayMults.goldMultiplier,
    )
    const x = g.centerX
    const top = g.feetY - g.height
    this.addGold(gold)
    this.fx.particles.deathBurst(x, top + g.height / 2, '#facc15')
    this.fx.particles.coins(x, top, 8)
    this.fx.shake.shake('medium')
    this.fx.text(t('gw.treasure', { gold: formatNumber(gold) }), x, top - 12, 'gold')
    this.fx.events.push({ type: 'coin' })
    this.rollLoot('treasure', x, top)
    this.fx.bus.emit({ type: 'goblin_caught', byPet })
    this.requestSave()
  }

  buyMerchantOffer(): 'ok' | 'gold' | 'full' | 'gone' | 'purist' {
    const m = this.worldEvents.merchant
    if (!m || m.sold) return 'gone'
    if (this.vow('purist')) return 'purist'
    if (this.progress.gold < m.price) return 'gold'
    if (this.progress.inventory.items.length >= LIMITS.inventory) return 'full'
    stampNewItem(this.progress.inventory, m.offer, this.rng)
    addToInventory(this.progress.inventory, m.offer)
    this.progress.gold -= m.price
    m.sold = true
    m.timeLeft = Math.min(m.timeLeft, 1.5)
    this.fx.text(t('gw.exclaim', { text: itemName(m.offer) }), m.centerX, m.feetY - m.height - 20, 'loot', RARITIES[m.offer.rarity].color)
    this.fx.events.push({ type: 'loot', rarity: m.offer.rarity })
    this.fx.bus.emit({ type: 'merchant_purchase' })
    this.requestSave()
    return 'ok'
  }

  // ---------- Mascotas ----------

  unlockPet(id: PetId): boolean {
    const def = PET_DEFS[id]
    const pets = this.progress.pets
    if (pets.unlocked.includes(id)) return false
    if (def.currency === 'gold') {
      if (this.progress.gold < def.cost) return false
      this.progress.gold -= def.cost
    } else {
      if (this.progress.ascension.souls < def.cost) return false
      this.progress.ascension.souls -= def.cost
    }
    pets.unlocked.push(id)
    this.fx.bus.emit({ type: 'pet_unlocked', pet: id })
    this.setActivePet(id)
    return true
  }

  /** Activa una mascota desbloqueada (o ninguna con null). */
  setActivePet(id: PetId | null): void {
    const pets = this.progress.pets
    if (id !== null && !pets.unlocked.includes(id)) return
    pets.active = id
    this.syncPet()
    this.refreshStats('keepRatio')
    if (this.pet) this.fx.particles.puff(this.pet.centerX, this.feetY - 10, ['#fde047', '#ffffff'], 6, 8)
    this.requestSave()
  }

  private syncPet(): void {
    const active = this.progress.pets.active
    if (!active) {
      this.pet = null
      return
    }
    const stage = petStage(this.progress.pets, active)
    if (this.pet?.def.id === active && this.pet.stage === stage) return
    const prevX = this.pet?.x
    this.pet = new Pet(PET_DEFS[active], stage)
    if (prevX !== undefined) {
      this.pet.x = prevX
      this.pet.feetY = this.feetY
      return
    }
    this.pet.x = this.hero.x - PARTY.spacing * this.companions.length - this.pet.width - PET_TUNING.followOffset
    this.pet.feetY = this.feetY
  }

  /** Aporte conservador de la mascota al Poder (la mitad de su daño teórico por segundo). */
  private petDps(attack: number): number {
    const pet = this.pet
    if (!pet || pet.stats.interval <= 0) return 0
    const ratio = pet.def.id === 'wolf' ? PET_TUNING.biteRatio * (1 + pet.stats.bleedRatio) : pet.def.id === 'dragon' ? PET_TUNING.fireballRatio * (1 + pet.stats.burnRatio * pet.stats.burnTicks) : 0
    return (attack * ratio * pet.stats.damageMult * 0.5) / pet.stats.interval
  }

  // ---------- Evolución de mascotas ----------

  /** Trigo que alimentar a una mascota nunca puede tocar (4 h de mantenimiento del Ejército). */
  get petWheatReserve(): number {
    return armyUpkeep(this.progress.kingdom.army) * PET_ARMY_RESERVE_HOURS
  }

  petFeedCheck(id: PetId): FeedCheck {
    return feedCheck(this.progress.pets, id, this.progress.kingdom.wheat, this.petWheatReserve)
  }

  /** Alimenta a la mascota con Trigo y la hace evolucionar una etapa. */
  feedPet(id: PetId): boolean {
    const c = this.petFeedCheck(id)
    if (!c.ok) return false
    const pets = this.progress.pets
    this.progress.kingdom.wheat -= c.cost
    const next = petStage(pets, id) + 1
    pets.stages[id] = next === 1 ? 1 : 2
    this.syncPet()
    this.refreshStats('keepRatio')
    const pet = this.pet
    if (pet && pet.def.id === id) {
      pet.pet()
      this.fx.particles.puff(pet.centerX, pet.drawFeetY - pet.height / 2, ['#fde68a', '#facc15', '#ffffff'], 12, 14)
    }
    this.toasts.push(t('pets.evolvedToast'), t(`pets.stage.${id}.${next === 1 ? 1 : 2}`), 3.5, '#fde68a')
    this.fx.events.push({ type: 'levelUp', level: this.progress.level })
    this.fx.events.push({ type: 'progressChanged' })
    this.requestSave()
    return true
  }

  /** Daño por segundo de apoyo del grupo (con el ataque propio de cada compañero). */
  private get partyDps(): number {
    let r = 0
    for (const c of this.companions) {
      const f = this.families[c.classId]
      const fam = c.classId === 'warrior' ? 1 : familyPowerMult(f)
      r += this.companionStats[c.classId].attack * partyDpsRatio(c.classId, this.progress.mastery[c.classId].level) * fam
    }
    return r
  }

  /** Familia de arma de cada héroe según lo que lleva equipado. */
  private syncFamilies(): void {
    const eq = this.progress.inventory.equippedByClass
    for (const id of CLASS_IDS) this.families[id] = weaponFamily(eq[id].weapon, id)
    this.leaderFamily = this.families[this.progress.classId]
  }

  /** Rehace la fila si cambió el líder (los compañeros aparecen ya en su puesto). */
  private syncParty(): void {
    const leader = this.progress.classId
    const ids = CLASS_IDS.filter((id) => id !== leader)
    if (this.companions.length === ids.length && this.companions.every((c, i) => c.classId === ids[i])) return
    this.companions = ids.map((id, i) => {
      const c = new Companion(id, i + 1)
      c.centerX = this.hero.centerX - PARTY.spacing * (i + 1)
      c.feetY = this.feetY
      return c
    })
  }

  private updateParty(dt: number, heroMoving: boolean): void {
    const h = this.hero
    const enemy = this.combat.enemy
    const canAct = !h.dead && !this.scene.inBastion && !!enemy && !enemy.dead && this.combat.enemyGap <= PARTY.range
    const moving = heroMoving && !h.dead && !this.combat.resting
    const ms = this.progress.mastery
    for (const c of this.companions) {
      // El Paladín solo bendice si el líder está herido.
      const act = c.classId === 'warrior' ? canAct && h.hp < h.maxHp : canAct
      // Grieta Temporal: el grupo ataca al doble de ritmo.
      const rate = h.riftTime > 0 ? ULTIMATE.timeRift.companionRate : 1
      if (!c.update(dt * rate, h.centerX, this.feetY, moving, act)) continue
      const mult = companionMult(ms[c.classId].level)
      const top = c.feetY - 30
      const gear = this.companionStats[c.classId]
      if (c.classId === 'warrior') {
        // La Bendición crece con el arma y la armadura del propio Paladín.
        const amount = Math.max(1, Math.round(h.maxHp * PARTY.warrior.healRatio * mult * gear.healFactor))
        h.heal(amount)
        this.fx.text(`+${amount}`, h.centerX, h.feetY - h.height - 4, 'heal')
        this.fx.particles.puff(h.centerX, h.centerY, ['#fde68a', '#fef9c3', '#ffffff'], 4, 8)
      } else {
        const ratio = c.classId === 'archer' ? PARTY.archer.damageRatio : PARTY.mage.damageRatio
        // Daño con SU ataque (su arma), SU encantamiento y la mecánica de SU familia de arma.
        const fam = this.families[c.classId]
        this.combat.fireSupport(
          c.classId === 'archer' ? 'arrow' : 'fireball',
          c.centerX + 10,
          top,
          gear.attack * ratio * mult * fam.damageMult,
          'support',
          null,
          gear.enchant,
          fam,
          c.seq,
        )
      }
    }
  }

  private updatePet(dt: number, heroMoving: boolean): void {
    const pet = this.pet
    if (!pet) return
    pet.update(dt, this.hero.x - PARTY.spacing * this.companions.length, this.feetY, heroMoving && !this.hero.dead && !this.combat.resting)
    // El gato atrapa al goblin del tesoro si pasa cerca.
    const g = this.worldEvents.goblin
    if (pet.def.id === 'cat' && g && !g.caught && Math.abs(g.centerX - pet.centerX) < pet.stats.catchRadius) {
      pet.use()
      this.fx.text(t('gw.meow'), pet.centerX, pet.drawFeetY - pet.height - 6, 'info', '#e5e7eb')
      this.catchGoblin(true)
      return
    }
    if (!pet.ready || this.hero.dead || this.scene.inBastion) return
    const atk = this.stats.attack
    switch (pet.def.id) {
      case 'wolf':
        if (this.combat.enemyGap > PET_TUNING.biteRange) return
        pet.use()
        this.combat.petDamage(atk * PET_TUNING.biteRatio * pet.stats.damageMult, pet.stats.bleedRatio, pet.stats.bleedSeconds)
        break
      case 'fairy': {
        const h = this.hero
        if (h.hp >= h.maxHp) return
        pet.use()
        const amount = Math.max(1, Math.round(h.maxHp * pet.stats.healRatio))
        h.heal(amount)
        // Hada Astral: cada pulso de curación da energía a la Definitiva.
        if (pet.stats.healEnergy > 0 && !this.ultimate.casting) {
          this.ultimate.energy = Math.min(ULTIMATE.max, this.ultimate.energy + ULTIMATE.max * pet.stats.healEnergy)
        }
        this.fx.text(`+${amount}`, h.centerX, h.feetY - h.height - 4, 'heal')
        this.fx.particles.puff(h.centerX, h.centerY, ['#86efac', '#f0abfc', '#ffffff'], 5, 8)
        break
      }
      case 'dragon':
        if (this.combat.enemyGap > PET_TUNING.fireballRange) return
        if (
          this.combat.fireSupport(
            'fireball',
            pet.x + pet.width,
            pet.drawFeetY - pet.height / 2,
            atk * PET_TUNING.fireballRatio * pet.stats.damageMult,
            'pet',
            null,
            pet.stats.burnTicks > 0 ? 'fire' : null,
          )
        ) {
          pet.use()
        }
        break
      case 'cat':
        break
    }
  }

  // ---------- Mapa del Reino ----------

  /** Viaje instantáneo a una región (y nivel opcional). Reinicia el encuentro actual. */
  travelToRegion(id: PlayableRegionId, tier?: number): boolean {
    if (!this.expedition.travel(id, tier)) return false
    this.clearRelics()
    this.biome.setBiome(this.expedition.region.biomeId)
    this.resetEncounter()
    this.combat.resting = false
    this.camp.activity()
    if (this.hero.dead) this.hero.revive()
    this.syncPower()
    this.refreshStats('keepRatio')
    this.requestSave()
    return true
  }

  setExpeditionTier(id: PlayableRegionId, tier: number): void {
    this.expedition.setTier(id, tier)
    this.requestSave()
  }

  setAutoAdvance(on: boolean): void {
    this.expedition.setAutoAdvance(on)
    this.requestSave()
  }

  /** Debug: abre las 4 regiones. */
  debugUnlockRegions(): void {
    this.expedition.unlockAll()
    this.requestSave()
  }

  /** Debug: salta al tramo 5/5 (el Jefe aparece en el siguiente encuentro). */
  debugJumpToBoss(): void {
    this.expedition.jumpToBoss()
    this.syncPower()
    this.combat.clearWave()
  }

  /** Debug: rota la Crisis del Día. */
  debugRotateCrisis(): void {
    this.expedition.rotateCrisis()
    this.requestSave()
  }

  // ---------- Tablón de Contratos ----------

  /** Recompensa de una misión con la oleada y el nivel actuales (vista previa y reclamo). */
  questReward(id: QuestId): QuestReward {
    const p = this.progress
    const enemyGold =
      ((ENEMY_DEFS.goblin_raider.gold + ENEMY_DEFS.orc_warrior.gold) / 2) * waveScale(p.wave, WAVE_SCALING.reward)
    const base = questReward(QUEST_DEFS[id], { enemyGold, xpToNext: xpToNextLevel(p.level) })
    // Guardia Dominical: los contratos también pagan doble (la UI muestra la etiqueta 2x).
    const s = this.sundayMults
    return { ...base, gold: Math.round(base.gold * s.goldMultiplier), xp: Math.round(base.xp * s.xpMultiplier) }
  }

  claimQuest(id: QuestId): boolean {
    const reward = this.questReward(id)
    const def = this.quests.claim(id)
    if (!def) return false
    const h = this.hero
    this.addGold(reward.gold)
    this.fx.text(`+${formatNumber(reward.gold)}🪙`, h.centerX, h.feetY - h.height - 24, 'gold')
    this.fx.particles.coins(h.centerX, h.feetY - h.height, 6)
    this.fx.events.push({ type: 'coin' })
    this.gainXp(reward.xp)
    this.toasts.push(t('gw2.questDone'), `${def.title}: ${t('quests.reward', { gold: formatNumber(reward.gold), xp: formatNumber(reward.xp), sunday: '' })}`)
    this.requestSave()
    return true
  }

  rerollQuest(id: QuestId): boolean {
    const ok = this.quests.rerollQuest(id)
    if (ok) this.requestSave()
    return ok
  }

  /** Cofre del Gremio (3/3): drop garantizado (mín. Raro) + 10% de XP extra. */
  openGuildChest(): ChestRarity | null {
    const rarity = this.quests.openChest()
    if (!rarity) return null
    const h = this.hero
    const now = this.now()
    const slot = rollLootSlot(this.rng, this.expedition.state.activeRegion)
    const item = generateItem(this.rng, slot, this.progress.wave, rarity, now, undefined, CLASS_WEAPON_KIND[this.progress.classId])
    stampNewItem(this.progress.inventory, item, this.rng)
    const stored = addToInventory(this.progress.inventory, item)
    this.fx.particles.goldenAura(h.centerX, h.feetY, h.width + 12, 16)
    this.fx.events.push({ type: 'guildChest' })
    this.presentDrop({ item, stored }, h.centerX, h.feetY - h.height, false)
    this.gainXp(Math.max(1, Math.round(xpToNextLevel(this.progress.level) * DAILY_QUESTS.chestXpRatio)))
    this.toasts.push(t('gw.guildChest'), `${itemName(item)} (${RARITIES[item.rarity].label})`)
    this.requestSave()
    return rarity
  }

  /** Debug: rota los contratos como si empezara un día nuevo. */
  debugRotateQuests(): void {
    this.quests.rotate()
    this.requestSave()
  }

  /** Debug: completa el primer contrato pendiente. */
  debugCompleteQuest(): void {
    if (this.quests.completeOne()) this.requestSave()
  }

  // ---------- Forja ----------

  /** Forja: 3 objetos del mismo slot y rareza (sin 🔒) → 1 de la siguiente. Nunca crea Míticos. */
  fuseItems(slot: ItemSlot, rarity: FusableRarity, quiet = false): 'ok' | 'gold' | 'items' {
    const cost = fuseCost(rarity, this.progress.wave, this.forgeCostMult)
    if (this.progress.gold < cost) return 'gold'
    const ids = fuseSelection(this.progress.inventory, slot, rarity)
    if (ids.length < 3) return 'items'
    for (const id of ids) {
      const it = findItem(this.progress.inventory, id)
      if (it) reclaimRunes(this.exp.runes, it)
    }
    const weapon = this.items.exchangeItems(ids, nextRarity(rarity), this.progress.wave)
    if (!weapon) return 'items'
    this.progress.gold -= cost
    const h = this.hero
    if (!quiet) {
      this.fx.text(t('gw.exclaim', { text: itemName(weapon) }), h.centerX, h.feetY - h.height - 30, 'loot', RARITIES[weapon.rarity].color)
      this.fx.particles.goldenAura(h.centerX, h.feetY, h.width, 10)
      this.fx.events.push({ type: 'loot', rarity: weapon.rarity })
    }
    this.fx.bus.emit({ type: 'forge_used', kind: 'fuse' })
    this.fx.bus.emit({ type: 'weapon_looted', rarity: weapon.rarity })
    this.requestSave()
    return 'ok'
  }

  /** Encanta el arma del héroe indicado (por defecto, el líder). */
  enchantWeapon(enchant: Enchant, classId: ClassId = this.progress.classId): 'ok' | 'gold' | 'none' {
    const cost = enchantCost(this.progress.wave, this.forgeCostMult)
    if (this.progress.gold < cost) return 'gold'
    if (!enchantEquipped(this.progress.inventory, enchant, classId)) return 'none'
    this.progress.gold -= cost
    const h = this.hero
    const def = ENCHANTS[enchant]
    this.fx.text(t('gw.enchant', { name: def.name }), h.centerX, h.feetY - h.height - 22, 'info', def.color)
    this.fx.particles.puff(h.centerX, h.centerY, def.particles, 10, 12)
    this.fx.events.push({ type: 'boost' })
    this.fx.bus.emit({ type: 'forge_used', kind: 'enchant' })
    this.onEquipmentChanged(classId)
    return 'ok'
  }

  // ---------- Día / noche ----------

  /** Botón de prueba: fuerza día / atardecer / noche (o vuelve a la hora real). */
  cycleDayNight(): DayPhaseOverride {
    const o = this.dayNight.cycleOverride()
    this.onPhaseChanged()
    return o
  }

  private onPhaseChanged(): void {
    const phase = this.dayNight.phase
    const msg = phase === 'night' ? t('gw.nightfall') : PHASE_LABEL[phase]
    this.fx.notify(msg, 3)
  }

  // ---------- Twitch (comandos de chat) ----------

  /** Aplica un comando de chat ya validado (lista blanca) con cooldown por espectador. */
  chatCommand(user: string, command: ChatCommand): void {
    const action = this.twitch.handle(user, command)
    const h = this.hero
    const headY = h.feetY - h.height - 16
    switch (action.kind) {
      case 'cooldown':
        return
      case 'attack':
        if (!this.combat.fireSupport('fireball', h.x - 4, h.centerY - 10, this.stats.attack * TWITCH.attackRatio, 'support', action.user)) {
          return
        }
        this.fx.text(t('gw.chatAttack', { user: action.user }), h.centerX, headY, 'info', '#c4b5fd')
        break
      case 'heal': {
        if (h.dead) return
        const amount = Math.max(1, Math.round(h.maxHp * TWITCH.healRatio))
        h.heal(amount)
        this.fx.text(`${action.user}: +${amount} HP`, h.centerX, headY, 'heal')
        this.fx.particles.puff(h.centerX, h.centerY, ['#86efac', '#c4b5fd'], 6, 8)
        break
      }
      case 'vote':
        this.fx.notify(`!jefe ${action.votes}/${action.needed} (${action.user})`, 2)
        break
      case 'summonBoss':
        this.summonChatBoss(action.user)
        break
    }
    this.fx.bus.emit({ type: 'chat_command', command })
  }

  private summonChatBoss(user: string): void {
    if (this.scene.inBastion) this.leaveBastion()
    if (this.combat.enemy?.def.isBoss) {
      this.pendingChatBoss = user
      this.fx.notify(t('gw.chatBossWait', { user }), 3)
      return
    }
    this.combat.forceSpawn(this.createChatBoss(user))
    this.fx.notify(t('gw.chatBoss', { user }), 4)
    this.fx.shake.shake('heavy')
    this.fx.events.push({ type: 'pomodoroBoss' })
  }

  private createChatBoss(user: string): Enemy {
    const boss = new Enemy(ENEMY_DEFS.chat_boss, this.progress.wave)
    boss.displayName = t('gw.chatBossName', { user }).slice(0, 32)
    return boss
  }

  // ---------- Persistencia ----------

  toSaveData(): SaveData {
    return serialize(this.progress, this.settings, this.stats, this.now(), {
      productivity: this.productivity.state,
      bestiary: this.bestiary.state,
      itemSets: this.itemSets,
      roadEvents: this.worldEvents.roadState,
      achievements: this.achievements.unlocked,
      dailyQuests: this.quests.state,
      expeditions: this.expedition.state,
      bastion: this.bastion.state,
      streak: this.streak.state,
      story: this.story.state,
      lastSundayGreetingDate: this.lastSundayGreetingDate,
    })
  }

  load(game: LoadedGame): void {
    this.progress = game.progress
    this.settings = game.settings
    this.productivity.state = game.productivity
    this.bestiary.state = game.bestiary
    this.itemSets = game.itemSets
    this.worldEvents.roadState = game.roadEvents
    this.worldEvents.road = null
    this.achievements.setUnlocked(game.achievements)
    this.quests.state = game.dailyQuests
    this.quests.ensureToday()
    this.expedition.state = game.expeditions
    this.expedition.refreshUnlocks(this.progress.level)
    this.expedition.ensureCrisis(dayKey(this.now()))
    this.biome.setBiome(this.expedition.region.biomeId)
    this.syncPower()
    this.syncPet()
    this.bastion.state = game.bastion
    this.streak.state = game.streak
    this.story.state = game.story
    this.lastSundayGreetingDate = game.lastSundayGreetingDate
    this.sunday.setLastSaved(game.lastSavedTimestamp)
    this.applyBastionModifiers()
    this.refreshStats('full')
    this.wardrobeSilent = true
    this.dailyCheck()
  }

  /** Reinicia la partida desde cero (mantiene solo los ajustes). */
  reset(): void {
    this.progress = newProgress()
    this.productivity.state = newProductivityState()
    this.bestiary.state = {}
    this.itemSets = { completed: [] }
    this.worldEvents.roadState = newRoadEventState(this.rng)
    this.worldEvents.road = null
    this.achievements.setUnlocked([])
    this.quests.state = newDailyQuestState()
    this.quests.ensureToday()
    this.expedition.state = newExpeditionState()
    this.expedition.ensureCrisis(dayKey(this.now()))
    this.bastion.state = newBastionState()
    this.streak.state = newStreakState()
    this.story.state = newStoryState()
    this.ultimate.reset(false)
    this.lastSundayGreetingDate = ''
    this.scene.leave()
    this.applyBastionModifiers()
    this.camp.activity()
    this.combat.resting = false
    this.biome.setBiome(this.expedition.region.biomeId)
    this.syncPower()
    this.resetEncounter()
    this.hero.revive()
    this.syncPet()
    this.refreshStats('full')
    this.requestSave()
  }

  // ---------- Interno ----------

  private requestSave(): void {
    this.saveRequested = true
    this.fx.events.push({ type: 'progressChanged' })
  }

  private computeStats(): StatBlock {
    const p = this.progress
    const em = this.bastion.modifiers.equipmentStatMult
    const t = talentBonuses(p.talents, p.classId)
    this.talentMods = t
    const m = masteryBonuses(p.mastery, p.classId)
    this.masteryMods = m
    const km = this.kingdom.modifiers
    this.kingdomMods = km
    const am = armyBonuses(p.kingdom.army)
    this.armyMods = am
    const skills = skillSet(p.classId, p.level, p.path.heroPathChoices[p.classId])
    this.skills = m.cleave > skills.cleaveRatio ? { ...skills, cleaveRatio: m.cleave } : skills
    // Lo comprado rinde según el nivel del héroe (ventaja limitada).
    const slots = equippedList(p.inventory, p.classId)
    this.expMods = this.computeExpMods(slots)
    const xm = this.expMods
    const gear = attunedEquipment(this.puristFilter(slots), p.level, p.wave)
    const eq = computeEquipmentBonuses(gear, em * (1 + xm.equipStatPct))
    this.setCounts = countSetPieces(slots, p.level, p.wave)
    const sm = setBonuses(this.setCounts)
    this.setMods = sm
    // Égida Bendita y el set Mareas suman a la defensa del equipo (tope total 75%).
    const def = t.defense + m.defense + sm.defense
    const withSets = def > 0 ? { ...eq, defensePercent: Math.min(0.75, eq.defensePercent + def) } : eq
    // Runas de Escarcha: defensa extra que nunca supera el tope del 60 % (si ya se pasaba, no suma).
    this.equipBonuses =
      xm.defensePct > 0 && withSets.defensePercent < LIMITS.defenseCap
        ? { ...withSets, defensePercent: Math.min(LIMITS.defenseCap, withSets.defensePercent + xm.defensePct) }
        : withSets
    const base = getClass(p.classId)
    this.classCfg =
      t.burnPct + m.burnPct + sm.burnPct > 0 || t.lifesteal + m.lifesteal + sm.lifestealPct > 0
        ? {
            ...base,
            lifesteal: (base.lifesteal + t.lifesteal + m.lifesteal) * (1 + sm.lifestealPct),
            burn: base.burn ? { ...base.burn, damageRatio: base.burn.damageRatio * (1 + t.burnPct + m.burnPct + sm.burnPct) } : null,
          }
        : base
    return computeStats({
      level: p.level,
      classId: p.classId,
      upgrades: p.upgrades,
      equipment: gear,
      attackMult: perkModifiers(p.ascension, p.wave).damageMult * petModifiers(p.pets).attackMult * km.attackMult,
      equipmentMult: this.bastion.modifiers.equipmentStatMult * (1 + xm.equipStatPct),
      talentPct: {
        hp: t.hpPct + m.hpPct + (km.hpMult - 1) + am.hpPct + sm.hpPct + xm.hpPct,
        atk: t.atkPct + m.atkPct + am.atkPct + sm.atkPct + xm.atkPct,
        aspd: t.aspdPct + m.aspdPct + sm.aspdPct + xm.aspdPct,
      },
      critBonus: sm.crit,
    })
  }

  /**
   * Stats de un compañero con su arma y armadura (su herramienta no cuenta), sus propios Talentos y
   * Maestría, y los mismos multiplicadores globales que el líder (Ascensión, mascotas, Reino).
   */
  private computeCompanion(classId: ClassId): CompanionGear {
    const p = this.progress
    const l = p.inventory.equippedByClass[classId]
    const gear = attunedEquipment(this.puristFilter([l.weapon, l.armor, null]), p.level, p.wave)
    const t = talentBonuses(p.talents, classId)
    const m = masteryBonuses(p.mastery, classId)
    const km = this.kingdomMods
    // Los bonos de stats del set son de cada héroe (sus 3 ranuras, herramienta incluida).
    const sm = setBonuses(countSetPieces([l.weapon, l.armor, l.tool], p.level, p.wave))
    const base = {
      level: p.level,
      classId,
      upgrades: p.upgrades,
      attackMult: perkModifiers(p.ascension, p.wave).damageMult * petModifiers(p.pets).attackMult * km.attackMult,
      equipmentMult: this.bastion.modifiers.equipmentStatMult,
      talentPct: { hp: t.hpPct + m.hpPct + (km.hpMult - 1) + sm.hpPct, atk: t.atkPct + m.atkPct + sm.atkPct, aspd: t.aspdPct + m.aspdPct + sm.aspdPct },
      critBonus: sm.crit,
    }
    const s = computeStats({ ...base, equipment: gear })
    const bare = computeStats({ ...base, equipment: [] })
    const ratio = Math.sqrt((s.attack / Math.max(1, bare.attack)) * (s.maxHp / Math.max(1, bare.maxHp)))
    return {
      attack: s.attack,
      maxHp: s.maxHp,
      healFactor: Math.min(COMPANION_GEAR.maxHealFactor, Math.max(1, ratio)),
      enchant: l.weapon?.enchant ?? null,
    }
  }

  private refreshStats(mode: 'keepRatio' | 'healDiff' | 'full'): void {
    this.syncFamilies()
    this.stats = this.computeStats()
    for (const id of CLASS_IDS) this.companionStats[id] = id === this.progress.classId ? NO_COMPANION_GEAR : this.computeCompanion(id)
    this.syncParty()
    for (const c of this.companions) c.speedMult = c.classId === 'warrior' ? 1 : this.families[c.classId].speedMult
    this.hero.setMaxHp(this.stats.maxHp, mode)
    // Bonos de herramientas: energía y Pomodoro se suman a los del Bastión.
    const m = this.bastion.modifiers
    const b = this.equipBonuses
    this.baseChargeMult = m.energyChargeMult * (1 + b.energyPercent) * (1 + this.setMods.energyPct) * (1 + this.expMods.energyPct)
    this.ultimate.chargeMult = this.baseChargeMult
    this.pomodoro.bonusMult = m.pomodoroRewardMult * (1 + b.pomodoroPercent)
    if (!this.hasPassive('eclipseShield')) this.hero.shield = 0
    this.checkCompletedSets()
  }

  /** Primer set completo (3 piezas válidas en un héroe): aviso y registro en el guardado. */
  private checkCompletedSets(): void {
    const p = this.progress
    for (const id of CLASS_IDS) {
      const l = p.inventory.equippedByClass[id]
      for (const set of completedSets(countSetPieces([l.weapon, l.armor, l.tool], p.level, p.wave))) {
        if (this.itemSets.completed.includes(set)) continue
        this.itemSets.completed.push(set)
        this.toasts.push(t('set.completeToast'), t(`set.${set}`), 3.5, '#fde68a')
        this.requestSave()
      }
    }
  }

  private addGold(amount: number): void {
    const add = Math.max(0, Math.round(amount))
    if (add === 0) return
    this.progress.gold += add
    this.exp.dayLog.gold += add
    this.fx.bus.emit({ type: 'gold_changed', gold: this.progress.gold })
  }

  private createNextEnemy(): Enemy {
    const p = this.progress
    if (this.pendingChatBoss) {
      const user = this.pendingChatBoss
      this.pendingChatBoss = null
      this.fx.notify(t('gw.chatBoss', { user }), 4)
      return this.createChatBoss(user)
    }
    const nightChance = this.dayNight.isNight ? DAY_NIGHT.nightEnemyChance : 0
    const exp = this.expedition
    this.syncPower()
    const next = exp.nextEnemy(this.rng, nightChance)
    const elite = next.elite ? ELITE_AFFIXES[exp.region.biomeId] : null
    const enemy = new Enemy(ENEMY_DEFS[next.id], p.wave, this.regionMods(), elite)
    if (exp.isBossStage) {
      this.fx.notify(exp.region.bossNarrative.introLine, 4)
      this.fx.shake.shake('heavy')
      // Un aliado de la Crónica comenta la llegada del Jefe.
      const bark = BOSS_BARKS[exp.state.activeRegion]
      const who = CHARACTERS[bark.speaker]
      this.toasts.push(`${who.icon} ${who.name}`, bark.text, 4, who.color)
    }
    return enemy
  }

  /** Modificadores de la mecánica de la región para los enemigos nuevos. */
  private regionMods(): EnemyMods {
    const m = this.mechanic
    const base = this.expedition.region.worldMechanic === 'none' ? NO_MODS : this.mechanicMods(m)
    if (!this.vow('iron')) return base
    return { ...base, hpMult: base.hpMult * VOWS.iron.enemyHpMult, damageMult: base.damageMult * VOWS.iron.enemyDamageMult }
  }

  private mechanicMods(m: MechanicDef): EnemyMods {
    return {
      hpMult: m.enemyHpMult,
      attackSpeedMult: m.enemyAttackSpeedMult,
      regenRatio: m.enemyRegenRatio,
      // El set Mareas y Hielo derrite parte de la barrera de escarcha.
      shieldRatio: m.enemyShieldRatio * (1 - this.setMods.frostResist),
      damageMult: m.damageMult * (m.enemyDamageMult ?? 1),
      critChance: m.critBonus,
      critDamage: m.critDamageBonus ?? 0,
    }
  }

  /** Nivel de poder (oleada equivalente) según región, nivel y tramo de la expedición. */
  private syncPower(): void {
    const p = this.progress
    p.wave = this.expedition.powerWave
    p.waveKills = this.expedition.state.stageKills
    p.ascension.bestWave = Math.max(p.ascension.bestWave, p.wave)
  }

  /** Limpia el encuentro actual (viaje, ascensión, reinicio). */
  private resetEncounter(): void {
    const c = this.combat
    c.clearWave()
    c.dying.length = 0
    // La Definitiva en curso se cancela (la energía se conserva).
    this.ultimate.reset()
  }

  /** ¿Es el Jefe del tramo 5 de la expedición actual? */
  private isRegionBoss(enemy: Enemy): boolean {
    return enemy !== this.riftEnemy && this.expedition.isBossStage && enemy.def.id === BIOME_ROSTERS[this.expedition.region.biomeId].boss
  }

  /** El héroe cayó: si fue contra el Jefe de la Región, se retrocede al tramo 1 (sin perder nada). */
  private onHeroDown(enemy: Enemy): void {
    const exp = this.expedition
    this.caravanLost()
    if (enemy === this.riftEnemy) {
      this.riftEnemy = null
      this.combat.clearWave()
      this.combat.delaySpawn(HERO_BASE.reviveTime)
      exp.resetWave()
      this.syncPower()
      this.fx.notify(t('rift.failed'), 3)
      return
    }
    if (this.isRegionBoss(enemy)) {
      this.clearRelics()
      exp.retreat()
      this.syncPower()
      this.combat.clearWave()
      this.combat.delaySpawn(HERO_BASE.reviveTime)
      if (!this.tacticalRetreat()) this.fx.notify(t('gw.retreatWave', { region: exp.region.shortName, tier: exp.tier }), 3)
      return
    }
    // El Jefe Pomodoro y el del Chat se repiten tal cual; una oleada perdida empieza de nuevo.
    if (enemy.def.id === 'dragon_golden' || enemy.def.id === 'chat_boss') return
    exp.resetWave()
    this.syncPower()
    this.combat.clearWave()
    this.combat.delaySpawn(HERO_BASE.reviveTime)
    if (!this.tacticalRetreat()) this.fx.notify(t('gw.waveLost', { stage: exp.state.stage }), 3)
  }

  /** Retirada táctica: demasiadas derrotas seguidas en un nivel nuevo → a entrenar al anterior. */
  private tacticalRetreat(): boolean {
    const tier = this.expedition.registerLoss()
    if (tier === null) return false
    this.syncPower()
    this.fx.notify(t('gw.tooHard', { tier }), 4)
    this.requestSave()
    return true
  }

  /** Oleada superada: respiro, curación parcial y aviso de la siguiente (o del Jefe). */
  private onWaveCleared(stage: number): void {
    const exp = this.expedition
    this.caravanSafe()
    const haste = this.vow('haste')
    if (!this.hero.dead) this.hero.heal(this.hero.maxHp * (haste ? VOWS.haste.waveHealRatio : EXPEDITION.waveHealRatio))
    this.combat.delaySpawn(haste ? VOWS.haste.wavePause : EXPEDITION.wavePause)
    const done = stage - 1
    this.applyStageShield()
    if (done === RELICS.offerAfterWave && exp.tier >= RELICS.minTier) this.offerRelics()
    const next = stage >= EXPEDITION.stages ? t('gw.bossNear') : t('gw.nextWave', { stage, count: exp.waveCount, size: exp.waveSize })
    this.fx.notify(t('gw.waveCleared', { done, count: exp.waveCount, next }), 2.5)
  }

  /** Contexto de botín de la expedición actual. */
  private lootContext(): LootContext {
    const e = this.expedition
    return {
      regionId: e.state.activeRegion,
      expeditionTier: e.tier,
      itemLevel: this.progress.wave,
      isDailyCrisis: e.isCrisis,
      weaponKind: CLASS_WEAPON_KIND[this.progress.classId],
    }
  }

  private summonPomodoroBoss(): void {
    if (this.scene.inBastion) this.leaveBastion()
    const boss = new Enemy(ENEMY_DEFS.dragon_golden, this.progress.wave)
    this.combat.forceSpawn(boss)
    this.fx.notify(t('gw.pomodoroBreak'), POMODORO.notificationSeconds)
    this.fx.shake.shake('heavy')
    this.fx.particles.goldenAura(this.width - 40, this.feetY, 50, 18)
    this.fx.events.push({ type: 'pomodoroBoss' })
  }

  // ---------- Reino (materias primas, producción y ciudades) ----------

  /** Sistema del Reino sobre el estado guardado actual. */
  get kingdom(): KingdomSystem {
    if (this.kingdomSys.state !== this.progress.kingdom) this.kingdomSys.state = this.progress.kingdom
    return this.kingdomSys
  }

  /** Recursos actuales (la Piedra es la del Bastión). */
  get resources(): ResourceBag {
    const k = this.progress.kingdom
    return { wood: k.wood, stone: this.bastion.state.stone, wheat: k.wheat }
  }

  /** Una ciudad se funda en una región ya conquistada (jefe derrotado al menos una vez). */
  cityUnlocked(region: PlayableRegionId): boolean {
    return this.expedition.state.regions[region].bestTierEver >= 1
  }

  canAffordKingdom(cost: KingdomCost): boolean {
    return this.kingdom.canAfford(cost, this.progress.gold, this.bastion.state.stone)
  }

  private payKingdom(cost: KingdomCost): void {
    this.progress.gold -= cost.gold
    this.bastion.spendStone(cost.stone)
    this.kingdom.pay(cost)
  }

  upgradeField(id: FieldId): KingdomBuyResult {
    const cost = this.kingdom.fieldCost(id)
    if (!cost) return { ok: false, reason: 'max', cost: null }
    if (!this.canAffordKingdom(cost)) return { ok: false, reason: 'cost', cost }
    // Lo producido hasta ahora se contabiliza con el nivel anterior.
    this.produceKingdom()
    this.payKingdom(cost)
    const level = ++this.progress.kingdom.fields[id]
    const def = FIELDS[id]
    const info = RESOURCE_INFO[def.resource]
    this.toasts.push(`${def.icon} ${def.name} · ${t('common.lv', { lv: level })}`, t('gw2.produces', { n: formatNumber(Math.round(def.perHour * level)), icon: info.icon, name: info.name }))
    this.emitKingdomBuilt('field', id, level)
    this.fx.events.push({ type: 'bastionBuilt' })
    this.requestSave()
    return { ok: true, cost }
  }

  upgradeCity(region: PlayableRegionId): KingdomBuyResult {
    const cost = this.kingdom.cityCost(region)
    if (!cost) return { ok: false, reason: 'max', cost: null }
    if (!this.cityUnlocked(region)) return { ok: false, reason: 'locked', cost }
    if (!this.canAffordKingdom(cost)) return { ok: false, reason: 'cost', cost }
    this.payKingdom(cost)
    const level = ++this.progress.kingdom.cities[region]
    const def = CITIES[region]
    this.toasts.push(
      level === 1 ? t('gw.cityFounded', { name: def.name }) : t('gw.cityUp', { name: def.name, title: cityTitle(level) }),
      describeCityBonus(def, level),
    )
    this.emitKingdomBuilt('city', region, level)
    this.fx.events.push({ type: 'bastionBuilt' })
    this.refreshStats('keepRatio')
    this.requestSave()
    return { ok: true, cost }
  }

  private emitKingdomBuilt(kind: 'field' | 'city', id: string, level: number): void {
    const cities = Object.values(this.progress.kingdom.cities)
    this.fx.bus.emit({
      type: 'kingdom_built',
      kind,
      id,
      level,
      cities: cities.filter((l) => l > 0).length,
      capitals: cities.filter((l) => l >= MAX_CITY_LEVEL).length,
    })
  }

  /** Suma materias primas (la Piedra pasa por el Bastión: Guardia Dominical incluida). */
  private gainResources(bag: ResourceBag, x: number | null = null, y = 0): void {
    const stone = bag.stone > 0 ? this.bastion.grant(bag.stone, 'loot') : 0
    this.kingdom.add({ wood: bag.wood, stone: 0, wheat: bag.wheat })
    this.progress.kingdom.lifetime.stone += stone
    if (x === null) return
    const parts: string[] = []
    const got: ResourceBag = { wood: bag.wood, stone, wheat: bag.wheat }
    for (const id of RESOURCE_IDS) if (got[id] > 0) parts.push(`+${got[id]}${RESOURCE_INFO[id].icon}`)
    if (parts.length === 0) return
    this.fx.text(parts.join(' '), x, y, 'loot', '#e7d3a1')
    // Destello del color de lo recogido para que se note al farmear.
    for (const id of RESOURCE_IDS) if (got[id] > 0) this.fx.particles.puff(x, y + 20, RESOURCE_SPARK[id], 5, 10)
  }

  /** Producción de las tierras (online cada segundo; offline al volver, tope 12 h). */
  private produceKingdom(): void {
    const garrison = this.exp.armyMode === 'garrison'
    const r = this.kingdom.produce(this.now(), garrison ? 0 : 1, garrison ? this.garrisonDeploySec / 3600 : 0)
    this.garrisonDeploySec = 0
    const out = r.out
    if (r.hungerChanged) {
      if (this.progress.kingdom.army.hungry) this.toasts.push(t('gw.hungry.title'), t('gw.hungry.body'))
      else this.toasts.push(t('gw.fed.title'), t('gw.fed.body'))
      this.refreshStats('keepRatio')
      this.requestSave()
    }
    if (r.hours >= 0.25 && r.wheatEaten > 0) this.toasts.push(t('gw.rations.title'), t('gw.rations.body', { n: formatNumber(r.wheatEaten) }))
    if (out.wood + out.stone + out.wheat <= 0) return
    // La Piedra producida no lleva la Guardia Dominical (nunca multiplica lo offline).
    if (out.stone > 0) this.bastion.addProduced(out.stone)
    const big = out.wood + out.wheat >= 40 || out.stone >= 4
    if (big) {
      const parts = RESOURCE_IDS.filter((id) => out[id] > 0).map((id) => `+${formatNumber(out[id])} ${RESOURCE_INFO[id].icon}`)
      this.toasts.push(t('gw2.landsProduced'), parts.join(' · '))
      this.requestSave()
    }
  }

  // ---------- Ejército ----------

  get army(): { size: number; capacity: number; hungry: boolean } {
    const a = this.progress.kingdom.army
    return { size: armySize(a), capacity: armyCapacity(a), hungry: a.hungry }
  }

  upgradeBarracks(): KingdomBuyResult {
    const a = this.progress.kingdom.army
    if (a.barracks >= MAX_BARRACKS_LEVEL) return { ok: false, reason: 'max', cost: null }
    const cost = barracksCost(a.barracks)
    if (!this.canAffordKingdom(cost)) return { ok: false, reason: 'cost', cost }
    this.payKingdom(cost)
    a.barracks++
    const unlocked = Object.values(UNITS).find((u) => u.barracks === a.barracks)
    this.toasts.push(`⚔️ ${t('army.barracks')} · ${t('common.lv', { lv: a.barracks })}`, `${t('gw2.slots', { n: armyCapacity(a) })}${unlocked ? t('gw2.unitAvailable', { unit: `${unlocked.icon} ${unlocked.name}` }) : ''}`)
    this.emitKingdomBuilt('field', 'barracks', a.barracks)
    this.fx.events.push({ type: 'bastionBuilt' })
    this.requestSave()
    return { ok: true, cost }
  }

  recruitCheck(id: UnitId): RecruitCheck {
    return recruitCheck(this.progress.kingdom.army, id)
  }

  recruit(id: UnitId): RecruitCheck {
    const a = this.progress.kingdom.army
    const check = recruitCheck(a, id)
    if (!check.ok) return check
    if (!this.canAffordKingdom(check.cost)) return { ok: false, reason: 'cost', cost: check.cost }
    this.payKingdom(check.cost)
    a.units[id]++
    const size = armySize(a)
    this.fx.text(`+1 ${UNITS[id].icon}`, this.hero.centerX - 30, this.hero.feetY - this.hero.height - 10, 'info', '#93c5fd')
    this.fx.bus.emit({ type: 'army_recruited', unit: id, size })
    this.refreshStats('keepRatio')
    this.requestSave()
    return check
  }

  /** Descarga del ejército cada pocos segundos contra el enemigo actual (si está cerca). */
  private updateArmy(dt: number): void {
    const m = this.armyMods
    if (m.meleeDps + m.rangedDps + m.healPct <= 0 || this.hero.dead || this.scene.inBastion) return
    if (this.exp.armyMode === 'garrison') {
      // Guarnición: el ejército solo sale (y come) contra Élites y Jefes.
      const e = this.combat.enemy
      if (!e || e.dead || !(e.elite || e.def.isBoss)) return
      this.garrisonDeploySec += dt
    }
    this.armyTimer -= dt
    if (this.armyTimer > 0) return
    if (this.combat.enemyGap > ARMY.range) {
      this.armyTimer = 0.3
      return
    }
    this.armyTimer = ARMY.volleyInterval
    const atk = this.effectiveStats().attack * ARMY.volleyInterval
    if (m.rangedDps > 0) this.combat.fireSupport('arrow', this.hero.x - 18, this.hero.centerY - 6, atk * m.rangedDps, 'support')
    if (m.meleeDps > 0) this.combat.armyDamage(atk * m.meleeDps)
    const h = this.hero
    if (m.healPct > 0 && h.hp < h.maxHp) {
      const amount = Math.max(1, Math.round(h.maxHp * m.healPct))
      h.heal(amount)
      this.fx.text(`+${amount}`, h.centerX - 10, h.feetY - h.height - 2, 'heal', '#fde68a')
    }
  }

  /** Depuración: recursos para probar el Reino. */
  debugGiveResources(): void {
    this.gainResources({ wood: 500, stone: 50, wheat: 500 })
    this.requestSave()
  }

  /** Aura de Fe (Maestría 15 del Paladín): regenera vida mientras combate. */
  private updateMasteryRegen(dt: number): void {
    const r = this.masteryMods.regen
    const h = this.hero
    if (r <= 0 || h.dead || h.hp >= h.maxHp || !this.combat.enemy || this.combat.enemy.dead) return
    h.heal(h.maxHp * r * dt)
  }

  /** Experiencia de Maestría para la clase activa (solo se gana jugando). */
  private gainMastery(xp: number, x: number, y: number): void {
    const p = this.progress
    const id = p.classId
    const gain = addMasteryXp(p.mastery, id, this.vow('haste') ? Math.round(xp * (1 + VOWS.haste.masteryXpPct)) : xp)
    if (gain.levelsGained === 0) return
    const level = p.mastery[id].level
    const minLevel = Math.min(p.mastery.warrior.level, p.mastery.archer.level, p.mastery.mage.level)
    this.fx.text(t('gw.mastery', { level }), x, y - 50, 'levelUp', '#c4b5fd')
    const perk = gain.perks[gain.perks.length - 1]
    this.fx.notify(perk ? t('gw.masteryPerk', { icon: perk.icon, hero: getClass(id).name, perk: perk.name, text: perk.text }) : t('gw.masteryUp', { hero: getClass(id).name, level }), perk ? 5 : 3)
    this.fx.bus.emit({ type: 'mastery_up', classId: id, level, minLevel })
    this.refreshStats('keepRatio')
  }

  private onEnemyKilled(enemy: Enemy): void {
    const nocturnal = enemy.def.nocturnal === true
    const sunday = this.sundayMults
    const rested = this.restedInCombat
    const gold = Math.round(
      enemy.gold *
        this.goldMult *
        this.bestiary.goldMult(enemy.def.id) *
        (nocturnal ? DAY_NIGHT.nightGoldMult : 1) *
        sunday.goldMultiplier *
        (rested ? BASTION.restedGoldMult : 1),
    )
    const exp = this.expedition
    const xp = Math.round(
      enemy.xp *
        this.pomodoro.rewardMult *
        exp.region.lootBias.xpMult *
        (exp.isCrisis ? EXPEDITION.crisisXpMult : 1) *
        sunday.xpMultiplier *
        (rested ? BASTION.restedXpMult : 1) *
        (1 + this.equipBonuses.xpPercent) *
        (1 + this.setMods.xpPct) *
        this.blessingMult('xp') *
        this.kingdomMods.xpMult *
        (1 + this.expMods.xpPct) *
        (1 + this.streakBonus),
    )
    const regionBoss = this.isRegionBoss(enemy)
    const x = enemy.centerX
    const top = enemy.feetY - enemy.height

    this.addGold(gold)
    this.fx.text(`+${formatNumber(gold)}🪙`, x, top - 12, 'gold')
    if (enemy.def.id !== 'chat_boss') {
      const kind = enemy.def.isBoss ? 'boss' : enemy.elite ? 'elite' : 'normal'
      this.gainResources(
        rollResourceDrop(this.rng, exp.region.biomeId, exp.tier, kind, 1, this.bestiary.materialChanceMult(enemy.def.id) * (1 + this.expMods.materialPct)),
        x,
        top - 38,
      )
      if (kind !== 'normal') {
        this.rollRune(kind, x, top)
        this.rollCodex(kind)
      }
    }
    this.fx.events.push({ type: 'coin' })
    if (this.hasPassive('midas')) this.fx.particles.coins(x, top, MYTHIC_TUNING.midas.extraCoins)

    let source: DropSource = enemy.def.isBoss ? 'boss' : 'normal'
    if (enemy.def.id === 'dragon_golden') {
      source = 'pomodoro'
      // Lluvia de monedas extra del Dragón Dorado.
      this.fx.particles.coins(x, top, 14)
      this.fx.particles.goldenAura(x, enemy.feetY, enemy.width, 12)
      // Cofre de bonificación.
      const chest = Math.round(15 * waveScale(enemy.wave, WAVE_SCALING.reward) * this.pomodoro.bonusMult * sunday.goldMultiplier)
      this.addGold(chest)
      this.fx.text(t('gw.chestGold', { gold: formatNumber(chest) }), x, top - 26, 'gold')
      this.fx.particles.coins(x, top, 6)
      this.pomodoro.bossDefeated()
      this.fx.bus.emit({ type: 'pomodoro_completed' })
      if (this.exp.desk.cycle !== 'off') this.breakTimer = 2
    } else if (enemy === this.riftEnemy) {
      this.onRiftCleared(x, top)
    } else if (enemy.def.id !== 'chat_boss') {
      // Solo los enemigos de la expedición cuentan para los tramos (no el Pomodoro ni el Chat).
      const outcome = exp.registerKill(regionBoss)
      if (outcome.kind !== 'none') this.refillEclipseShield()
      if (outcome.kind === 'stage') {
        this.fx.bus.emit({ type: 'expedition_stage', region: exp.state.activeRegion, tier: exp.tier, stage: outcome.stage })
        this.onWaveCleared(outcome.stage)
      } else if (outcome.kind === 'completed') {
        this.onExpeditionCompleted(outcome.result)
      }
      this.syncPower()
    }

    this.ultimate.charge(ULTIMATE.perKill)
    this.fx.bus.emit({ type: 'enemy_killed', enemy: enemy.def.id, boss: enemy.def.isBoss, night: nocturnal })
    if (enemy.def.isBoss) this.fx.bus.emit({ type: 'boss_killed', enemy: enemy.def.id })
    this.gainXp(xp)
    if (enemy.def.id !== 'chat_boss') this.gainMastery(enemy.def.isBoss ? MASTERY_XP.boss : enemy.elite ? MASTERY_XP.elite : MASTERY_XP.normal, x, top)
    if (enemy.elite) {
      this.progress.talents.elitesKilled++
      this.addEmblems(eliteEmblems(exp.tier), x, top - 24)
      this.fx.bus.emit({ type: 'elite_killed', total: this.progress.talents.elitesKilled })
    }
    this.rollLoot(source, x, top, (nocturnal ? DAY_NIGHT.nightDropMult : 1) * (enemy.elite ? ELITE.dropMult : 1))
    this.requestSave()
  }

  private onExpeditionCompleted(r: ExpeditionResult): void {
    this.caravanSafe()
    this.clearRelics()
    const def = REGIONS[r.region]
    this.addEmblems(bossEmblems(r.tier, r.firstClear), this.hero.centerX, this.hero.feetY - this.hero.height - 30)
    this.fx.notify(def.bossNarrative.defeatLine, 4)
    this.toasts.push(t('gw.expDone', { tier: r.tier }), r.crisis ? t('gw.crisisDone', { name: def.name }) : def.name)
    this.fx.bus.emit({ type: 'expedition_completed', region: r.region, tier: r.tier, crisis: r.crisis, firstClear: r.firstClear })
    if (r.sealGained) {
      this.toasts.push(t('gw.seal'), def.seal)
      this.fx.bus.emit({ type: 'seal_obtained', region: r.region })
    }
    if (r.chapter) this.toasts.push(`📜 ${def.name}`, def.storyChapters[r.chapter])
    this.checkRegionUnlocks()
    this.claimPathWeapons()
    this.announceStory()
  }

  // ---------- Expansión AM: runas, reacciones y reliquias ----------

  /** Estado persistente de la expansión (vive en el progreso: lo guarda SaveSystem). */
  get exp(): ExpansionState {
    return this.progress.expansion
  }

  /** Recalcula los modificadores agregados de la expansión (se llama al recalcular las stats). */
  // ---------- Votos del Reino ----------

  private vow(id: VowId): boolean {
    return vowActive(this.exp.vows, id)
  }

  /** Senda del Purista: lo comprado (`origin: 'market'`) no da bonos. */
  private puristFilter(slots: readonly (Item | null)[]): (Item | null)[] {
    if (!this.vow('purist')) return slots.slice()
    return slots.map((i) => (i && isPurchased(i) ? null : i))
  }

  togglePendingVow(id: VowId): void {
    togglePendingVow(this.exp.vows, id)
    this.requestSave()
  }

  // ---------- Fisura del Vacío ----------

  private ensureRift(): void {
    const unlocked = PLAYABLE_REGIONS.filter((id) => this.expedition.state.regions[id].unlocked)
    if (ensureRiftWeek(this.exp.rift, isoWeekKey(this.now()), unlocked)) this.requestSave()
  }

  get riftActive(): boolean {
    return this.riftEnemy !== null && !this.riftEnemy.dead
  }

  /** ¿Se puede abrir la Fisura ahora? */
  riftBlock(): 'ok' | 'boss' | 'busy' | 'none' {
    this.ensureRift()
    if (!this.exp.rift.region) return 'none'
    if (this.riftActive) return 'busy'
    const e = this.combat.enemy
    if (e && !e.dead && e.def.isBoss) return 'boss'
    return 'ok'
  }

  /** Abre la Fisura: el jefe mutado aparece de inmediato (la oleada sigue después). */
  startRift(): boolean {
    if (this.riftBlock() !== 'ok') return false
    const rift = this.exp.rift
    if (!rift.region) return false
    if (this.scene.inBastion) this.leaveBastion()
    const biome = REGIONS[rift.region].biomeId
    const def = ENEMY_DEFS[BIOME_ROSTERS[biome].boss]
    const boss = new Enemy(def, this.progress.wave, riftMods(rift))
    boss.displayName = t('rift.bossName', { name: def.name }).slice(0, 32)
    this.riftEnemy = boss
    this.riftStartedAt = this.now()
    this.combat.forceSpawn(boss)
    this.fx.notify(t('rift.opened'), 3)
    this.fx.shake.shake('heavy')
    this.fx.events.push({ type: 'pomodoroBoss' })
    return true
  }

  private onRiftCleared(x: number, top: number): void {
    const rift = this.exp.rift
    this.riftEnemy = null
    const secs = (this.now() - this.riftStartedAt) / 1000
    const r = recordRiftKill(rift, secs)
    if (r.reward) {
      this.addEmblems(RIFT.emblems, x, top - 24)
      const rune = rollRune(this.rng, 'boss', this.lootLuck, RIFT.runeMinGrade)
      this.grantRune(rune, x, top)
      this.bastion.addProduced(RIFT.stone)
      this.toasts.push(t('rift.rewardTitle'), t('rift.rewardBody', { emblems: RIFT.emblems, rune: runeName(rune) }), 5, '#c4b5fd')
    } else {
      this.fx.notify(t('rift.cleared', { time: Math.round(secs) }), 3)
    }
    if (r.record) this.fx.text(t('rift.record'), x, top - 64, 'info', '#e879f9')
  }

  get riftRewardClaimed(): boolean {
    return riftClaimed(this.exp.rift)
  }

  // ---------- Guarnición ----------

  setArmyMode(mode: ArmyMode): void {
    if (this.exp.armyMode === mode) return
    // Cobra lo producido hasta ahora con el modo anterior.
    this.produceKingdom()
    this.exp.armyMode = mode
    this.requestSave()
  }

  // ---------- Auto-Herrería ----------

  get autoForgeUnlocked(): boolean {
    return this.bastion.state.levels.smithy >= AUTO_FORGE.smithyLevel
  }

  setAutoForge(patch: { enabled?: boolean; sellCommon?: AutoSellMode; fuseCommon?: boolean; fuseUncommon?: boolean }): void {
    Object.assign(this.exp.autoForge, patch)
    this.requestSave()
    this.runAutoForge()
  }

  /** Aplica las reglas (1 Hz): fusiona Común→Poco Común / Poco Común→Raro si hay oro y vende Comunes. */
  private runAutoForge(): void {
    const af = this.exp.autoForge
    if (!af.enabled || !this.autoForgeUnlocked) return
    let fusions = 0
    let gold = 0
    const rarities: FusableRarity[] = []
    if (af.fuseCommon) rarities.push('common')
    if (af.fuseUncommon) rarities.push('uncommon')
    for (const rarity of rarities) {
      for (const slot of ITEM_SLOTS) {
        // Máximo unas pocas fusiones por tick para no congelar nada.
        for (let i = 0; i < 4 && this.fuseItems(slot, rarity, true) === 'ok'; i++) fusions++
      }
    }
    const inv = this.progress.inventory
    if (shouldSellCommons(af, inv.items.length, LIMITS.inventory)) {
      for (const it of inv.items) if (it.rarity === 'common' && !it.locked) reclaimRunes(this.exp.runes, it)
      gold = sellByRarity(inv, ['common'])
      if (gold > 0) this.addGold(gold)
    }
    if (fusions + gold > 0) {
      noteAutoForge(af, gold, fusions)
      this.requestSave()
    }
  }

  private updateAutoForgeSummary(dt: number): void {
    this.autoForgeSummaryTimer -= dt
    if (this.autoForgeSummaryTimer > 0) return
    this.autoForgeSummaryTimer = AUTO_FORGE.summaryEvery
    const sum = takeAutoForgeSummary(this.exp.autoForge)
    if (sum) this.fx.notify(t('autoforge.summary', { gold: formatNumber(sum.gold), n: sum.fusions }), 3)
  }

  // ---------- Alquimia ----------

  get alchemyUnlocked(): boolean {
    const l = this.bastion.state.levels
    return l.arcane_tower >= 1 || l.tavern >= 1
  }

  elixirCost(id: ElixirId): KingdomCost {
    const c = ELIXIRS[id].cost
    return { gold: 0, wood: c.wood ?? 0, stone: c.stone ?? 0, wheat: c.wheat ?? 0 }
  }

  brewElixir(id: ElixirId): 'ok' | 'locked' | 'full' | 'cost' {
    const a = this.exp.alchemy
    if (!this.alchemyUnlocked) return 'locked'
    if (!canStore(a)) return 'full'
    const cost = this.elixirCost(id)
    if (!this.canAffordKingdom(cost)) return 'cost'
    this.payKingdom(cost)
    addBrew(a, id)
    this.requestSave()
    return 'ok'
  }

  drinkElixir(id: ElixirId): boolean {
    if (!drink(this.exp.alchemy, id)) return false
    this.onElixirChanged(true)
    return true
  }

  setAutoDrink(on: boolean): void {
    this.exp.alchemy.autoDrink = on
    this.requestSave()
  }

  private onElixirChanged(drank: boolean): void {
    const a = this.exp.alchemy
    this.refreshStats('keepRatio')
    if (drank && a.active) {
      const h = this.hero
      this.fx.text(elixirName(a.active), h.centerX, h.feetY - h.height - 26, 'info', ELIXIRS[a.active].color)
      this.fx.particles.puff(h.centerX, h.centerY, [ELIXIRS[a.active].color, '#ffffff'], 8, 10)
      this.fx.events.push({ type: 'boost' })
    }
    this.requestSave()
  }

  private updateAlchemy(dt: number): void {
    this.updateAutoForgeSummary(dt)
    const r = tickAlchemy(this.exp.alchemy, dt)
    if (r === 'expired') {
      this.fx.notify(t('elixir.expired'), 2.5)
      this.onElixirChanged(false)
    } else if (r === 'refilled') this.onElixirChanged(true)
  }

  // ---------- Perfiles de equipo ----------

  get loadoutBlocked(): boolean {
    const e = this.combat.enemy
    return !!e && !e.dead && e.def.isBoss
  }

  renameLoadout(i: number, name: string): void {
    const p = this.exp.loadouts.profiles[i]
    if (!p) return
    p.name = sanitizeName(name)
    this.requestSave()
  }

  /** Guarda en el perfil `i` lo que llevas ahora. */
  saveLoadout(i: number): boolean {
    const prof = this.exp.loadouts.profiles[i]
    if (!prof || i >= LOADOUTS.count) return false
    const p = this.progress
    prof.saved = true
    prof.leader = p.classId
    for (const c of CLASS_IDS) {
      const l = p.inventory.equippedByClass[c]
      for (const slot of ITEM_SLOTS) prof.gear[c][slot] = l[slot]?.instanceId ?? null
      prof.choices[c] = p.path.heroPathChoices[c].slice()
      prof.ult[c] = p.path.selectedUltimate[c]
    }
    prof.pet = p.pets.active
    prof.armyMode = this.exp.armyMode
    this.exp.loadouts.current = i
    this.requestSave()
    return true
  }

  /** Aplica el perfil `i` (1 clic). Devuelve cuántos objetos faltaban (vendidos/fusionados). */
  applyLoadout(i: number): { ok: boolean; reason?: 'boss' | 'empty'; missing: number } {
    const prof = this.exp.loadouts.profiles[i]
    if (!prof || !prof.saved) return { ok: false, reason: 'empty', missing: 0 }
    if (this.loadoutBlocked || this.inRegionBossFight) return { ok: false, reason: 'boss', missing: 0 }
    const p = this.progress
    const inv = p.inventory
    let missing = 0
    for (const c of CLASS_IDS) {
      for (const slot of ITEM_SLOTS) {
        const want = prof.gear[c][slot]
        const cur = inv.equippedByClass[c][slot]
        if (cur?.instanceId === want) continue
        if (want === null) {
          if (cur) unequipSlot(inv, slot, c)
          continue
        }
        if (!inv.items.some((w) => w.instanceId === want)) {
          // ¿Lo lleva otro héroe? Se le quita primero.
          const other = CLASS_IDS.find((o) => o !== c && inv.equippedByClass[o][slot]?.instanceId === want)
          if (!other || !unequipSlot(inv, slot, other)) {
            missing++
            continue
          }
        }
        if (!equipItem(inv, want, c)) missing++
      }
      p.path.heroPathChoices[c] = prof.choices[c].slice()
      if (p.path.selectedUltimate[c] !== prof.ult[c]) {
        p.path.selectedUltimate[c] = prof.ult[c]
        if (c === p.classId) this.ultimate.energy = Math.min(this.ultimate.energy, ULTIMATE.switchEnergyCap)
      }
    }
    if (prof.pet === null || p.pets.unlocked.includes(prof.pet)) {
      p.pets.active = prof.pet
      this.syncPet()
    }
    this.exp.armyMode = prof.armyMode
    this.exp.loadouts.current = i
    if (p.classId !== prof.leader) this.selectClass(prof.leader)
    for (const c of CLASS_IDS) this.fx.bus.emit({ type: 'hero_equipment_changed', classId: c })
    this.refreshStats('keepRatio')
    this.requestSave()
    return { ok: true, missing }
  }

  // ---------- Tareas del escritorio y ciclo con descanso ----------

  setDeskText(i: number, text: string): void {
    setTaskText(this.exp.desk, i, text)
    this.requestSave()
  }

  /** Marca/desmarca una tarea; las 3 primeras del día dan oro, XP y 1 Piedra de Reino. */
  toggleDeskTask(i: number): boolean {
    const desk = this.exp.desk
    ensureDeskDay(desk, dayKey(this.now()))
    const r = toggleTask(desk, i)
    if (r.reward) {
      const scale = waveScale(this.progress.wave, WAVE_SCALING.reward)
      const gold = Math.round(40 * scale)
      const xp = Math.round(25 * scale)
      this.addGold(gold)
      this.gainXp(xp)
      this.bastion.addProduced(1)
      const h = this.hero
      this.fx.text(t('desk.reward', { gold: formatNumber(gold), xp: formatNumber(xp) }), h.centerX, h.feetY - h.height - 24, 'gold')
      this.fx.events.push({ type: 'questReady' })
      const n = 1 + (desk.totalDone % 4)
      this.toasts.push(t('story.char.ondo.name'), t(`desk.ondo.${n as 1 | 2 | 3 | 4}`), 5, '#e7e5e4')
    }
    this.requestSave()
    return r.reward
  }

  setPomoCycle(cycle: PomoCycle): void {
    this.exp.desk.cycle = cycle
    this.requestSave()
  }

  /** Empieza un foco del ciclo elegido (25 o 50 min). */
  startCycle(cycle: Exclude<PomoCycle, 'off'>): void {
    this.setPomoCycle(cycle)
    this.startPomodoro(CYCLES[cycle].focus)
  }

  /** ¿El grupo descansa en el Bastión por el ciclo? (los paisajes sonoros lo respetan). */
  get pomodoroBreak(): boolean {
    return this.exp.desk.onBreak && this.scene.inBastion
  }

  private updateDesk(dt: number): void {
    if (this.inspiration.update(dt, this.settings.activityEnabled)) {
      this.refreshStats('keepRatio')
      if (this.inspiration.active) {
        this.fx.notify(t('inspire.on'), 3)
        this.fx.particles.goldenAura(this.hero.centerX, this.hero.feetY, this.hero.width, 10)
      }
    }
    if (this.breakTimer < 0) return
    this.breakTimer -= dt
    if (this.breakTimer > 0) return
    this.breakTimer = -1
    const cycle = this.exp.desk.cycle
    if (cycle === 'off' || this.pomodoro.state !== 'idle') return
    const rest = CYCLES[cycle].rest
    if (this.enterBastion(false, rest)) {
      this.exp.desk.onBreak = true
      this.toasts.push(t('desk.breakTitle'), t('desk.breakBody', { min: Math.round(rest / 60) }), 5, '#93c5fd')
      this.requestSave()
    }
  }

  /** Fin del descanso: vuelta a la aventura y siguiente foco del ciclo. */
  private endBreak(): void {
    const desk = this.exp.desk
    if (!desk.onBreak) return
    desk.onBreak = false
    if (desk.cycle !== 'off' && this.pomodoro.state === 'idle') {
      this.startPomodoro(CYCLES[desk.cycle].focus)
      this.fx.notify(t('desk.nextFocus', { min: Math.round(CYCLES[desk.cycle].focus / 60) }), 3)
    }
    this.requestSave()
  }

  private computeExpMods(leaderSlots: readonly (Item | null)[]): ExpansionMods {
    const m = newMods()
    addMods(m, runeMods(leaderSlots))
    addMods(m, relicMods(this.exp.relics.active))
    if (this.vow('purist')) m.rarityPct += VOWS.purist.rarityPct
    addMods(m, alchemyMods(this.exp.alchemy))
    if (this.inspiration.active) addMods(m, INSPIRATION.mods)
    addMods(m, bookTwoMods(this.exp.book2))
    m.xpPct += codexXpPct(this.exp.codex, this.expedition.state.activeRegion)
    return m
  }

  // ---------- Charlas del trío ----------

  private updateBanter(dt: number): void {
    if (this.banter) {
      this.banter.left -= dt
      if (this.banter.left <= 0) this.banter = null
      return
    }
    if (!this.settings.banterOn || this.scene.inBastion) return
    this.banterTimer -= dt
    // Un Mítico/Celestial recién equipado se comenta pronto (a los 3 s).
    if (this.banterMythic && this.banterTimer > 3) this.banterTimer = 3
    if (this.banterTimer > 0) return
    this.banterTimer = nextBanterGap(this.rng)
    const streak = this.streak.state.currentStreak
    this.banter = pickBanter(
      {
        biome: this.expedition.region.biomeId,
        weather: this.weather.active,
        hour: new Date(this.now()).getHours(),
        streakDays: streak,
        mythicEquipped: this.banterMythic,
      },
      1 + this.companions.length,
      this.rng,
    )
    this.banterMythic = false
  }

  /** Debug / prueba: fuerza una charla ya. */
  forceBanter(): void {
    this.banter = null
    this.banterTimer = 0
  }

  // ---------- Códice de Fray Ondo ----------

  private rollCodex(kind: 'elite' | 'boss'): void {
    const region = this.expedition.state.activeRegion
    const page = rollCodexPage(this.exp.codex, region, kind, this.rng)
    if (!page) return
    this.toasts.push(t('codex.pageFound'), t(pageTitleKey(page)), 5, '#fde68a')
    this.fx.events.push({ type: 'loot', rarity: 'rare' })
    this.refreshStats('keepRatio')
    this.requestSave()
  }

  // ---------- Libro Segundo ----------

  get bookTwoSealed(): boolean {
    return this.expedition.state.regions.void_throne.sealObtained
  }

  get canChooseBookTwo(): boolean {
    return canChooseBookTwo(this.exp.book2, this.bookTwoSealed, this.progress.ascension.ascensions)
  }

  chooseBookTwo(choice: BookTwoChoice): boolean {
    if (!this.canChooseBookTwo) return false
    chooseBookTwo(this.exp.book2, choice, this.progress.ascension.ascensions)
    this.toasts.push(t(titleKey(choice)), t(epilogueKey(choice)), 7, '#c084fc')
    this.refreshStats('keepRatio')
    this.requestSave()
    return true
  }

  private onReaction(kind: ReactionId): void {
    this.exp.reactions[kind]++
    if (kind === 'overload' && !this.ultimate.casting) {
      this.ultimate.energy = Math.min(ULTIMATE.max, this.ultimate.energy + REACTIONS.overload.energy)
    }
    this.fx.bus.emit({ type: 'reaction_triggered', reaction: kind })
  }

  /** Runa por Élite/Jefe derrotado (va al saco, con texto flotante). */
  private rollRune(kind: 'elite' | 'boss', x: number, top: number): void {
    const r = rollRuneDrop(this.rng, kind, this.lootLuck)
    if (!r) return
    this.grantRune(r, x, top)
  }

  grantRune(r: RuneId, x = this.hero.centerX, top = this.hero.feetY - this.hero.height): void {
    addRune(this.exp.runes, r)
    this.fx.text(runeName(r), x, top - 50, 'loot', '#c4b5fd')
    this.fx.particles.puff(x, top - 10, RUNE_DROP_COLORS, 6, 8)
    this.fx.events.push({ type: 'loot', rarity: 'rare' })
  }

  /** Tarifa de la Herrería por engarzar o extraer. */
  get runeFee(): number {
    return Math.round(runeFee(this.progress.wave) * this.forgeCostMult)
  }

  /** Engarza una runa del saco en la ranura de un objeto (bóveda o equipado). */
  socketRune(instanceId: string, index: number, id: RuneId): SocketResult {
    const item = findItem(this.progress.inventory, instanceId)
    if (!item) return 'slot'
    const fee = this.runeFee
    if (this.progress.gold < fee) return 'gold'
    const r = socketRune(this.exp.runes, item, index, id)
    if (r !== 'ok') return r
    this.progress.gold -= fee
    this.fx.bus.emit({ type: 'forge_used', kind: 'socket' })
    this.refreshStats('keepRatio')
    this.requestSave()
    return 'ok'
  }

  /** Extrae una runa (vuelve al saco intacta). */
  unsocketRune(instanceId: string, index: number): SocketResult {
    const item = findItem(this.progress.inventory, instanceId)
    if (!item) return 'slot'
    const fee = this.runeFee
    if (this.progress.gold < fee) return 'gold'
    const r = unsocketRune(this.exp.runes, item, index)
    if (r !== 'ok') return r
    this.progress.gold -= fee
    this.refreshStats('keepRatio')
    this.requestSave()
    return 'ok'
  }

  /** Antes de Ascender: lo que no se conserva devuelve sus runas al saco. */
  private reclaimRunesOnAscend(): void {
    const inv = this.progress.inventory
    const keep = (w: Item): boolean => w.locked || w.rarity === 'legendary' || w.rarity === 'mythic' || w.rarity === 'celestial'
    for (const it of allEquipped(inv)) if (it && !keep(it)) reclaimRunes(this.exp.runes, it)
    for (const it of inv.items) if (!keep(it)) reclaimRunes(this.exp.runes, it)
  }

  /** Ofrece 3 Reliquias (una vez por expedición, tras la oleada 2 de un Nv.3+). */
  private offerRelics(): void {
    const r = this.exp.relics
    if (r.offered) return
    r.offered = true
    r.offer = rollOffer(this.rng)
    r.offerTime = 0
    this.fx.events.push({ type: 'relicOffer' })
    this.toasts.push(t('relic.offerTitle'), t('relic.offerBody'), 4, '#fde68a')
    if (this.settings.autoRelic) this.autoPickRelic()
  }

  /** El jugador elige una Reliquia de la oferta. */
  chooseRelic(id: RelicId): boolean {
    const r = this.exp.relics
    if (!r.offer.includes(id)) return false
    r.active = id
    r.offer = []
    this.refreshStats('keepRatio')
    this.applyStageShield()
    this.toasts.push(t('relic.chosen'), relicName(id), 3, RELICS.color[id])
    this.fx.particles.goldenAura(this.hero.centerX, this.hero.feetY, this.hero.width, 8)
    this.requestSave()
    return true
  }

  private autoPickRelic(): void {
    const r = this.exp.relics
    const best = bestRelic(r.offer, {
      powerRatio: this.heroPower / Math.max(1, this.recommendedPower(this.expedition.state.activeRegion, this.expedition.tier)),
      hpRatio: this.hero.hp / Math.max(1, this.hero.maxHp),
      energyRatio: this.ultimate.energy / ULTIMATE.max,
    })
    if (best) this.chooseRelic(best)
  }

  /** Elección automática si el jugador está inactivo 12 s (sin detener la expedición). */
  private updateRelics(dt: number): void {
    const r = this.exp.relics
    if (r.offer.length === 0 || this.backgrounded) return
    r.offerTime += dt
    if (r.offerTime >= RELICS.autoSeconds && this.camp.idleSeconds >= RELICS.autoSeconds) this.autoPickRelic()
  }

  /** Fin o reinicio de la expedición: la Reliquia temporal se pierde. */
  private clearRelics(): void {
    const r = this.exp.relics
    const had = r.active !== null
    r.active = null
    r.offer = []
    r.offered = false
    r.offerTime = 0
    if (had) this.refreshStats('keepRatio')
  }

  /** Muro Vivo: escudo del 20 % de la vida al entrar en cada tramo. */
  private applyStageShield(): void {
    const pct = this.expMods.stageShieldPct
    if (pct > 0 && !this.hero.dead) this.hero.shield = Math.max(this.hero.shield, Math.round(this.hero.maxHp * pct))
  }

  // ---------- Crónica del Reino ----------

  /** Avisa (una sola vez) de los actos de la trama recién desbloqueados. */
  announceStory(): void {
    const fresh = this.story.takeNewlyUnlocked(this.expedition.state)
    if (fresh.length === 0) return
    for (const act of fresh) this.fx.bus.emit({ type: 'story_act_unlocked', act: act.id })
    const first = fresh[0]
    // Guardados con progreso previo: un solo aviso en vez de una ráfaga.
    if (fresh.length === 1 && first) this.toasts.push(t('gw.newAct'), t('gw.newActBody', { title: first.title }), 6, '#fde68a')
    else this.toasts.push(t('gw.chronicle'), t('gw.actsToRead', { n: fresh.length }), 6, '#fde68a')
    this.requestSave()
  }

  /** Actos visibles en la Crónica con su estado. */
  storyActs(): Array<{ act: StoryAct; unlocked: boolean; read: boolean }> {
    return ACTS.map((act) => ({ act, unlocked: this.story.isUnlocked(act, this.expedition.state), read: this.story.isRead(act.id) }))
  }

  /** El jugador terminó de leer un acto. */
  readStoryAct(id: string): void {
    if (!this.story.markRead(id)) return
    this.fx.bus.emit({ type: 'story_act_read', act: id })
    this.requestSave()
  }

  /** Actos desbloqueados sin leer (aviso en el botón Menú y la pestaña Progreso). */
  get storyUnread(): number {
    return this.story.unreadCount(this.expedition.state)
  }

  /** Abre las regiones cuyas condiciones ya se cumplen (nivel, Sellos, expediciones). */
  private checkRegionUnlocks(): void {
    for (const id of this.expedition.refreshUnlocks(this.progress.level)) {
      this.toasts.push(t('gw.newRegion'), REGIONS[id].name)
      this.fx.bus.emit({ type: 'region_unlocked', region: id })
    }
  }

  private gainXp(amount: number): void {
    const p = this.progress
    p.xp += amount
    const fromLevel = p.level
    let leveled = false
    while (p.xp >= xpToNextLevel(p.level)) {
      p.xp -= xpToNextLevel(p.level)
      p.level++
      leveled = true
    }
    if (!leveled) return
    this.announceSkills(fromLevel, p.level)
    // Subir de nivel: más HP y ataque (+15% por nivel), curación completa y estandarte dorado.
    this.refreshStats('full')
    const h = this.hero
    if (h.dead) h.revive()
    this.fx.text(t('gw.levelUp', { level: p.level }), h.centerX, h.feetY - h.height - 20, 'levelUp')
    this.fx.particles.goldenAura(h.centerX, h.feetY, h.width + 8)
    this.fx.events.push({ type: 'levelUp', level: p.level })
    this.fx.bus.emit({ type: 'level_up', level: p.level })
    const milestone = p.level % LEVEL_MILESTONE_EVERY === 0
    this.levelBanner = {
      title: t('gw.levelBanner', { level: p.level }),
      subtitle: milestone ? t('gw.levelMilestone') : t('gw.levelRestored'),
      time: 0,
    }
    // Cofre de Hito cada 5 niveles: mínimo Raro (Épico en múltiplos de 10).
    if (milestone) {
      const g = this.items.grantGuaranteed(this.dropContext(), p.level % 10 === 0 ? 'epic' : 'rare')
      this.presentDrop(g, h.centerX + 20, h.feetY - h.height, false)
      this.toasts.push(t('gw.milestoneChest', { level: p.level }), `${itemName(g.item)} (${RARITIES[g.item.rarity].label})`)
    }
    this.checkRegionUnlocks()
  }

  private dropContext(chanceMult = 1): DropContext {
    return {
      ...this.lootContext(),
      luck: this.lootLuck * (1 + this.expMods.rarityPct),
      chanceMult: chanceMult * (1 + this.equipBonuses.dropPercent) * (1 + petModifiers(this.progress.pets).lootPct) * (1 + this.expMods.dropPct),
    }
  }

  /**
   * Botín físico: suelta los objetos pendientes en cuanto se ve la expedición (no en el Bastión),
   * los hace rebotar, manda a la mascota a por ellos y los recoge solos a los 4.5 s.
   */
  private updateDrops(dt: number): void {
    const drops = this.fx.drops
    if (this.pendingVisualDrops.length > 0 && this.scene.blend === 0) {
      for (let i = 0; i < this.pendingVisualDrops.length; i++) {
        const d = this.pendingVisualDrops[i]
        if (!d) continue
        const x = Math.min(this.width - 12, Math.max(12, d.x))
        drops.spawn(x, Math.min(this.feetY - 6, d.top), this.feetY - 1, d.rarity, d.color, i % 2 === 0 ? 1 : -1)
      }
      this.pendingVisualDrops.length = 0
    }
    const auto = drops.update(dt)
    if (auto > 0) this.fx.events.push({ type: 'dropCollected' })
    const pet = this.pet
    if (!pet) return
    let target = -1
    for (let i = 0; i < drops.slots.length; i++) {
      const d = drops.slots[i]
      if (d && d.fetching && d.active && d.collected < 0) target = i
    }
    if (target < 0) {
      for (let i = 0; i < drops.slots.length; i++) {
        const d = drops.slots[i]
        if (d && drops.landed(d)) {
          d.fetching = true
          target = i
          break
        }
      }
    }
    const t = drops.slots[target]
    if (!t || target < 0) {
      pet.fetchX = null
      return
    }
    pet.fetchX = t.x
    if (Math.abs(pet.centerX - t.x) < 6) {
      pet.fetchX = null
      this.collectDrop(target)
      pet.use()
    }
  }

  /** Recoge un objeto del suelo (clic o mascota): brillo y sonido; el objeto ya estaba en la bóveda. */
  private collectDrop(i: number): void {
    const d = this.fx.drops.slots[i]
    if (!d || !this.fx.drops.collect(i)) return
    this.fx.particles.puff(d.x, d.y - 4, [d.color, '#ffffff', '#fde68a'], 8, 6)
    this.fx.events.push({ type: 'dropCollected' })
  }

  private rollLoot(source: DropSource, x: number, top: number, chanceMult = 1): void {
    const granted = this.items.rollCombatDrop(source, this.dropContext(chanceMult))
    if (granted) this.presentDrop(granted, x, top, source !== 'treasure' && source !== 'merchant')
  }

  /**
   * Feedback de un objeto obtenido: texto, sonido, haz de luz (Épico+), toast con número de serie
   * (Legendario/Mítico) y eventos de dominio.
   */
  private presentDrop(g: GrantedItem, x: number, top: number, countsForQuests: boolean): void {
    const item = g.item
    noteLoot(this.exp.dayLog, itemName(item), item.rarity)
    this.fx.bus.emit({ type: 'weapon_looted', rarity: item.rarity })
    if (countsForQuests) this.fx.bus.emit({ type: 'item_looted', rarity: item.rarity })
    const color = RARITIES[item.rarity].color
    this.fx.text(t('gw.exclaim', { text: itemName(item) }), x, top - 40, 'loot', color)
    const rank = rarityIndex(item.rarity)
    if (rank >= rarityIndex('epic')) {
      this.fx.beam(x, color)
      // Botín físico: el objeto (ya guardado en la bóveda) cae al suelo para recogerlo.
      if (this.pendingVisualDrops.length < GAME_FEEL.maxDrops) this.pendingVisualDrops.push({ x, top, rarity: item.rarity, color })
    }
    if (item.rarity === 'celestial') {
      // Celestial: doble haz, lluvia de estrellas y temblor de cámara.
      this.fx.beam(x - 12, '#a78bfa')
      this.fx.particles.goldenAura(x, this.feetY, 60, 24)
      this.fx.shake.shakeCustom(4, 0.5)
    }
    if (rank >= rarityIndex('legendary')) {
      this.fx.events.push({ type: 'rareDrop', rarity: item.rarity })
      const serial = item.serial !== undefined ? ` · ${formatSerial(item.serial)}` : ''
      this.toasts.push(`✦ ${RARITIES[item.rarity].label}${serial}`, itemName(item), 5, color)
    } else {
      this.fx.events.push({ type: 'loot', rarity: item.rarity })
    }
    if (!g.stored.added) {
      this.addGold(g.stored.soldFor)
      this.fx.text(t('gw.vaultFull', { gold: g.stored.soldFor }), x, top - 54, 'info')
    }
  }

  /** Cota del Eclipse: escudo absorbente al empezar cada tramo. */
  private refillEclipseShield(): void {
    if (this.hasPassive('eclipseShield')) this.hero.shield = Math.round(this.stats.maxHp * MYTHIC_TUNING.eclipseShield.hpRatio)
  }

  /** Aura de partículas del equipo Legendario/Mítico alrededor del héroe. */
  private updateAura(dt: number): void {
    const aura = this.equipBonuses.aura
    if (!aura || this.scene.inBastion || this.hero.dead) return
    this.auraTimer -= dt
    if (this.auraTimer > 0) return
    this.auraTimer = 0.22
    const h = this.hero
    this.fx.particles.puff(h.centerX, h.feetY - h.height * 0.45, aura, 2, h.width * 0.7)
  }

  /** Aura "Llama del Veterano" (Cofre de Racha del día 30): chispas cálidas a los pies del héroe. */
  private updateVeteranFlame(dt: number): void {
    if (!this.streak.state.veteranFlame || this.scene.inBastion || this.hero.dead) return
    this.flameTimer -= dt
    if (this.flameTimer > 0) return
    this.flameTimer = 0.5
    const h = this.hero
    this.fx.particles.puff(h.centerX, h.feetY - 2, VETERAN_FLAME, 1, h.width * 0.5)
  }

  // ---------- Pruebas de botín ----------

  /** Debug: entrega un Mítico al azar (haz de luz, toast, aura y candado al instante). */
  debugMythicDrop(): void {
    const g = this.items.grantGuaranteed(this.dropContext(), 'mythic')
    const h = this.hero
    this.presentDrop(g, h.centerX + 40, h.feetY - h.height, false)
    this.requestSave()
  }

  /** Debug: simula comprar en el Mercado un arma Legendaria de nivel 40 (rinde según tu nivel). */
  /** Depuración: +1 nivel de Maestría a la clase actual. */
  debugMastery(): void {
    const e = this.progress.mastery[this.progress.classId]
    this.gainMastery(Math.max(1, masteryNeedFor(e.level) - e.xp), this.hero.centerX, this.hero.feetY - this.hero.height)
    this.requestSave()
  }

  debugBuyMarketItem(): void {
    const item = generateItem(this.rng, 'weapon', 40, 'legendary', this.now(), undefined, CLASS_WEAPON_KIND[this.progress.classId])
    const g = this.items.receiveMarketItem(item)
    const h = this.hero
    this.presentDrop(g, h.centerX + 40, h.feetY - h.height, false)
    this.requestSave()
  }

  /** Debug: entrega un Celestial al azar (super legendario con dos pasivas). */
  debugCelestialDrop(): void {
    const g = this.items.grantGuaranteed(this.dropContext(), 'celestial')
    const h = this.hero
    this.presentDrop(g, h.centerX + 40, h.feetY - h.height, false)
    this.requestSave()
  }

  /** Debug: 10 tiradas de jefe (100% de drop) para ver la pirámide de rarezas. */
  debugTenDrops(): void {
    const h = this.hero
    for (let i = 0; i < 10; i++) {
      const g = this.items.rollCombatDrop('boss', this.dropContext())
      if (g) this.presentDrop(g, h.centerX + 30 + i * 6, h.feetY - h.height, false)
    }
    this.requestSave()
  }

}

