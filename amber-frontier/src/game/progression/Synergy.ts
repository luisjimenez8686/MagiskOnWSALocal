import { SYNERGY } from '../config'
import type { SpecialistId, TeamState } from '../SpecialistSystem'

/** (F5·43) Sinergias de equipo: parejas que trabajan mejor juntas cuanto más nivel tienen ambos. */
export type SynergyId = 'patrol' | 'bioarchive' | 'report' | 'rescue' | 'field' | 'mesh' | 'laser'

export const SYNERGIES: readonly { id: SynergyId; a: SpecialistId; b: SpecialistId }[] = [
  { id: 'patrol', a: 'tracker', b: 'ranger' },
  { id: 'bioarchive', a: 'vet', b: 'paleontologist' },
  { id: 'report', a: 'photographer', b: 'tracker' },
  { id: 'rescue', a: 'vet', b: 'ranger' },
  { id: 'field', a: 'paleontologist', b: 'photographer' },
  { id: 'mesh', a: 'engineer', b: 'ranger' },
  { id: 'laser', a: 'engineer', b: 'paleontologist' },
]

/** Nivel (0–3) de una sinergia: cuántos umbrales superan los dos miembros. */
export function synergyLevel(team: TeamState, a: SpecialistId, b: SpecialistId): number {
  const lv = Math.min(team.members[a].level, team.members[b].level)
  let n = 0
  for (const need of SYNERGY.levels) if (lv >= need) n++
  return n
}
