import type { Enchant } from '../items/ItemCatalog'
import type { WeaponFamilyDef } from '../weaponStyles'
import type { Enemy } from './Enemy'

export type ProjectileKind = 'arrow' | 'fireball'
/** Quién lo disparó: los del héroe aplican quemadura de clase y encantamiento; los del grupo, el encantamiento de SU arma. */
export type ProjectileOwner = 'hero' | 'pet' | 'support'

export interface Projectile {
  kind: ProjectileKind
  x: number
  y: number
  speed: number
  damage: number
  crit: boolean
  /** Aplica quemadura al impactar (mago). */
  burn: boolean
  targetId: number
  age: number
  owner: ProjectileOwner
  /** Etiqueta flotante (nombre del espectador en ataques de apoyo). */
  label: string | null
  /** Encantamiento del arma de quien dispara (compañeros del grupo). */
  enchant: Enchant | null
  /** Familia del arma de un compañero (su mecánica) y su número de ataque; null en los del héroe. */
  family: WeaponFamilyDef | null
  seq: number
}

export interface ProjectileHit {
  projectile: Projectile
  enemy: Enemy
}

const SPEED: Readonly<Record<ProjectileKind, number>> = { arrow: 430, fireball: 300 }

/** Proyectiles horizontales del arquero y el mago. Aplican el daño al colisionar. */
export class ProjectileSystem {
  readonly projectiles: Projectile[] = []
  private readonly hits: ProjectileHit[] = []

  fire(
    kind: ProjectileKind,
    x: number,
    y: number,
    target: Enemy,
    damage: number,
    crit: boolean,
    burn: boolean,
    owner: ProjectileOwner = 'hero',
    label: string | null = null,
    enchant: Enchant | null = null,
    family: WeaponFamilyDef | null = null,
    seq = 0,
  ): void {
    this.projectiles.push({
      kind,
      x,
      y,
      speed: SPEED[kind],
      damage,
      crit,
      burn,
      targetId: target.id,
      age: 0,
      enchant,
      family,
      seq,
      owner,
      label,
    })
  }

  clear(): void {
    this.projectiles.length = 0
  }

  scroll(dx: number): void {
    for (const p of this.projectiles) p.x -= dx
  }

  /** Mueve los proyectiles y devuelve los que impactaron este frame. */
  update(dt: number, target: Enemy | null): readonly ProjectileHit[] {
    this.hits.length = 0
    let w = 0
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i]
      if (!p) continue
      p.age += dt
      p.x += p.speed * dt
      if (p.age > 3) continue
      // Sin objetivo vivo (entre enemigos de la oleada): sigue volando hasta que salga el siguiente.
      if (!target || target.dead) {
        this.projectiles[w++] = p
        continue
      }
      // Su objetivo murió antes del impacto: busca al siguiente de la fila (sin daño perdido).
      if (target.id !== p.targetId) p.targetId = target.id
      if (p.x >= target.x + 2) {
        this.hits.push({ projectile: p, enemy: target })
        continue
      }
      this.projectiles[w++] = p
    }
    this.projectiles.length = w
    return this.hits
  }
}
