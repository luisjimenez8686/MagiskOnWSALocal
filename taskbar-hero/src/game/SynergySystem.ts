import type { Enemy } from './entities/Enemy'

/**
 * Reacciones Elementales del Trío (mejora 2). Cuando el grupo aplica dos estados distintos sobre el
 * mismo enemigo dispara una Reacción (enfriamiento interno de 3 s por enemigo):
 *  - Quemadura + Escarcha/Hielo → Choque Térmico: 120 % del ATK del líder y rompe 30 % del escudo.
 *  - Aturdimiento + proyectil del Montaraz → Punto Débil: crítico garantizado y +35 % en ese impacto.
 *  - Sangrado + Rayo → Sobrecarga: salpica 60 % del ATK al siguiente enemigo y +6 de Energía.
 * Lógica pura: CombatSystem consulta estas funciones y aplica el daño con sus pools (texto/partículas).
 */
export type ReactionId = 'thermal' | 'weakpoint' | 'overload'

export const REACTIONS = {
  cooldown: 3,
  thermal: { ratio: 1.2, shieldBreak: 0.3, color: '#fb7185' },
  weakpoint: { bonus: 0.35, color: '#fde68a' },
  overload: { ratio: 0.6, energy: 6, color: '#a5f3fc' },
} as const

export const REACTION_IDS: readonly ReactionId[] = ['thermal', 'weakpoint', 'overload']

function ready(e: Enemy): boolean {
  return !e.dead && e.reactionCd <= 0
}

/** ¿Choque Térmico? (quemadura activa + ralentización por hielo). */
export function thermalReady(e: Enemy): boolean {
  return ready(e) && e.burn !== null && e.chillTime > 0
}

/** ¿Punto Débil? (enemigo aturdido + impacta una flecha del Montaraz). */
export function weakPointReady(e: Enemy): boolean {
  return ready(e) && e.stunTime > 0
}

/** ¿Sobrecarga? (sangrado activo + golpe de rayo). */
export function overloadReady(e: Enemy): boolean {
  return ready(e) && e.bleedTime > 0
}

/** Marca la reacción en el enemigo (enfriamiento por enemigo). */
export function consumeReaction(e: Enemy): void {
  e.reactionCd = REACTIONS.cooldown
}
