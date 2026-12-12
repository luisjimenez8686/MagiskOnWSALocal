import { t } from '../../i18n'
import type { DomainEvent, DomainEventType, GameEventBus } from '../events/GameEventBus'
import { PET_IDS } from '../entities/PetSystem'
import type { PlayerProgress } from '../Progress'
import type { BestiarySystem } from './BestiarySystem'
import type { DailyQuestState } from './DailyQuestSystem'
import type { ExpeditionState } from '../world/ExpeditionSystem'
import { BUILDING_IDS, MAX_BUILDING_LEVEL, type BastionState } from '../bastion/BastionSystem'
import type { Counters } from './ProductivityStats'
import { BOOK_ONE_REGIONS, CLASSIC_REGIONS } from '../world/RegionRegistry'
import { BOOK_ONE } from '../story/StoryCampaign'

/** Lo que los logros pueden consultar (solo lectura). */
export interface AchievementContext {
  progress: PlayerProgress
  totals: Counters
  bestiary: BestiarySystem
  quests: DailyQuestState
  expeditions: ExpeditionState
  bastion: BastionState
  /** Guardia Dominical activa ahora mismo. */
  sundayActive: boolean
  /** Actos de la Crónica leídos. */
  storyRead: readonly string[]
}

/** Mejor nivel de expedición superado en cualquier región (histórico). */
const bestTier = (c: AchievementContext): number =>
  Math.max(...Object.values(c.expeditions.regions).map((r) => r.bestTierEver))

export interface AchievementDef {
  id: string
  name: string
  description: string
  /** Eventos que provocan la comprobación. */
  on: readonly DomainEventType[]
  check(ctx: AchievementContext, event: DomainEvent): boolean
}

