import type { ClassId } from '../classes/ClassRegistry'
import type { PathBranch } from '../classes/HeroPath'

/**
 * Habilidades Definitivas por clase (sustituyen al antiguo Frenesí). Lógica pura.
 *
 * Energía 0–100: +2 por pulso de actividad, +4 por ataque del héroe y +8 por enemigo derrotado
 * (escalada por la Torre Arcana y la Piedra de Afilar). Al 100% se lanza sola si Auto-Ultimate está
 * activo y hay un enemigo vivo en rango (nunca al aire); si no, espera al botón [⚡ ULT].
 *
 * El lanzamiento es una línea de tiempo: el estado visual (`cast`) lo lee `UltimateRenderer` y los
 * impactos se devuelven al mundo en `update` para que aplique daño, curación y estados.
 */

export type UltimateKind = 'holy' | 'arrowRain' | 'meteor' | 'banner' | 'hunterShot' | 'timeRift'

export const ULTIMATE_BY_CLASS: Readonly<Record<ClassId, UltimateKind>> = {
  warrior: 'holy',
  archer: 'arrowRain',
  mage: 'meteor',
}

/** Definitivas alternativas (B) del Grimorio. */
export const ULTIMATE_B_BY_CLASS: Readonly<Record<ClassId, UltimateKind>> = {
  warrior: 'banner',
  archer: 'hunterShot',
  mage: 'timeRift',
}

export function ultimateFor(classId: ClassId, branch: PathBranch): UltimateKind {
  return branch === 'B' ? ULTIMATE_B_BY_CLASS[classId] : ULTIMATE_BY_CLASS[classId]
}

export interface UltimateDef {
  kind: UltimateKind
  name: string
  /** Duración de la animación principal (s). */
  duration: number
  /** Momentos de impacto (s desde el inicio). */
  impacts: readonly number[]
  /** Multiplicador de ataque por impacto. */
  damageRatio: number
}

export const ULTIMATES: Readonly<Record<UltimateKind, UltimateDef>> = {
  holy: { kind: 'holy', name: 'Golpe Sagrado', duration: 0.9, impacts: [0.5], damageRatio: 4.5 },
  arrowRain: {
    kind: 'arrowRain',
    name: 'Lluvia de Flechas',
    duration: 1.3,
    impacts: [0.4, 0.56, 0.72, 0.88, 1.04, 1.2],
    damageRatio: 0.85,
  },
  meteor: { kind: 'meteor', name: 'Meteorito', duration: 1.2, impacts: [0.8], damageRatio: 5.5 },
  banner: { kind: 'banner', name: 'Estandarte del Rey', duration: 1, impacts: [0.55], damageRatio: 2.2 },
  hunterShot: { kind: 'hunterShot', name: 'Disparo del Cazador', duration: 1.1, impacts: [0.75], damageRatio: 4.2 },
  timeRift: { kind: 'timeRift', name: 'Grieta Temporal', duration: 6, impacts: [1.5, 3, 4.5, 6], damageRatio: 0.8 },
}

/** Descripción corta (Grimorio y ficha de clase). */
export const ULTIMATE_TEXT: Readonly<Record<UltimateKind, string>> = {
  holy: 'Pilar de luz del 450% (crítico seguro), cura el 30% y +30% de velocidad 5 s.',
  arrowRain: '6 flechas del 85% y el enemigo queda vulnerable (+25% de daño) 5 s.',
  meteor: 'Meteorito del 550% y quemadura del 35% x5 en 5 s.',
  banner: 'Golpe del 220%, escudo del 35% de la vida 8 s y +35% de daño y velocidad 8 s.',
  hunterShot: 'Tiro del 420% con crítico seguro que ignora escudos; +35 de energía si remata.',
  timeRift: '6 s: el enemigo ataca un 60% más lento, 4 pulsos (320% en total), el grupo ataca al doble y tus enfriamientos corren x2.',
}

