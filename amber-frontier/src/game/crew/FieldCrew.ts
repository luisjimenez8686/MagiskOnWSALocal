import { PETS, RELICS, VEHICLES, RESOURCES } from '../config'
import type { AchievementStats } from '../progression/AchievementSystem'
import type { SpeciesId } from '../speciesCatalog'
import type { PlayableBiomeId } from '../world/biomes'

/**
 * (L4·14–17, 19) Preparativos de la expedición: reliquias equipadas, cría acompañante, módulo del dron,
 * mejoras del vehículo y uso automático de los insumos rápidos. Lógica pura; una sola sección de guardado.
 */
export type RelicId =
  | 'amber_compass' | 'ultrasonic_whistle' | 'polarized_lens' | 'geo_battery' | 'field_journal' | 'obsidian_amulet'
  | 'fossil_shell' | 'raptor_feather' | 'amber_tear' | 'field_canteen' | 'genetic_prism' | 'dig_trowel'
export const RELIC_IDS: readonly RelicId[] = [
  'amber_compass', 'ultrasonic_whistle', 'polarized_lens', 'geo_battery', 'field_journal', 'obsidian_amulet',
  'fossil_shell', 'raptor_feather', 'amber_tear', 'field_canteen', 'genetic_prism', 'dig_trowel',
]
export const RELIC_SLOTS = 3

/** Efectos que suman reliquias, mascota y vehículo (fracciones: 0.1 = +10 %). */
export const CREW_FX_KEYS = ['atk', 'hp', 'def', 'crit', 'aps', 'energy', 'heal', 'funds', 'dna', 'xp', 'radar', 'photo', 'elite', 'thrift', 'fossil'] as const
export type CrewFxKey = (typeof CREW_FX_KEYS)[number]
export type CrewFx = Record<CrewFxKey, number>

/** Hito que desbloquea una reliquia (estadística de la partida y valor necesario). */
export type MilestoneStat = 'sectors' | 'kills' | 'photos' | 'parkLevel' | 'albumSeen' | 'deepest' | 'incidents' | 'threeStars' | 'hatched' | 'rescues' | 'speciesInPark' | 'camps'

export type PetId = 'compsognathus' | 'protoceratops' | 'dimorphodon' | 'archelon'
export const PET_IDS: readonly (PetId & SpeciesId)[] = ['compsognathus', 'protoceratops', 'dimorphodon', 'archelon']

export type DroneMode = 'scan' | 'photo' | 'medic'
export const DRONE_MODES: readonly DroneMode[] = ['scan', 'photo', 'medic']

/** Insumos de uso inmediato en combate. */
export type QuickId = 'battery' | 'repair'
export const QUICK_IDS: readonly QuickId[] = ['battery', 'repair']

export interface CrewState {
  /** Reliquias conseguidas (no se pierden nunca, tampoco al fundar una Nueva Reserva). */
  relics: RelicId[]
  slots: (RelicId | null)[]
  pet: PetId | null
  drone: DroneMode
  /** Nivel del vehículo de campo 0–3 (vale para el todoterreno y el submarino). */
  vehicle: number
  /** Uso automático contra Jefes Apex. */
  auto: Record<QuickId, boolean>
}

export function newCrew(): CrewState {
  return { relics: [], slots: [null, null, null], pet: null, drone: 'scan', vehicle: 0, auto: { battery: false, repair: true } }
}

export function newCrewFx(): CrewFx {
  return { atk: 0, hp: 0, def: 0, crit: 0, aps: 0, energy: 0, heal: 0, funds: 0, dna: 0, xp: 0, radar: 0, photo: 0, elite: 0, thrift: 0, fossil: 0 }
}

function addFx(out: CrewFx, fx: Partial<CrewFx>): void {
  for (const k of CREW_FX_KEYS) out[k] += fx[k] ?? 0
}

/** Suma de efectos en el bioma actual (escribe en `out`, sin asignar). */
export function crewFx(s: CrewState, biome: PlayableBiomeId, out: CrewFx): CrewFx {
  for (const k of CREW_FX_KEYS) out[k] = 0
  for (const id of s.slots) if (id !== null) addFx(out, RELICS[id].fx)
  if (s.pet !== null) {
    const p = PETS[s.pet]
    if (!p.waterOnly || biome === 'coral_lagoon') addFx(out, p.fx)
  }
  if (s.vehicle >= VEHICLES.probeLevel) out.fossil += VEHICLES.probeFossil
  return out
}

/** Progreso (0–1) del hito de una reliquia. */
export function relicProgress(id: RelicId, stats: AchievementStats): number {
  const r = RELICS[id]
  return Math.min(1, stats[r.stat] / r.need)
}

/** Añade las reliquias cuyo hito ya se cumplió; devuelve la primera nueva o null. */
export function unlockRelic(s: CrewState, stats: AchievementStats): RelicId | null {
  for (const id of RELIC_IDS) {
    if (s.relics.includes(id) || stats[RELICS[id].stat] < RELICS[id].need) continue
    s.relics.push(id)
    return id
  }
  return null
}

/** Equipa o retira una reliquia sin coste. Con las tres ranuras llenas sustituye a la que lleva más tiempo. */
export function toggleRelic(s: CrewState, id: RelicId): boolean {
  if (!s.relics.includes(id)) return false
  const at = s.slots.indexOf(id)
  if (at >= 0) {
    s.slots[at] = null
    return true
  }
  const free = s.slots.indexOf(null)
  if (free >= 0) s.slots[free] = id
  else {
    s.slots.shift()
    s.slots.push(id)
  }
  return true
}

/** Raciones que caben en el vehículo. */
export function rationCap(s: CrewState): number {
  return RESOURCES.rationCap + VEHICLES.rationsPerLevel * s.vehicle
}

/** Coste de la siguiente mejora del vehículo, o null al máximo. */
export function vehicleCost(s: CrewState): { readonly wood: number; readonly stone: number } | null {
  return VEHICLES.upgrades[s.vehicle] ?? null
}

/** Sección guardada → estado válido. Nunca lanza. */
export function parseCrew(v: unknown): CrewState {
  const s = newCrew()
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return s
  const o = v as Record<string, unknown>
  if (Array.isArray(o['relics'])) for (const id of RELIC_IDS) if (o['relics'].includes(id)) s.relics.push(id)
  if (Array.isArray(o['slots'])) {
    for (let i = 0; i < RELIC_SLOTS; i++) {
      const raw: unknown = o['slots'][i]
      const id = s.relics.find((r) => r === raw)
      if (id !== undefined && !s.slots.includes(id)) s.slots[i] = id
    }
  }
  s.pet = PET_IDS.find((p) => p === o['pet']) ?? null
  s.drone = DRONE_MODES.find((m) => m === o['drone']) ?? 'scan'
  const lv = o['vehicle']
  if (typeof lv === 'number' && Number.isFinite(lv)) s.vehicle = Math.max(0, Math.min(VEHICLES.upgrades.length, Math.floor(lv)))
  const auto = o['auto']
  if (typeof auto === 'object' && auto !== null) {
    const a = auto as Record<string, unknown>
    for (const id of QUICK_IDS) if (typeof a[id] === 'boolean') s.auto[id] = a[id]
  }
  return s
}
