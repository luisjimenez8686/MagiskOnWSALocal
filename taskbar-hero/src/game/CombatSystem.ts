import type { ClassConfig } from './classes/ClassRegistry'
import { COMBAT, HERO_BASE } from './config'
import { Enemy } from './entities/Enemy'
import type { Hero } from './entities/Hero'
import { ProjectileSystem, type Projectile } from './entities/ProjectileSystem'
import type { Fx } from './Fx'
import { randRange, type Rng } from './types'

/** Estadísticas efectivas del héroe en este instante (con buffs). */
export interface EffectiveStats {
  attack: number
  attackSpeed: number
  critChance: number
}

/** Lo que el combate necesita del mundo, sin depender de GameWorld directamente. */
export interface CombatHooks {
  effectiveStats(): EffectiveStats
  classConfig(): ClassConfig
  createNextEnemy(): Enemy
  onEnemyKilled(enemy: Enemy): void
  /** Desplazamiento del mundo cuando el héroe avanza anclado. */
  onScroll(dx: number): void
}

type DamageSource = 'auto' | 'manual' | 'burn' | 'extra'

const BURN_COLORS = ['#fb923c', '#f97316', '#fde047'] as const

/**
 * Bucle de combate automático: movimiento, rangos, ataques sincronizados con la animación,
 * proyectiles, quemaduras, muerte/reaparición del héroe y spawn de enemigos.
 */
export class CombatSystem {
  enemy: Enemy | null = null
  /** Enemigos reproduciendo su animación de muerte. */
  readonly dying: Enemy[] = []
  readonly projectiles = new ProjectileSystem()
  private spawnTimer = 0.5
  width = 800
  /** Modo Campamento: no aparecen enemigos nuevos y el héroe no avanza. */
  resting = false

  constructor(
    private readonly hero: Hero,
    private readonly fx: Fx,
    private readonly rng: Rng,
    private readonly hooks: CombatHooks,
  ) {}

  get anchorX(): number {
    return Math.round(this.width * HERO_BASE.anchorRatio)
  }

  private get spawnX(): number {
    return this.width + 4
  }

  /** Distancia entre el borde derecho del héroe y el izquierdo del enemigo. */
  private gap(): number {
    return this.enemy ? this.enemy.x - this.hero.right : Infinity
  }

