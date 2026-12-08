import { t } from '../../i18n'
import { DAILY_QUESTS } from '../config'
import type { DomainEvent, GameEventBus } from '../events/GameEventBus'
import type { Rng } from '../types'
import { dayKey } from './ProductivityStats'

/**
 * Tablón de Contratos: 3 misiones diarias (1 por categoría) por día local YYYY-MM-DD.
 * Lógica pura: escucha el GameEventBus y la ticka GameWorld; nunca toca DOM, audio ni storage.
 */

export type QuestCategory = 'combat' | 'guild' | 'focus'

export type QuestId =
  | 'hunt'
  | 'bosses'
  | 'crits'
  | 'expeditions'
  | 'crisis'
  | 'ultimates'
  | 'manual'
  | 'smith'
  | 'loot'
  | 'pomodoro'
  | 'workday'
  | 'guard'

/** Cómo se muestra el progreso: unidades enteras o tiempo (segundos → minutos). */
export type QuestUnit = 'count' | 'seconds'

export interface QuestDef {
  id: QuestId
  category: QuestCategory
  title: string
  description: string
  target: number
  unit: QuestUnit
  /** Oro ≈ N enemigos normales de la oleada actual. */
  goldEnemies: number
  /** XP = fracción del xpToNextLevel actual. */
  xpRatio: number
}

export const QUEST_DEFS: Readonly<Record<QuestId, QuestDef>> = {
  // ---- Combate ----
  hunt: { id: 'hunt', category: 'combat', get title() { return t('quest.hunt.title') }, get description() { return t('quest.hunt.description') }, target: 30, unit: 'count', goldEnemies: 14, xpRatio: 0.09 },
  bosses: { id: 'bosses', category: 'combat', get title() { return t('quest.bosses.title') }, get description() { return t('quest.bosses.description') }, target: 2, unit: 'count', goldEnemies: 18, xpRatio: 0.12 },
  crits: { id: 'crits', category: 'combat', get title() { return t('quest.crits.title') }, get description() { return t('quest.crits.description') }, target: 25, unit: 'count', goldEnemies: 13, xpRatio: 0.08 },
  expeditions: { id: 'expeditions', category: 'combat', get title() { return t('quest.expeditions.title') }, get description() { return t('quest.expeditions.description') }, target: 2, unit: 'count', goldEnemies: 16, xpRatio: 0.1 },
  crisis: { id: 'crisis', category: 'combat', get title() { return t('quest.crisis.title') }, get description() { return t('quest.crisis.description') }, target: 1, unit: 'count', goldEnemies: 17, xpRatio: 0.11 },
  // ---- Habilidad y Gremio ----
  ultimates: { id: 'ultimates', category: 'guild', get title() { return t('quest.ultimates.title') }, get description() { return t('quest.ultimates.description') }, target: 3, unit: 'count', goldEnemies: 14, xpRatio: 0.1 },
  manual: { id: 'manual', category: 'guild', get title() { return t('quest.manual.title') }, get description() { return t('quest.manual.description') }, target: 15, unit: 'count', goldEnemies: 12, xpRatio: 0.08 },
  smith: { id: 'smith', category: 'guild', get title() { return t('quest.smith.title') }, get description() { return t('quest.smith.description') }, target: 3, unit: 'count', goldEnemies: 15, xpRatio: 0.09 },
  loot: { id: 'loot', category: 'guild', get title() { return t('quest.loot.title') }, get description() { return t('quest.loot.description') }, target: 4, unit: 'count', goldEnemies: 15, xpRatio: 0.1 },
  // ---- Productividad / Constancia ----
  pomodoro: { id: 'pomodoro', category: 'focus', get title() { return t('quest.pomodoro.title') }, get description() { return t('quest.pomodoro.description') }, target: 1, unit: 'count', goldEnemies: 18, xpRatio: 0.12 },
  workday: { id: 'workday', category: 'focus', get title() { return t('quest.workday.title') }, get description() { return t('quest.workday.description') }, target: 300, unit: 'count', goldEnemies: 15, xpRatio: 0.1 },
  guard: { id: 'guard', category: 'focus', get title() { return t('quest.guard.title') }, get description() { return t('quest.guard.description') }, target: 15 * 60, unit: 'seconds', goldEnemies: 16, xpRatio: 0.11 },
}

export const QUEST_CATEGORIES: readonly QuestCategory[] = ['combat', 'guild', 'focus']

export const QUESTS_BY_CATEGORY: Readonly<Record<QuestCategory, readonly QuestId[]>> = {
  combat: ['hunt', 'bosses', 'crits', 'expeditions', 'crisis'],
  guild: ['ultimates', 'manual', 'smith', 'loot'],
  focus: ['pomodoro', 'workday', 'guard'],
}

export function isQuestId(v: unknown): v is QuestId {
  return typeof v === 'string' && v in QUEST_DEFS
}

export interface ActiveQuest {
  id: QuestId
  progress: number
  completed: boolean
  claimed: boolean
}

