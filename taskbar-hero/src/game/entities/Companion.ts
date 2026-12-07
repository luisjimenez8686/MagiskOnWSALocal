import { AnimState } from '../graphics/SpriteAnimator'
import type { ClassId } from '../classes/ClassRegistry'

/**
 * Grupo de héroes: los tres héroes viajan juntos. El elegido es el líder (pelea al frente y recibe
 * los golpes); los otros dos lo siguen en fila, separados, y apoyan con su estilo:
 * - Paladín: Bendición, cura al líder.
 * - Montaraz: flechas.
 * - Archimago: bolas de fuego.
 * Su apoyo crece con SU Maestría, así que vale la pena subir a los tres. Lógica pura (sin DOM).
 */
export const PARTY = {
  /** Separación horizontal entre héroes (px): nunca se solapan (sprite de 48 px, cuerpo ~28 px). */
  spacing: 58,
  /** Distancia máxima líder → enemigo para que el grupo apoye. */
  range: 260,
  /** +5% de apoyo por nivel de Maestría del compañero (M20 = x2). */
  masteryPerLevel: 0.05,
  warrior: { interval: 2.5, healRatio: 0.025 },
  archer: { interval: 1.1, damageRatio: 0.13 },
  mage: { interval: 2.2, damageRatio: 0.3 },
} as const

/** Animación de ataque del compañero (s). */
const ATTACK_ANIM = 0.35

export class Companion {
  readonly anim = new AnimState()
  /** Ancho del cuerpo (sombra). */
  readonly width = 37
  centerX = 0
  feetY = 0
  private timer: number
  /** Velocidad de la familia de SU arma (arco corto más rápido, ballesta más lenta...). */
  speedMult = 1
  /** Ataques hechos (para las mecánicas «cada N»). */
  seq = 0

  constructor(
    readonly classId: ClassId,
    /** Puesto en la fila detrás del líder (1 = justo detrás). */
    readonly slot: number,
  ) {
    // Desfase para que no disparen a la vez.
    this.timer = 0.6 * slot
  }

  get interval(): number {
    return PARTY[this.classId].interval / this.speedMult
  }

  /** Sigue al líder en su puesto. Devuelve true cuando le toca actuar. */
  update(dt: number, leaderCenterX: number, feetY: number, moving: boolean, canAct: boolean): boolean {
    this.anim.update(dt)
    this.feetY = feetY
    const target = leaderCenterX - PARTY.spacing * this.slot
    const diff = target - this.centerX
    this.centerX += Math.abs(diff) < 1 ? diff : diff * Math.min(1, dt * 8)
    if (this.anim.looping || this.anim.finished) this.anim.loop(moving ? 'walk' : 'idle')
    if (!canAct) {
      this.timer = Math.max(this.timer, 0.3)
      return false
    }
    this.timer -= dt
    if (this.timer > 0) return false
    this.timer = this.interval
    this.seq++
    this.anim.play('attack', ATTACK_ANIM)
    return true
  }
}

/** Multiplicador de apoyo de un compañero según su Maestría. */
export function companionMult(masteryLevel: number): number {
  return 1 + Math.max(0, masteryLevel) * PARTY.masteryPerLevel
}

/** DPS de apoyo de un compañero como fracción del ataque del líder (para el Poder). */
export function partyDpsRatio(classId: ClassId, mastery: number): number {
  if (classId === 'archer') return (PARTY.archer.damageRatio / PARTY.archer.interval) * companionMult(mastery)
  if (classId === 'mage') return (PARTY.mage.damageRatio / PARTY.mage.interval) * companionMult(mastery)
  return 0
}
