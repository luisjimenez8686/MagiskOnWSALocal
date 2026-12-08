import { CLASS_IDS, type ClassId } from './classes/ClassRegistry'
import type { PathBranch } from './classes/HeroPath'
import { PET_IDS, type PetId } from './entities/PetSystem'
import { ITEM_SLOTS, type ItemSlot } from './items/ItemCatalog'
import { asObj, int, str, type ArmyMode } from './ExpansionState'

/**
 * Perfiles de equipo (Loadouts): 3 perfiles con nombre corto editable. Cada uno guarda líder, equipo
 * de cada héroe (por instanceId), ramas A/B del Grimorio, Definitiva A/B, mascota activa y modo del
 * ejército. Cambiar es 1 clic salvo con un jefe en combate. Lógica pura: GameWorld aplica.
 */
export const LOADOUTS = {
  count: 3,
  nameMax: 12,
} as const

export type GearIds = Record<ClassId, Record<ItemSlot, string | null>>

export interface LoadoutProfile {
  name: string
  saved: boolean
  leader: ClassId
  gear: GearIds
  choices: Record<ClassId, PathBranch[]>
  ult: Record<ClassId, PathBranch>
  pet: PetId | null
  armyMode: ArmyMode
}

export interface LoadoutState {
  profiles: LoadoutProfile[]
  /** Perfil aplicado por última vez (-1 = ninguno). */
  current: number
}

function emptyGear(): GearIds {
  const g = {} as GearIds
  for (const c of CLASS_IDS) g[c] = { weapon: null, armor: null, tool: null }
  return g
}

function emptyProfile(i: number): LoadoutProfile {
  return {
    name: '',
    saved: false,
    leader: 'warrior',
    gear: emptyGear(),
    choices: { warrior: ['A', 'A', 'A', 'A', 'A'], archer: ['A', 'A', 'A', 'A', 'A'], mage: ['A', 'A', 'A', 'A', 'A'] },
    ult: { warrior: 'A', archer: 'A', mage: 'A' },
    pet: null,
    armyMode: i === 0 ? 'garrison' : 'full',
  }
}

export function newLoadoutState(): LoadoutState {
  return { profiles: [0, 1, 2].map(emptyProfile), current: -1 }
}

export function sanitizeName(name: string): string {
  return name.replace(/[\u0000-\u001f]/g, '').trim().slice(0, LOADOUTS.nameMax)
}

const isBranch = (v: unknown): v is PathBranch => v === 'A' || v === 'B'
const isClass = (v: unknown): v is ClassId => typeof v === 'string' && (CLASS_IDS as readonly string[]).includes(v)

function parseProfile(v: unknown, i: number): LoadoutProfile {
  const o = asObj(v)
  const p = emptyProfile(i)
  p.name = sanitizeName(str(o['name'], '', 32))
  p.saved = o['saved'] === true
  if (isClass(o['leader'])) p.leader = o['leader']
  const gear = asObj(o['gear'])
  const choices = asObj(o['choices'])
  const ult = asObj(o['ult'])
  for (const c of CLASS_IDS) {
    const g = asObj(gear[c])
    for (const slot of ITEM_SLOTS) {
      const id = g[slot]
      p.gear[c][slot] = typeof id === 'string' && id.length > 0 ? id.slice(0, 64) : null
    }
    const list = choices[c]
    if (Array.isArray(list)) for (let k = 0; k < 5; k++) if (isBranch(list[k])) p.choices[c][k] = list[k] as PathBranch
    const u = ult[c]
    if (isBranch(u)) p.ult[c] = u
  }
  const pet = o['pet']
  p.pet = typeof pet === 'string' && (PET_IDS as readonly string[]).includes(pet) ? (pet as PetId) : null
  p.armyMode = o['armyMode'] === 'garrison' ? 'garrison' : o['armyMode'] === 'full' ? 'full' : p.armyMode
  return p
}

export function parseLoadouts(v: unknown): LoadoutState {
  const o = asObj(v)
  const list = Array.isArray(o['profiles']) ? o['profiles'] : []
  return {
    profiles: [0, 1, 2].map((i) => parseProfile(list[i], i)),
    current: int(o['current'], -1, -1, LOADOUTS.count - 1),
  }
}