const kills = (n: number) => (c: AchievementContext): boolean => c.totals.kills >= n

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first_blood', get name() { return t('ach.first_blood.name') }, get description() { return t('ach.first_blood.description') }, on: ['enemy_killed'], check: kills(1) },
  { id: 'hunter_100', get name() { return t('ach.hunter_100.name') }, get description() { return t('ach.hunter_100.description') }, on: ['enemy_killed'], check: kills(100) },
  { id: 'hunter_1000', get name() { return t('ach.hunter_1000.name') }, get description() { return t('ach.hunter_1000.description') }, on: ['enemy_killed'], check: kills(1000) },
  { id: 'boss_1', get name() { return t('ach.boss_1.name') }, get description() { return t('ach.boss_1.description') }, on: ['boss_killed'], check: (c) => c.totals.bosses >= 1 },
  { id: 'boss_25', get name() { return t('ach.boss_25.name') }, get description() { return t('ach.boss_25.description') }, on: ['boss_killed'], check: (c) => c.totals.bosses >= 25 },
  // Los IDs se conservan (logros ya desbloqueados en guardados antiguos siguen valiendo).
  { id: 'wave_10', get name() { return t('ach.wave_10.name') }, get description() { return t('ach.wave_10.description') }, on: ['expedition_completed'], check: (c) => bestTier(c) >= 2 },
  { id: 'wave_25', get name() { return t('ach.wave_25.name') }, get description() { return t('ach.wave_25.description') }, on: ['expedition_completed'], check: (c) => bestTier(c) >= 5 },
  { id: 'wave_50', get name() { return t('ach.wave_50.name') }, get description() { return t('ach.wave_50.description') }, on: ['expedition_completed'], check: (c) => bestTier(c) >= 10 },
  { id: 'seals_4', get name() { return t('ach.seals_4.name') }, get description() { return t('ach.seals_4.description') }, on: ['seal_obtained'], check: (c) => CLASSIC_REGIONS.every((id) => c.expeditions.regions[id].sealObtained) },
  { id: 'seals_6', get name() { return t('ach.seals_6.name') }, get description() { return t('ach.seals_6.description') }, on: ['seal_obtained'], check: (c) => BOOK_ONE_REGIONS.every((id) => c.expeditions.regions[id].sealObtained) },
  { id: 'chronicle', get name() { return t('ach.chronicle.name') }, get description() { return t('ach.chronicle.description') }, on: ['story_act_read'], check: (c) => BOOK_ONE.every((id) => c.storyRead.includes(id)) },
  { id: 'level_10', get name() { return t('ach.level_10.name') }, get description() { return t('ach.level_10.description') }, on: ['level_up'], check: (c) => c.progress.level >= 10 },
  { id: 'level_25', get name() { return t('ach.level_25.name') }, get description() { return t('ach.level_25.description') }, on: ['level_up'], check: (c) => c.progress.level >= 25 },
  { id: 'gold_1k', get name() { return t('ach.gold_1k.name') }, get description() { return t('ach.gold_1k.description') }, on: ['gold_changed'], check: (c) => c.progress.gold >= 1000 },
  { id: 'gold_100k', get name() { return t('ach.gold_100k.name') }, get description() { return t('ach.gold_100k.description') }, on: ['gold_changed'], check: (c) => c.progress.gold >= 100_000 },
  { id: 'crit_100', get name() { return t('ach.crit_100.name') }, get description() { return t('ach.crit_100.description') }, on: ['crit_hit'], check: (c) => c.totals.crits >= 100 },
  { id: 'pomodoro_1', get name() { return t('ach.pomodoro_1.name') }, get description() { return t('ach.pomodoro_1.description') }, on: ['pomodoro_completed'], check: (c) => c.totals.pomodoros >= 1 },
  { id: 'pomodoro_10', get name() { return t('ach.pomodoro_10.name') }, get description() { return t('ach.pomodoro_10.description') }, on: ['pomodoro_completed'], check: (c) => c.totals.pomodoros >= 10 },
  { id: 'legendary', get name() { return t('ach.legendary.name') }, get description() { return t('ach.legendary.description') }, on: ['weapon_looted'], check: (_c, e) => e.type === 'weapon_looted' && e.rarity === 'legendary' },
  { id: 'ascend', get name() { return t('ach.ascend.name') }, get description() { return t('ach.ascend.description') }, on: ['ascension'], check: () => true },
  { id: 'goblin', get name() { return t('ach.goblin.name') }, get description() { return t('ach.goblin.description') }, on: ['goblin_caught'], check: () => true },
  { id: 'cat_goblin', get name() { return t('ach.cat_goblin.name') }, get description() { return t('ach.cat_goblin.description') }, on: ['goblin_caught'], check: (_c, e) => e.type === 'goblin_caught' && e.byPet },
  { id: 'merchant', get name() { return t('ach.merchant.name') }, get description() { return t('ach.merchant.description') }, on: ['merchant_purchase'], check: () => true },
  { id: 'fuse', get name() { return t('ach.fuse.name') }, get description() { return t('ach.fuse.description') }, on: ['forge_used'], check: (_c, e) => e.type === 'forge_used' && e.kind === 'fuse' },
  { id: 'enchant', get name() { return t('ach.enchant.name') }, get description() { return t('ach.enchant.description') }, on: ['forge_used'], check: (_c, e) => e.type === 'forge_used' && e.kind === 'enchant' },
  { id: 'pet_first', get name() { return t('ach.pet_first.name') }, get description() { return t('ach.pet_first.description') }, on: ['pet_unlocked'], check: () => true },
  { id: 'pet_all', get name() { return t('ach.pet_all.name') }, get description() { return t('ach.pet_all.description') }, on: ['pet_unlocked'], check: (c) => PET_IDS.every((id) => c.progress.pets.unlocked.includes(id)) },
  { id: 'bastion_first', get name() { return t('ach.bastion_first.name') }, get description() { return t('ach.bastion_first.description') }, on: ['bastion_upgraded'], check: (c) => BUILDING_IDS.some((id) => c.bastion.levels[id] >= 1) },
  { id: 'bastion_master', get name() { return t('ach.bastion_master.name') }, get description() { return t('ach.bastion_master.description') }, on: ['bastion_upgraded'], check: (c) => BUILDING_IDS.every((id) => c.bastion.levels[id] >= MAX_BUILDING_LEVEL) },
  { id: 'sunday_overtime', get name() { return t('ach.sunday_overtime.name') }, get description() { return t('ach.sunday_overtime.description') }, on: ['expedition_completed', 'pomodoro_completed'], check: (c) => c.sundayActive },
  { id: 'contracts_10', get name() { return t('ach.contracts_10.name') }, get description() { return t('ach.contracts_10.description') }, on: ['daily_quest_completed'], check: (c) => c.quests.lifetimeCompleted >= 10 },
  { id: 'guild_chest_7', get name() { return t('ach.guild_chest_7.name') }, get description() { return t('ach.guild_chest_7.description') }, on: ['daily_chest_claimed'], check: (c) => c.quests.chestsOpened >= 7 },
  { id: 'streak_7', get name() { return t('ach.streak_7.name') }, get description() { return t('ach.streak_7.description') }, on: ['streak_day_completed'], check: (_c, e) => e.type === 'streak_day_completed' && e.streak >= 7 },
  { id: 'streak_14', get name() { return t('ach.streak_14.name') }, get description() { return t('ach.streak_14.description') }, on: ['streak_day_completed'], check: (_c, e) => e.type === 'streak_day_completed' && e.streak >= 14 },
  { id: 'streak_30', get name() { return t('ach.streak_30.name') }, get description() { return t('ach.streak_30.description') }, on: ['streak_day_completed'], check: (_c, e) => e.type === 'streak_day_completed' && e.streak >= 30 },
  { id: 'mythic', get name() { return t('ach.mythic.name') }, get description() { return t('ach.mythic.description') }, on: ['weapon_looted'], check: (_c, e) => e.type === 'weapon_looted' && e.rarity === 'mythic' },
  { id: 'celestial', get name() { return t('ach.celestial.name') }, get description() { return t('ach.celestial.description') }, on: ['weapon_looted'], check: (_c, e) => e.type === 'weapon_looted' && e.rarity === 'celestial' },
  { id: 'elite_1', get name() { return t('ach.elite_1.name') }, get description() { return t('ach.elite_1.description') }, on: ['elite_killed'], check: () => true },
  { id: 'elite_100', get name() { return t('ach.elite_100.name') }, get description() { return t('ach.elite_100.description') }, on: ['elite_killed'], check: (_c, e) => e.type === 'elite_killed' && e.total >= 100 },
  { id: 'rank_knight', get name() { return t('ach.rank_knight.name') }, get description() { return t('ach.rank_knight.description') }, on: ['talent_purchased'], check: (_c, e) => e.type === 'talent_purchased' && e.rankTier >= 2 },
  { id: 'rank_legend', get name() { return t('ach.rank_legend.name') }, get description() { return t('ach.rank_legend.description') }, on: ['talent_purchased'], check: (_c, e) => e.type === 'talent_purchased' && e.rankTier >= 5 },
  { id: 'first_field', get name() { return t('ach.first_field.name') }, get description() { return t('ach.first_field.description') }, on: ['kingdom_built'], check: (_c, e) => e.type === 'kingdom_built' && e.kind === 'field' },
  { id: 'army_first', get name() { return t('ach.army_first.name') }, get description() { return t('ach.army_first.description') }, on: ['army_recruited'], check: (_c, e) => e.type === 'army_recruited' && e.size >= 1 },
  { id: 'army_40', get name() { return t('ach.army_40.name') }, get description() { return t('ach.army_40.description') }, on: ['army_recruited'], check: (_c, e) => e.type === 'army_recruited' && e.size >= 40 },
  { id: 'city_first', get name() { return t('ach.city_first.name') }, get description() { return t('ach.city_first.description') }, on: ['kingdom_built'], check: (_c, e) => e.type === 'kingdom_built' && e.cities >= 1 },
  { id: 'city_capital', get name() { return t('ach.city_capital.name') }, get description() { return t('ach.city_capital.description') }, on: ['kingdom_built'], check: (_c, e) => e.type === 'kingdom_built' && e.capitals >= 1 },
  { id: 'mastery_first', get name() { return t('ach.mastery_first.name') }, get description() { return t('ach.mastery_first.description') }, on: ['mastery_up'], check: (_c, e) => e.type === 'mastery_up' && e.level >= 5 },
  { id: 'mastery_all', get name() { return t('ach.mastery_all.name') }, get description() { return t('ach.mastery_all.description') }, on: ['mastery_up'], check: (_c, e) => e.type === 'mastery_up' && e.minLevel >= 10 },
  { id: 'night_owl', get name() { return t('ach.night_owl.name') }, get description() { return t('ach.night_owl.description') }, on: ['enemy_killed'], check: (c) => c.bestiary.nightKills >= 25 },
]

