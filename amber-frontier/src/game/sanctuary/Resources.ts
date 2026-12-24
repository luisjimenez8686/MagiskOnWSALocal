import { PARK, RESOURCES } from '../config'

export type ResourceId = 'rations' | 'wood' | 'stone'
export const RESOURCE_IDS: readonly ResourceId[] = ['rations', 'wood', 'stone']

export interface ResourceState {
  rations: number
  wood: number
  stone: number
  /** Segundos de combate desde la última ración. */
  eatTimer: number
  /** (L4·77) Raciones compradas que siguen en el almacén: se comen antes y no se pueden reciclar. */
  bought: number
}

export function newResourceState(): ResourceState {
  return { ...RESOURCES.start, eatTimer: 0, bought: 0 }
}

export function parseResources(raw: unknown): ResourceState {
  const s = newResourceState()
  if (!raw || typeof raw !== 'object') return s
  const o = raw as Record<string, unknown>
  for (const k of RESOURCE_IDS) {
    const v = o[k]
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) s[k] = Math.floor(v)
  }
  const b = o['bought']
  if (typeof b === 'number' && Number.isFinite(b)) s.bought = Math.max(0, Math.min(s.rations, Math.floor(b)))
  return s
}

/** Coste de mejorar una cerca desde el nivel `fence`. */
export function fenceMaterials(fence: number): { wood: number; stone: number } {
  return { wood: RESOURCES.fenceWood * fence, stone: RESOURCES.fenceStone * fence }
}

/** Coste de subir el Parque desde el nivel `level`. */
export function parkMaterials(level: number): { wood: number; stone: number } {
  const top = RESOURCES.parkSummit[level - (PARK.maxParkLevel - RESOURCES.parkSummit.length)]
  if (top) return { wood: top[0], stone: top[1] }
  return { wood: RESOURCES.parkWood * level, stone: RESOURCES.parkStone * level }
}