export interface DailyQuestState {
  /** Día local (YYYY-MM-DD) de las misiones activas. '' = aún sin generar. */
  date: string
  quests: ActiveQuest[]
  rerollUsedToday: boolean
  guildChestClaimed: boolean
  /** Históricos para logros. */
  lifetimeCompleted: number
  chestsOpened: number
}

export function newDailyQuestState(): DailyQuestState {
  return { date: '', quests: [], rerollUsedToday: false, guildChestClaimed: false, lifetimeCompleted: 0, chestsOpened: 0 }
}

/** Rarezas del Cofre del Gremio (mínimo Raro). */
export type ChestRarity = 'rare' | 'epic' | 'legendary' | 'mythic'

export interface QuestReward {
  gold: number
  xp: number
}

/** Contexto de recompensas (lo aporta GameWorld al reclamar o al mostrar la vista previa). */
export interface RewardContext {
  /** Oro medio de un enemigo normal de la oleada actual (ya escalado). */
  enemyGold: number
  xpToNext: number
}

export function questReward(def: QuestDef, ctx: RewardContext): QuestReward {
  return {
    gold: Math.max(1, Math.round(ctx.enemyGold * def.goldEnemies)),
    xp: Math.max(1, Math.round(ctx.xpToNext * def.xpRatio)),
  }
}

/** Tirada de la tabla mejorada del Cofre del Gremio: 64.8% Raro, 30% Épico, 5% Legendario, 0.2% Mítico. */
export function rollChestRarity(rng: Rng): ChestRarity {
  const table = DAILY_QUESTS.chestTable
  const total = table.rare + table.epic + table.legendary + table.mythic
  let roll = rng() * total
  for (const r of ['mythic', 'legendary', 'epic', 'rare'] as const) {
    roll -= table[r]
    if (roll < 0) return r
  }
  return 'rare'
}

export interface QuestTickInput {
  /** El tracker de actividad está activado (si no, "Jornada" cuenta minutos activos). */
  trackerEnabled: boolean
  /** El héroe está combatiendo (no en la Fogata del Viajero). */
  fighting: boolean
}

export class DailyQuestSystem {
  /** Se avisa cuando una misión llega al 100% (toast + sonido fuera de src/game). */
  onCompleted: ((def: QuestDef) => void) | null = null
  private checkTimer = 0

  constructor(
    public state: DailyQuestState,
    private readonly rng: Rng,
    private readonly now: () => number,
    private readonly bus: GameEventBus,
  ) {}

  attach(): void {
    this.bus.onAny((e) => this.onEvent(e))
  }

  get quests(): readonly ActiveQuest[] {
    return this.state.quests
  }

  get completedCount(): number {
    return this.state.quests.filter((q) => q.claimed).length
  }

  /** Hay algo que reclamar (misión al 100% o cofre 3/3 listo): punto dorado del HUD. */
  get hasClaimable(): boolean {
    return this.state.quests.some((q) => q.completed && !q.claimed) || this.chestReady
  }

  get chestReady(): boolean {
    const qs = this.state.quests
    return qs.length === 3 && qs.every((q) => q.claimed) && !this.state.guildChestClaimed
  }

  get canReroll(): boolean {
    return !this.state.rerollUsedToday
  }

  /**
   * Genera las misiones si cambió el día local. Protección anti-retroceso: si el reloj marca un día
   * ANTERIOR al guardado, se conservan las misiones actuales (no se regalan contratos nuevos).
   * Devuelve true si rotó.
   */
  ensureToday(): boolean {
    const today = dayKey(this.now())
    if (this.state.date !== '' && today <= this.state.date) return false
    this.rotate(today)
    return true
  }

  /** Nuevo día: 1 misión aleatoria de cada categoría. */
  rotate(date = dayKey(this.now())): void {
    const s = this.state
    s.date = date
    s.rerollUsedToday = false
    s.guildChestClaimed = false
    s.quests = QUEST_CATEGORIES.map((cat) => this.freshQuest(this.pick(QUESTS_BY_CATEGORY[cat], null)))
  }

  /** Cambia 1 misión no completada por otra distinta de su categoría (1 vez al día, gratis). */
  rerollQuest(id: QuestId): boolean {
    const s = this.state
    if (s.rerollUsedToday) return false
    const idx = s.quests.findIndex((q) => q.id === id)
    const q = s.quests[idx]
    if (!q || q.completed) return false
    const def = QUEST_DEFS[id]
    s.quests[idx] = this.freshQuest(this.pick(QUESTS_BY_CATEGORY[def.category], id))
    s.rerollUsedToday = true
    return true
  }

  /** Marca la misión como reclamada. El llamador entrega la recompensa. */
  claim(id: QuestId): QuestDef | null {
    const q = this.state.quests.find((x) => x.id === id)
    if (!q || !q.completed || q.claimed) return null
    q.claimed = true
    this.bus.emit({ type: 'daily_quest_claimed', quest: id })
    return QUEST_DEFS[id]
  }