export interface UnlockedAchievement {
  id: string
  at: number
}

/**
 * Logros desacoplados: escuchan el GameEventBus y nunca son llamados por el combate.
 * Debe engancharse DESPUÉS de estadísticas y bestiario (para leer los contadores ya actualizados).
 */
export class AchievementSystem {
  private readonly unlockedIds = new Set<string>()

  constructor(
    public unlocked: UnlockedAchievement[],
    private readonly ctx: () => AchievementContext,
    private readonly now: () => number,
  ) {
    for (const u of unlocked) this.unlockedIds.add(u.id)
  }

  /** Recarga desde un guardado. */
  setUnlocked(list: UnlockedAchievement[]): void {
    this.unlocked = list
    this.unlockedIds.clear()
    for (const u of list) this.unlockedIds.add(u.id)
  }

  isUnlocked(id: string): boolean {
    return this.unlockedIds.has(id)
  }

  attach(bus: GameEventBus, onUnlock: (def: AchievementDef) => void): void {
    bus.onAny((event) => {
      for (const def of ACHIEVEMENTS) {
        if (this.unlockedIds.has(def.id) || !def.on.includes(event.type)) continue
        if (!def.check(this.ctx(), event)) continue
        this.unlockedIds.add(def.id)
        this.unlocked.push({ id: def.id, at: this.now() })
        onUnlock(def)
      }
    })
  }
}
