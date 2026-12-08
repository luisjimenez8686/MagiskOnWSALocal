import type { WeatherKind } from '../world/WeatherSystem'
import type { BiomeId } from '../world/BiomeSystem'
import type { ClassId } from '../classes/ClassRegistry'
import type { EnemyTypeId } from '../entities/Enemy'
import type { Rarity } from '../items/ItemCatalog'

/**
 * Eventos de DOMINIO. Los sistemas desacoplados (logros, bestiario, estadísticas, Steam...)
 * se suscriben aquí en lugar de que la lógica de combate los conozca.
 */
export type DomainEvent =
  | { type: 'enemy_killed'; enemy: EnemyTypeId; boss: boolean; night: boolean }
  | { type: 'boss_killed'; enemy: EnemyTypeId }
  | { type: 'crit_hit' }
  /** Parada a tiempo del golpe avisado de un jefe. */
  | { type: 'parry_success'; perfect: boolean }
  | { type: 'ultimate_cast'; classId: ClassId; damage: number }
  | { type: 'story_act_unlocked'; act: string }
  | { type: 'story_act_read'; act: string }
  | { type: 'talent_purchased'; talent: string; rankTier: number }
  | { type: 'elite_killed'; total: number }
  | { type: 'skill_unlocked'; skill: string }
  | { type: 'weather_changed'; weather: WeatherKind; biome: BiomeId }
  | { type: 'manual_click_attack' }
  | { type: 'upgrade_purchased'; id: string }
  /** Objeto de equipo obtenido en COMBATE (no cuenta la forja ni el mercader). */
  | { type: 'item_looted'; rarity: Rarity }
  | { type: 'daily_quest_completed'; quest: string }
  | { type: 'daily_quest_claimed'; quest: string }
  | { type: 'daily_chest_claimed'; rarity: string }
  | { type: 'level_up'; level: number }
  /** Se superó un tramo de la expedición (1..4). */
  | { type: 'expedition_stage'; region: string; tier: number; stage: number }
  /** Se venció al Jefe de la Región. */
  | { type: 'expedition_completed'; region: string; tier: number; crisis: boolean; firstClear: boolean }
  | { type: 'region_unlocked'; region: string }
  | { type: 'seal_obtained'; region: string }
  | { type: 'gold_changed'; gold: number }
  | { type: 'pomodoro_completed' }
  | { type: 'streak_day_completed'; streak: number; date: string }
  | { type: 'streak_milestone_reached'; day: number }
  | { type: 'bastion_upgraded'; building: string; level: number }
  | { type: 'bastion_stone_gained'; amount: number; source: string }
  /** Soldado reclutado (tamaño total del ejército). */
  | { type: 'army_recruited'; unit: string; size: number }
  /** Obra del Reino: tierra de producción o ciudad (nivel nuevo). */
  | { type: 'kingdom_built'; kind: 'field' | 'city'; id: string; level: number; cities: number; capitals: number }
  | { type: 'weapon_looted'; rarity: Rarity }
  | { type: 'ascension'; souls: number; wave: number }
  | { type: 'goblin_caught'; byPet: boolean }
  | { type: 'merchant_purchase' }
  | { type: 'forge_used'; kind: 'fuse' | 'enchant' | 'socket' }
  /** Expansión AM: Reacción Elemental del trío. */
  | { type: 'reaction_triggered'; reaction: 'thermal' | 'weakpoint' | 'overload' }
  | { type: 'pet_unlocked'; pet: string }
  | { type: 'class_changed'; classId: ClassId }
  | { type: 'mastery_up'; classId: ClassId; level: number; minLevel: number }
  | { type: 'activity_pulse' }
  | { type: 'camp_started' }
  | { type: 'chat_command'; command: string }
  | { type: 'achievement_unlocked'; id: string }
  | { type: 'hero_equipment_changed'; classId: ClassId }
  /** Cambió el aspecto cosmético (Guardarropa) de un héroe: solo presentación. */
  | { type: 'hero_appearance_changed'; classId: ClassId }

export type DomainEventType = DomainEvent['type']
export type EventOf<T extends DomainEventType> = Extract<DomainEvent, { type: T }>

type AnyHandler = (event: DomainEvent) => void

/** Bus síncrono y tipado. Sin dependencias del DOM. */
export class GameEventBus {
  private readonly handlers = new Map<DomainEventType, AnyHandler[]>()
  private readonly wildcard: AnyHandler[] = []

  on<T extends DomainEventType>(type: T, handler: (event: EventOf<T>) => void): () => void {
    const list = this.handlers.get(type) ?? []
    const h = handler as AnyHandler
    list.push(h)
    this.handlers.set(type, list)
    return () => {
      const i = list.indexOf(h)
      if (i >= 0) list.splice(i, 1)
    }
  }

  /** Escucha todos los eventos (p. ej. el sistema de logros). */
  onAny(handler: AnyHandler): void {
    this.wildcard.push(handler)
  }

  emit(event: DomainEvent): void {
    const list = this.handlers.get(event.type)
    if (list) for (const h of list) h(event)
    for (const h of this.wildcard) h(event)
  }
}
