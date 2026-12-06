import type { ClassId } from './classes/ClassRegistry'
import { newPetState, type PetState } from './entities/PetSystem'
import type { InventoryState } from './items/WeaponSystem'
import { newAscensionState, type AscensionState } from './progression/AscensionSystem'
import { emptyUpgrades, type UpgradeLevels } from './UpgradeSystem'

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
    inventory: { equipped: null, items: [] },
    ascension: newAscensionState(),
    pets: newPetState(),
  }
}