export const ULTIMATE = {
  max: 100,
  perPulse: 2,
  perAttack: 4,
  perKill: 8,
  holy: { healRatio: 0.3, hasteMult: 1.3, hasteSeconds: 5 },
  arrowRain: { vulnerableMult: 1.25, vulnerableSeconds: 5 },
  meteor: { burnTicks: 5, burnSeconds: 5, burnRatio: 0.35, craterSeconds: 1.5 },
  banner: { shieldRatio: 0.35, seconds: 8, mult: 1.35 },
  hunterShot: { energyOnKill: 35 },
  timeRift: { seconds: 6, enemyAttackSpeedMult: 0.4, companionRate: 2, cooldownRate: 2 },
  /** Al cambiar de Definitiva la energía se recorta a este valor. */
  switchEnergyCap: 50,
} as const

/** Lanzamiento en curso (lo dibuja el renderer). */
export interface UltimateCast {
  kind: UltimateKind
  time: number
  /** Centro X del objetivo en coordenadas de juego (se desplaza con el mundo). */
  targetX: number
  /** X del héroe al lanzar. */
  heroX: number
  /** Impactos ya aplicados. */
  hitsDone: number
}

/** Impacto pendiente que el mundo debe aplicar este frame. */
export interface UltimateImpact {
  kind: UltimateKind
  index: number
  damageRatio: number
  /** Último impacto del lanzamiento. */
  final: boolean
}

export class UltimateSystem {
  energy = 0
  cast: UltimateCast | null = null
  /** Cráter incandescente del Meteorito (s restantes) y su posición. */
  craterTime = 0
  craterX = 0
  /** Multiplicador de carga (Torre Arcana, Piedra de Afilar). */
  chargeMult = 1
  /** Multiplicador temporal (clima: Tormenta para el Archimago). */
  weatherMult = 1

  get ready(): boolean {
    return this.energy >= ULTIMATE.max
  }

  get casting(): boolean {
    return this.cast !== null
  }

  get ratio(): number {
    return Math.min(1, this.energy / ULTIMATE.max)
  }

  /** Suma energía (no carga mientras se lanza). */
  charge(amount: number): void {
    if (this.cast) return
    this.energy = Math.min(ULTIMATE.max, this.energy + amount * this.chargeMult * this.weatherMult)
  }

  /** Empieza el lanzamiento si hay energía. Devuelve false si no se pudo. */
  begin(kind: UltimateKind, heroX: number, targetX: number): boolean {
    if (!this.ready || this.cast) return false
    this.energy = 0
    this.cast = { kind, time: 0, targetX, heroX, hitsDone: 0 }
    return true
  }

  /** Avanza la línea de tiempo y devuelve los impactos que tocan este frame. */
  update(dt: number, out: UltimateImpact[]): void {
    out.length = 0
    if (this.craterTime > 0) this.craterTime = Math.max(0, this.craterTime - dt)
    const c = this.cast
    if (!c) return
    c.time += dt
    const def = ULTIMATES[c.kind]
    while (c.hitsDone < def.impacts.length && c.time >= (def.impacts[c.hitsDone] ?? Infinity)) {
      out.push({ kind: c.kind, index: c.hitsDone, damageRatio: def.damageRatio, final: c.hitsDone === def.impacts.length - 1 })
      c.hitsDone++
      if (c.kind === 'meteor') {
        this.craterTime = ULTIMATE.meteor.craterSeconds
        this.craterX = c.targetX
      }
    }
    if (c.time >= def.duration && c.hitsDone >= def.impacts.length) this.cast = null
  }

  /** El objetivo sigue al nuevo enemigo/posición (p. ej. si el primero murió en la ráfaga). */
  retarget(x: number): void {
    if (this.cast) this.cast.targetX = x
  }

  scroll(dx: number): void {
    if (this.cast) {
      this.cast.targetX -= dx
      this.cast.heroX -= dx
    }
    this.craterX -= dx
  }

  /** Cancela el lanzamiento (viaje, reinicio). */
  reset(keepEnergy = true): void {
    this.cast = null
    this.craterTime = 0
    if (!keepEnergy) this.energy = 0
  }
}
