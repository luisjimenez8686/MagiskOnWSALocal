import { newExpansionState, type ExpansionState } from './ExpansionState'
import { newWardrobeState, type WardrobeState } from './wardrobe/WardrobeSystem'
import type { ClassId } from './classes/ClassRegistry'
import { newPetState, type PetState } from './entities/PetSystem'
import { newInventory, type InventoryState } from './items/Inventory'
import { newAscensionState, type AscensionState } from './progression/AscensionSystem'
import { emptyUpgrades, type UpgradeLevels } from './UpgradeSystem'
import { newTalentState, type TalentState } from './classes/TalentSystem'
import { newHeroPathState, type HeroPathState } from './classes/HeroPath'
import { newKingdomState, type KingdomState } from './kingdom/KingdomSystem'
import { newMasteryState, type MasteryState } from './classes/ClassMastery'

/** Progreso permanente del jugador (lo que se guarda). */
export interface PlayerProgress {
  level: number
  xp: number
  gold: number
  wave: number
  /** Enemigos derrotados en la oleada actual. */
  waveKills: number
  upgrades: UpgradeLevels
  classId: ClassId
  inventory: InventoryState
  /** Persistente entre ascensiones. */
  ascension: AscensionState
  /** Mascotas desbloqueadas y activa (persistente entre ascensiones). */
  pets: PetState
  /** Talentos de clase y Emblemas de Valor (persistentes entre ascensiones). */
  talents: TalentState
  /** Camino del Héroe: armas por nivel ya entregadas. */
  path: HeroPathState
  /** Reino: Madera, Trigo, tierras de producción y ciudades (persistente entre ascensiones). */
  kingdom: KingdomState
  /** Maestría de cada clase (persiste al Ascender). */
  mastery: MasteryState
  /** Guardarropa cosmético: aspectos registrados, capas, tintes y aspecto por héroe (persiste al Ascender). */
  wardrobe: WardrobeState
  /** v16: expansión AM (runas, reliquias, votos, fisuras, alquimia, perfiles, Códice, Libro Segundo...). */
  expansion: ExpansionState
}

export function newProgress(): PlayerProgress {
  return {
    level: 1,
    xp: 0,
    gold: 0,
    wave: 1,
    waveKills: 0,
    upgrades: emptyUpgrades(),
    classId: 'warrior',
    inventory: newInventory(),
    ascension: newAscensionState(),
    pets: newPetState(),
    talents: newTalentState(),
    path: newHeroPathState(),
    kingdom: newKingdomState(),
    mastery: newMasteryState(),
    wardrobe: newWardrobeState(),
    expansion: newExpansionState(),
  }
}
