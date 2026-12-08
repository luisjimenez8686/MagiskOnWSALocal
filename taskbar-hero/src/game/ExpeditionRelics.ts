import { t } from '../i18n'
import type { PartialMods } from './ExpansionMods'
import type { Rng } from './types'

/**
 * Reliquias de Expedición (mejora 3). Al completar la oleada 2 de una expedición de Nv.3 o superior
 * se ofrecen 3 Reliquias temporales; la elegida dura hasta terminar o reiniciar esa expedición.
 * Si el jugador está inactivo y no elige en 12 s (o con «Auto-elegir Reliquia»), se elige sola la
 * mejor opción sin detener la expedición.
 */
export type RelicId = 'assault_banner' | 'light_step' | 'torn_pocket' | 'living_wall' | 'arcane_echo'

export const RELIC_IDS: readonly RelicId[] = ['assault_banner', 'light_step', 'torn_pocket', 'living_wall', 'arcane_echo']

export const RELICS = {
  minTier: 3,
  /** Oleadas completadas al ofrecer (tras la oleada 2). */
  offerAfterWave: 2,
  offerSize: 3,
  autoSeconds: 12,
  mods: {
    assault_banner: { bossDmgPct: 0.25 },
    light_step: { aspdPct: 0.2 },
    torn_pocket: { goldPct: 0.35, materialPct: 0.35 },
    living_wall: { stageShieldPct: 0.2 },
    arcane_echo: { energyPct: 0.3 },
  } as const satisfies Record<RelicId, PartialMods>,
  color: {
    assault_banner: '#ef4444',
    light_step: '#4ade80',
    torn_pocket: '#fbbf24',
    living_wall: '#93c5fd',
    arcane_echo: '#c084fc',
  } as const satisfies Record<RelicId, string>,
} as const

export interface RelicState {
  /** Opciones pendientes de elegir (vacío = nada que elegir). */
  offer: RelicId[]
  /** Reliquia activa en la expedición actual. */
  active: RelicId | null
  /** Segundos desde que se ofreció (para la elección automática). */
  offerTime: number
  /** Ya se ofreció en esta expedición (una vez por expedición). */
  offered: boolean
}

export function newRelicState(): RelicState {
  return { offer: [], active: null, offerTime: 0, offered: false }
}

export function isRelicId(v: unknown): v is RelicId {
  return typeof v === 'string' && (RELIC_IDS as readonly string[]).includes(v)
}

export function relicName(id: RelicId): string {
  return t(`relic.${id}.name`)
}

export function relicDesc(id: RelicId): string {
  return t(`relic.${id}.desc`)
}

/** 3 reliquias distintas al azar. */
export function rollOffer(rng: Rng): RelicId[] {
  const pool = [...RELIC_IDS]
  const out: RelicId[] = []
  while (out.length < RELICS.offerSize && pool.length > 0) {
    const i = Math.min(pool.length - 1, Math.floor(rng() * pool.length))
    const [r] = pool.splice(i, 1)
    if (r) out.push(r)
  }
  return out
}

/** Contexto para la elección automática. */
export interface RelicContext {
  /** Poder del héroe / Poder recomendado del nivel. */
  powerRatio: number
  /** Vida actual / máxima. */
  hpRatio: number
  /** Energía de la Definitiva 0..1. */
  energyRatio: number
}

/** Elección «óptima»: supervivencia si va justo, daño al Jefe si el Poder no sobra, economía si sobra. */
export function bestRelic(offer: readonly RelicId[], ctx: RelicContext): RelicId | null {
  const score = (id: RelicId): number => {
    switch (id) {
      case 'living_wall': return ctx.powerRatio < 0.9 || ctx.hpRatio < 0.45 ? 5 : 1
      case 'assault_banner': return ctx.powerRatio < 1.15 ? 4 : 2
      case 'light_step': return ctx.powerRatio < 1.15 ? 3.5 : 2.2
      case 'arcane_echo': return ctx.energyRatio < 0.5 ? 2.6 : 1.8
      case 'torn_pocket': return ctx.powerRatio >= 1.15 ? 4.5 : 1.5
    }
  }
  let best: RelicId | null = null
  let bestScore = -1
  for (const id of offer) {
    const s = score(id)
    if (s > bestScore) {
      best = id
      bestScore = s
    }
  }
  return best
}

export function relicMods(active: RelicId | null): PartialMods {
  return active ? RELICS.mods[active] : {}
}

export function parseRelics(v: unknown): RelicState {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {}
  const offer = Array.isArray(o['offer']) ? o['offer'].filter(isRelicId).slice(0, RELICS.offerSize) : []
  return {
    offer,
    active: isRelicId(o['active']) ? o['active'] : null,
    offerTime: 0,
    offered: o['offered'] === true || offer.length > 0 || isRelicId(o['active']),
  }
}