  update(dt: number): void {
    const hero = this.hero
    const cls = this.hooks.classConfig()
    hero.tickBuffs(dt)
    const heroImpact = hero.tick(dt)

    if (hero.dead) {
      hero.reviveTimer -= dt
      if (hero.reviveTimer <= 0) this.reviveHero()
    }

    if (!this.enemy && !this.resting) {
      this.spawnTimer -= dt
      if (this.spawnTimer <= 0) this.spawn(this.hooks.createNextEnemy())
    }
    const enemy = this.enemy
    const enemyImpact = enemy ? enemy.tick(dt) : false

    // --- Movimiento ---
    let heroMoving = false
    if (!hero.dead && !hero.isAttacking && !this.resting) {
      let step = HERO_BASE.walkSpeed * dt
      if (enemy) step = Math.min(step, Math.max(0, this.gap() - cls.attackRange))
      if (step > 0.01) {
        heroMoving = true
        const toAnchor = Math.max(0, this.anchorX - hero.x)
        const own = Math.min(step, toAnchor)
        hero.x += own
        const scroll = step - own
        if (scroll > 0) this.scrollWorld(scroll)
      }
    }

    let enemyMoving = false
    if (enemy && !enemy.dead && !enemy.isAttacking) {
      const room = this.gap() - enemy.def.range
      if (room > 0.01) {
        enemyMoving = true
        const speed = room > COMBAT.approachDistance ? Math.max(enemy.def.speed, COMBAT.approachSpeed) : enemy.def.speed
        enemy.x -= Math.min(room, speed * dt)
      }
    }

    // --- Ataques ---
    const gap = this.gap()
    if (enemy && !enemy.dead && !hero.dead) {
      if (gap <= cls.attackRange + 0.5 && hero.attackCooldown <= 0 && !hero.isAttacking) {
        hero.beginAttack(this.hooks.effectiveStats().attackSpeed)
      }
      if (gap <= enemy.def.range + 0.5 && enemy.attackCooldown <= 0 && !enemy.isAttacking) {
        enemy.beginAttack(enemy.def.attackSpeed)
      }
    }
    if (heroImpact && enemy && !enemy.dead && !hero.dead) this.heroStrike(enemy, cls)
    if (enemyImpact && enemy && !enemy.dead && !hero.dead && this.gap() <= enemy.def.range + 6) {
      this.enemyStrike(enemy)
    }

    // --- Quemadura ---
    if (enemy && !enemy.dead) {
      const burn = enemy.tickBurn(dt)
      if (burn > 0) this.damageEnemy(enemy, burn, false, 'burn')
    }

    // --- Proyectiles ---
    const hits = this.projectiles.update(dt, this.enemy)
    for (const hit of hits) this.projectileHit(hit.projectile, hit.enemy, cls)
    for (const p of this.projectiles.projectiles) {
      if (p.kind === 'fireball' && this.rng() < 0.6) this.fx.particles.puff(p.x - 4, p.y, BURN_COLORS, 1, 1)
    }

    hero.settle(heroMoving)
    this.enemy?.settle(enemyMoving)

    // --- Enemigos muriendo ---
    let w = 0
    for (let i = 0; i < this.dying.length; i++) {
      const d = this.dying[i]
      if (!d) continue
      d.tick(dt)
      d.deathTime += dt
      if (!d.removable) this.dying[w++] = d
    }
    this.dying.length = w
  }

  private scrollWorld(dx: number): void {
    if (this.enemy) this.enemy.x -= dx
    for (const d of this.dying) d.x -= dx
    this.projectiles.scroll(dx)
    this.fx.scroll(dx)
    this.hooks.onScroll(dx)
  }

  private spawn(enemy: Enemy): void {
    enemy.x = this.spawnX
    enemy.feetY = this.hero.feetY
    this.enemy = enemy
  }

  /** Invoca un enemigo inmediatamente, retirando el actual sin recompensa (Jefe Pomodoro). */
  forceSpawn(enemy: Enemy): void {
    this.projectiles.clear()
    this.spawn(enemy)
  }

  private rollDamage(base: number): number {
    return Math.max(1, Math.round(base * randRange(this.rng, 1 - COMBAT.damageVariance, 1 + COMBAT.damageVariance)))
  }

  private heroStrike(enemy: Enemy, cls: ClassConfig): void {
    const stats = this.hooks.effectiveStats()
    const crit = this.rng() < stats.critChance
    const damage = this.rollDamage(stats.attack) * (crit ? HERO_BASE.critMultiplier : 1)
    if (cls.attackKind === 'melee') {
      this.damageEnemy(enemy, damage, crit, 'auto')
      return
    }
    const y = this.hero.centerY - 2
    this.projectiles.fire(cls.attackKind, this.hero.right, y, enemy, damage, crit, cls.burn !== null)
    if (crit && cls.extraArrowOnCrit > 0 && this.rng() < cls.extraArrowOnCrit) {
      // Sale un poco por detrás para que se vea como un segundo disparo.
      this.projectiles.fire('arrow', this.hero.right - 18, y - 4, enemy, this.rollDamage(stats.attack * 0.6), false, false)
    }
  }

  private projectileHit(p: Projectile, enemy: Enemy, cls: ClassConfig): void {
    if (p.kind === 'fireball') this.fx.particles.puff(enemy.x + 2, p.y, BURN_COLORS, 4, 4)
    this.damageEnemy(enemy, p.damage, p.crit, 'auto')
    if (p.burn && cls.burn && !enemy.dead) {
      const atk = this.hooks.effectiveStats().attack
      enemy.applyBurn(Math.max(1, Math.round(atk * cls.burn.damageRatio)), cls.burn.ticks, cls.burn.duration)
    }
  }