  /** Abre el Cofre del Gremio (3/3). Devuelve la rareza o null si no está disponible. */
  openChest(): ChestRarity | null {
    if (!this.chestReady) return null
    this.state.guildChestClaimed = true
    this.state.chestsOpened++
    const rarity = rollChestRarity(this.rng)
    this.bus.emit({ type: 'daily_chest_claimed', rarity })
    return rarity
  }

  /** Debug: completa la primera misión pendiente. */
  completeOne(): boolean {
    const q = this.state.quests.find((x) => !x.completed)
    if (!q) return false
    this.advance(q, QUEST_DEFS[q.id].target)
    return true
  }

  /** Avanza las misiones por tiempo y revisa el cambio de día (1 vez por segundo). */
  update(dt: number, input: QuestTickInput): void {
    if (input.fighting) this.add('guard', dt)
    // Sin tracker: "Jornada Productiva" = 10 min de juego activo (300 puntos en 600 s).
    if (!input.trackerEnabled) this.add('workday', dt * (DAILY_QUESTS.workdayTarget / DAILY_QUESTS.workdayFallbackSeconds))
    this.checkTimer -= dt
    if (this.checkTimer <= 0) {
      this.checkTimer = 1
      this.ensureToday()
    }
  }

  private onEvent(e: DomainEvent): void {
    switch (e.type) {
      case 'enemy_killed':
        return this.add('hunt', 1)
      case 'boss_killed':
        return this.add('bosses', 1)
      case 'pomodoro_completed':
        return this.add('pomodoro', 1)
      case 'crit_hit':
        return this.add('crits', 1)
      case 'expedition_completed':
        this.add('expeditions', 1)
        if (e.crisis) this.add('crisis', 1)
        return
      case 'ultimate_cast':
        return this.add('ultimates', 1)
      case 'manual_click_attack':
        return this.add('manual', 1)
      case 'forge_used':
        return this.add('smith', QUEST_DEFS.smith.target)
      case 'upgrade_purchased':
        return this.add('smith', 1)
      case 'item_looted':
        return this.add('loot', 1)
      case 'activity_pulse':
        return this.add('workday', 1)
      default:
        return
    }
  }

  private add(id: QuestId, amount: number): void {
    const q = this.state.quests.find((x) => x.id === id)
    if (q) this.advance(q, amount)
  }

  private advance(q: ActiveQuest, amount: number): void {
    if (q.completed) return
    const def = QUEST_DEFS[q.id]
    q.progress = Math.min(def.target, q.progress + amount)
    if (q.progress >= def.target) {
      q.completed = true
      this.state.lifetimeCompleted++
      this.bus.emit({ type: 'daily_quest_completed', quest: q.id })
      this.onCompleted?.(def)
    }
  }

  private freshQuest(id: QuestId): ActiveQuest {
    return { id, progress: 0, completed: false, claimed: false }
  }

  private pick(list: readonly QuestId[], exclude: QuestId | null): QuestId {
    const pool = list.filter((id) => id !== exclude)
    return pool[Math.floor(this.rng() * pool.length)] ?? pool[0] ?? list[0] ?? 'hunt'
  }
}

/** Texto de progreso: "18/30" o "7/15 min". */
export function formatQuestProgress(q: ActiveQuest): string {
  const def = QUEST_DEFS[q.id]
  if (def.unit === 'seconds') return `${Math.floor(q.progress / 60)}/${Math.round(def.target / 60)} min`
  return `${Math.floor(q.progress)}/${def.target}`
}

/** Normaliza el estado guardado (v5) o crea uno vacío para guardados v4 y anteriores. */
export function parseDailyQuests(raw: unknown): DailyQuestState {
  const out = newDailyQuestState()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out
  const o = raw as Record<string, unknown>
  const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)
  if (typeof o['date'] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o['date'])) out.date = o['date']
  out.rerollUsedToday = o['rerollUsedToday'] === true
  out.guildChestClaimed = o['guildChestClaimed'] === true
  out.lifetimeCompleted = Math.floor(nonNeg(o['lifetimeCompleted']))
  out.chestsOpened = Math.floor(nonNeg(o['chestsOpened']))
  const list = Array.isArray(o['quests']) ? o['quests'] : []
  const seen = new Set<QuestCategory>()
  for (const item of list) {
    if (typeof item !== 'object' || item === null) continue
    const q = item as Record<string, unknown>
    // v5: "Avance de Campaña" contaba oleadas; ahora cuenta expediciones (se conserva el día).
    const id = q['id'] === 'waves' ? 'expeditions' : q['id']
    if (!isQuestId(id)) continue
    const def = QUEST_DEFS[id]
    if (seen.has(def.category)) continue
    seen.add(def.category)
    const progress = Math.min(def.target, nonNeg(q['progress']))
    const completed = q['completed'] === true || progress >= def.target
    out.quests.push({ id, progress, completed, claimed: completed && q['claimed'] === true })
  }
  // Datos incompletos o corruptos: se regeneran en el próximo ensureToday().
  if (out.quests.length !== 3) {
    out.date = ''
    out.quests = []
  }
  return out
}
