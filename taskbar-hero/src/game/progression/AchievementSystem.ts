import type { DomainEvent, DomainEventType, GameEventBus } from '../events/GameEventBus'
import { PET_IDS } from '../entities/PetSystem'
import type { PlayerProgress } from '../Progress'
import type { BestiarySystem } from './BestiarySystem'
import type { DailyQuestState } from './DailyQuestSystem'
import type { ExpeditionState } from '../world/ExpeditionSystem'
import { BUILDING_IDS, MAX_BUILDING_LEVEL, type BastionState } from '../bastion/BastionSystem'
import type { Counters } from './ProductivityStats'
import { CLASSIC_REGIONS, PLAYABLE_REGIONS } from '../world/RegionRegistry'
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
  { id: 'first_blood', name: 'Primera Sangre', description: 'Derrota a tu primer enemigo', on: ['enemy_killed'], check: kills(1) },
  { id: 'hunter_100', name: 'Cazador', description: 'Derrota 100 enemigos', on: ['enemy_killed'], check: kills(100) },
  { id: 'hunter_1000', name: 'Exterminador', description: 'Derrota 1.000 enemigos', on: ['enemy_killed'], check: kills(1000) },
  { id: 'boss_1', name: 'Matajefes', description: 'Derrota a tu primer jefe', on: ['boss_killed'], check: (c) => c.totals.bosses >= 1 },
  { id: 'boss_25', name: 'Pesadilla de Jefes', description: 'Derrota 25 jefes', on: ['boss_killed'], check: (c) => c.totals.bosses >= 25 },
  // Los IDs se conservan (logros ya desbloqueados en guardados antiguos siguen valiendo).
  { id: 'wave_10', name: 'Explorador', description: 'Supera una Expedición Nv.2', on: ['expedition_completed'], check: (c) => bestTier(c) >= 2 },
  { id: 'wave_25', name: 'Veterano', description: 'Supera una Expedición Nv.5', on: ['expedition_completed'], check: (c) => bestTier(c) >= 5 },
  { id: 'wave_50', name: 'Leyenda Viva', description: 'Supera una Expedición Nv.10', on: ['expedition_completed'], check: (c) => bestTier(c) >= 10 },
  { id: 'seals_4', name: 'Portador de la Corona', description: 'Reúne los 4 Sellos del Reino', on: ['seal_obtained'], check: (c) => CLASSIC_REGIONS.every((id) => c.expeditions.regions[id].sealObtained) },
  { id: 'seals_6', name: 'Guardián del Firmamento', description: 'Reúne los 6 Sellos, incluidos los de la Costa y la Ciudadela', on: ['seal_obtained'], check: (c) => PLAYABLE_REGIONS.every((id) => c.expeditions.regions[id].sealObtained) },
  { id: 'chronicle', name: 'Cronista del Reino', description: 'Lee todo el Libro Primero de la Crónica', on: ['story_act_read'], check: (c) => BOOK_ONE.every((id) => c.storyRead.includes(id)) },
  { id: 'level_10', name: 'Aprendiz', description: 'Llega al nivel 10', on: ['level_up'], check: (c) => c.progress.level >= 10 },
  { id: 'level_25', name: 'Maestro', description: 'Llega al nivel 25', on: ['level_up'], check: (c) => c.progress.level >= 25 },
  { id: 'gold_1k', name: 'Bolsillos Llenos', description: 'Ten 1.000 de oro', on: ['gold_changed'], check: (c) => c.progress.gold >= 1000 },
  { id: 'gold_100k', name: 'Magnate', description: 'Ten 100.000 de oro', on: ['gold_changed'], check: (c) => c.progress.gold >= 100_000 },
  { id: 'crit_100', name: 'Golpe Certero', description: 'Asesta 100 críticos', on: ['crit_hit'], check: (c) => c.totals.crits >= 100 },
  { id: 'pomodoro_1', name: 'Concentrado', description: 'Completa un Pomodoro', on: ['pomodoro_completed'], check: (c) => c.totals.pomodoros >= 1 },
  { id: 'pomodoro_10', name: 'Monje del Foco', description: 'Completa 10 Pomodoros', on: ['pomodoro_completed'], check: (c) => c.totals.pomodoros >= 10 },
  { id: 'legendary', name: '¡Legendario!', description: 'Consigue un objeto Legendario', on: ['weapon_looted'], check: (_c, e) => e.type === 'weapon_looted' && e.rarity === 'legendary' },
  { id: 'ascend', name: 'Renacido', description: 'Asciende por primera vez', on: ['ascension'], check: () => true },
  { id: 'goblin', name: 'Cazatesoros', description: 'Atrapa al Goblin del Tesoro', on: ['goblin_caught'], check: () => true },
  { id: 'cat_goblin', name: 'Buen Gatito', description: 'Tu Gato Negro atrapa al Goblin', on: ['goblin_caught'], check: (_c, e) => e.type === 'goblin_caught' && e.byPet },
  { id: 'merchant', name: 'Cliente VIP', description: 'Compra al Mercader Ambulante', on: ['merchant_purchase'], check: () => true },
  { id: 'fuse', name: 'Herrero', description: 'Fusiona objetos en la Forja', on: ['forge_used'], check: (_c, e) => e.type === 'forge_used' && e.kind === 'fuse' },
  { id: 'enchant', name: 'Encantador', description: 'Encanta tu arma', on: ['forge_used'], check: (_c, e) => e.type === 'forge_used' && e.kind === 'enchant' },
  { id: 'pet_first', name: 'Compañero Fiel', description: 'Desbloquea una mascota', on: ['pet_unlocked'], check: () => true },
  { id: 'pet_all', name: 'Arca de Noé', description: 'Desbloquea las 4 mascotas', on: ['pet_unlocked'], check: (c) => PET_IDS.every((id) => c.progress.pets.unlocked.includes(id)) },
  { id: 'bastion_first', name: 'Primera Piedra', description: 'Reconstruye tu primer edificio del Bastión', on: ['bastion_upgraded'], check: (c) => BUILDING_IDS.some((id) => c.bastion.levels[id] >= 1) },
  { id: 'bastion_master', name: 'Señor del Bastión', description: 'Lleva los 4 edificios del Bastión a Nivel 3', on: ['bastion_upgraded'], check: (c) => BUILDING_IDS.every((id) => c.bastion.levels[id] >= MAX_BUILDING_LEVEL) },
  { id: 'sunday_overtime', name: 'Horas Extra en el Reino', description: 'Completa una expedición o un Pomodoro durante la Guardia Dominical', on: ['expedition_completed', 'pomodoro_completed'], check: (c) => c.sundayActive },
  { id: 'contracts_10', name: 'Mercenario del Gremio', description: 'Completa 10 contratos diarios', on: ['daily_quest_completed'], check: (c) => c.quests.lifetimeCompleted >= 10 },
  { id: 'guild_chest_7', name: 'Socio de Honor', description: 'Abre 7 Cofres del Gremio', on: ['daily_chest_claimed'], check: (c) => c.quests.chestsOpened >= 7 },
  { id: 'streak_7', name: 'Semana de Hierro', description: 'Mantén una racha de 7 días', on: ['streak_day_completed'], check: (_c, e) => e.type === 'streak_day_completed' && e.streak >= 7 },
  { id: 'streak_14', name: 'Guardia Constante', description: 'Mantén una racha de 14 días', on: ['streak_day_completed'], check: (_c, e) => e.type === 'streak_day_completed' && e.streak >= 14 },
  { id: 'streak_30', name: 'Llama del Veterano', description: 'Mantén una racha de 30 días', on: ['streak_day_completed'], check: (_c, e) => e.type === 'streak_day_completed' && e.streak >= 30 },
  { id: 'mythic', name: 'Elegido del Destino', description: 'Consigue un objeto Mítico', on: ['weapon_looted'], check: (_c, e) => e.type === 'weapon_looted' && e.rarity === 'mythic' },
  { id: 'celestial', name: 'Tocado por las Estrellas', description: 'Consigue un objeto Celestial', on: ['weapon_looted'], check: (_c, e) => e.type === 'weapon_looted' && e.rarity === 'celestial' },
  { id: 'elite_1', name: 'Rompefilas', description: 'Derrota a tu primera Élite', on: ['elite_killed'], check: () => true },
  { id: 'elite_100', name: 'Azote de Élites', description: 'Derrota 100 Élites', on: ['elite_killed'], check: (_c, e) => e.type === 'elite_killed' && e.total >= 100 },
  { id: 'rank_knight', name: 'Armado Caballero', description: 'Alcanza el Rango de Caballero con los Talentos', on: ['talent_purchased'], check: (_c, e) => e.type === 'talent_purchased' && e.rankTier >= 2 },
  { id: 'rank_legend', name: 'Leyenda Viviente', description: 'Alcanza el Rango de Leyenda con una clase', on: ['talent_purchased'], check: (_c, e) => e.type === 'talent_purchased' && e.rankTier >= 5 },
  { id: 'first_field', name: 'Manos a la Tierra', description: 'Construye tu primera tierra de producción', on: ['kingdom_built'], check: (_c, e) => e.type === 'kingdom_built' && e.kind === 'field' },
  { id: 'army_first', name: 'A las Armas', description: 'Recluta tu primer soldado', on: ['army_recruited'], check: (_c, e) => e.type === 'army_recruited' && e.size >= 1 },
  { id: 'army_40', name: 'Hueste del Reino', description: 'Reúne un ejército de 40 soldados', on: ['army_recruited'], check: (_c, e) => e.type === 'army_recruited' && e.size >= 40 },
  { id: 'city_first', name: 'Fundador', description: 'Funda tu primera ciudad en una región conquistada', on: ['kingdom_built'], check: (_c, e) => e.type === 'kingdom_built' && e.cities >= 1 },
  { id: 'city_capital', name: 'Corazón del Reino', description: 'Eleva una ciudad a Capital', on: ['kingdom_built'], check: (_c, e) => e.type === 'kingdom_built' && e.capitals >= 1 },
  { id: 'mastery_first', name: 'Aprendiz Dedicado', description: 'Alcanza Maestría 5 con un héroe', on: ['mastery_up'], check: (_c, e) => e.type === 'mastery_up' && e.level >= 5 },
  { id: 'mastery_all', name: 'Maestro de Armas', description: 'Alcanza Maestría 10 con los tres héroes', on: ['mastery_up'], check: (_c, e) => e.type === 'mastery_up' && e.minLevel >= 10 },
  { id: 'night_owl', name: 'Búho Nocturno', description: 'Derrota 25 enemigos nocturnos', on: ['enemy_killed'], check: (c) => c.bestiary.nightKills >= 25 },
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