  private enemyStrike(enemy: Enemy): void {
    const hero = this.hero
    const damage = this.rollDamage(enemy.attack)
    const killed = hero.takeDamage(damage)
    this.fx.text(`-${damage}`, hero.centerX, hero.feetY - hero.height - 2, 'damage', '#f87171')
    this.fx.particles.hitSparks(hero.right - 3, hero.centerY, false)
    this.fx.shake.shake('light')
    this.fx.events.push({ type: 'hit', crit: false, target: 'hero' })
    if (killed) {
      hero.reviveTimer = HERO_BASE.reviveTime
      this.projectiles.clear()
      this.fx.text('¡Caído!', hero.centerX, hero.feetY - hero.height - 16, 'info')
      this.fx.events.push({ type: 'heroDown' })
    }
  }

  /** Golpe manual del jugador (clic sobre el enemigo). */
  manualHit(): boolean {
    const enemy = this.enemy
    if (!enemy || enemy.dead) return false
    const damage = Math.max(1, Math.round(this.hooks.effectiveStats().attack * COMBAT.manualHitRatio))
    this.damageEnemy(enemy, damage, false, 'manual')
    return true
  }

  private damageEnemy(enemy: Enemy, damage: number, crit: boolean, source: DamageSource): void {
    const killed = enemy.takeDamage(damage)
    const top = enemy.feetY - enemy.height - 2
    const tx = enemy.centerX + randRange(this.rng, -6, 6)
    if (source === 'burn') {
      this.fx.text(String(damage), tx, top, 'damage', '#fb923c')
      this.fx.particles.puff(enemy.centerX, enemy.centerY, BURN_COLORS, 3, 6)
    } else {
      this.fx.text(crit ? `${damage}!` : String(damage), tx, top, crit ? 'crit' : 'damage')
      if (crit) this.fx.bus.emit({ type: 'crit' })
      this.fx.particles.hitSparks(enemy.x + 3, enemy.centerY, crit)
      this.fx.shake.shake(crit ? 'medium' : 'light')
      this.fx.events.push(source === 'manual' ? { type: 'manualHit' } : { type: 'hit', crit, target: 'enemy' })
    }
    const lifesteal = this.hooks.classConfig().lifesteal
    if (lifesteal > 0 && !this.hero.dead) this.hero.heal(damage * lifesteal)
    if (killed) this.killEnemy(enemy)
  }

  private killEnemy(enemy: Enemy): void {
    this.fx.particles.deathBurst(enemy.centerX, enemy.centerY, enemy.def.color)
    if (enemy.def.isBoss) this.fx.shake.shake('heavy')
    this.fx.events.push({ type: 'enemyKilled', boss: enemy.def.isBoss })
    this.dying.push(enemy)
    this.enemy = null
    this.spawnTimer = COMBAT.respawnDelay
    this.projectiles.clear()
    this.hooks.onEnemyKilled(enemy)
  }

  private reviveHero(): void {
    this.hero.revive()
    this.fx.text('¡De pie!', this.hero.centerX, this.hero.feetY - this.hero.height - 6, 'heal')
    // Reinicia al enemigo actual (vida completa, desde el borde derecho).
    const current = this.enemy
    if (current) this.spawn(new Enemy(current.def, current.wave))
  }

  /** Reubica tras un cambio de tamaño. */
  resize(width: number, feetY: number): void {
    this.width = width
    if (this.enemy) {
      this.enemy.feetY = feetY
      this.enemy.x = Math.min(this.enemy.x, this.spawnX)
    }
    for (const d of this.dying) d.feetY = feetY
  }
}
