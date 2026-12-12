import { t } from '../i18n'
import { MAX_PET_STAGE, PET_EVOLUTION } from './entities/PetSystem'
import type { ClassConfig } from './classes/ClassRegistry'
import { COMBAT, EXPEDITION, GAME_FEEL, HERO_BASE } from './config'
import { Enemy } from './entities/Enemy'
import { BOSS_TUNING } from './entities/EnemyRegistry'
import type { Hero } from './entities/Hero'
import { ProjectileSystem, type Projectile, type ProjectileKind, type ProjectileOwner } from './entities/ProjectileSystem'
import type { Fx } from './Fx'
import type { SlashPalette, SlashShape } from './graphics/SlashFx'
import { ENCHANT_EFFECTS, ENCHANTS } from './items/ForgeSystem'
import { MYTHIC_TUNING, type EquipmentBonuses } from './items/ItemCatalog'
import type { Enchant } from './items/ItemCatalog'
import type { SkillSet } from './classes/HeroPath'
import { randRange, type Rng } from './types'
import type { WeaponFamilyDef } from './weaponStyles'
import { consumeReaction, overloadReady, REACTIONS, thermalReady, weakPointReady, type ReactionId } from './SynergySystem'

/** Estadísticas efectivas del héroe en este instante (con buffs). */
export interface EffectiveStats {
  attack: number
  attackSpeed: number
  critChance: number
  /** Multiplicador de crítico (base x2 + talentos). */
  critMultiplier: number
}

/** Lo que el combate necesita del mundo, sin depender de GameWorld directamente. */
export interface CombatHooks {
  effectiveStats(): EffectiveStats
  classConfig(): ClassConfig
  createNextEnemy(): Enemy
  /** ¿Quedan enemigos de la oleada por poner en la fila? */
  canQueue(): boolean
  onEnemyKilled(enemy: Enemy): void
  /** Desplazamiento del mundo cuando el héroe avanza anclado. */
  onScroll(dx: number): void
  /** Encantamiento del arma equipada. */
  enchant(): Enchant | null
  /** Robo de vida extra temporal (clima: Ceniza para el Paladín). */
  lifestealBonus(): number
  /** Multiplicador de la velocidad de ataque enemiga (clima: Ventisca -20%). */
  enemyAttackSpeedMult(): number
  /** Bonus de daño contra este enemigo (hitos del bestiario). */
  damageMult(enemy: Enemy): number
  /** Multiplicador de la quemadura del encantamiento de fuego (Set Forja del Dragón). */
  fireEnchantMult(): number
  /** El héroe cayó ante `enemy` (las expediciones retroceden al tramo 1 si era el Jefe). */
  onHeroDown(enemy: Enemy): void
  /** Defensa, resistencia a jefes y pasivas míticas del equipo. */
  equipment(): EquipmentBonuses
  /** El héroe asestó un ataque automático (carga la Definitiva). */
  onHeroAttack(): void
  /** Habilidades del Camino del Héroe desbloqueadas. */
  skills(): SkillSet
  /** Probabilidad de bloquear un golpe por completo (Maestría del Paladín). */
  blockChance(): number
  /** Familia del arma del líder (cadencia, daño y mecánica propia). */
  family(): WeaponFamilyDef
  /** Parada a tiempo del golpe avisado de un jefe (energía, estadística, logros). */
  onParry(perfect: boolean): void
  /** Reacción Elemental disparada (estadística y Energía de la Sobrecarga). */
  onReaction(kind: ReactionId): void
}

/** Resultado de intentar una parada (clic en el líder durante el aviso de un jefe). */
export type ParryResult = 'none' | 'early' | 'parried' | 'perfect'

const SLASH_SHAPE: Readonly<Record<ClassConfig['attackKind'], SlashShape>> = { melee: 'arc', arrow: 'streak', fireball: 'burst' }

type DamageSource = 'auto' | 'manual' | 'burn' | 'extra' | 'pet' | 'army' | 'counter'

const REGEN_COLORS = ['#4ade80', '#86efac', '#16a34a'] as const
const REACTION_COLORS: Readonly<Record<ReactionId, readonly string[]>> = {
  thermal: ['#fb7185', '#7dd3fc', '#fde047', '#ffffff'],
  weakpoint: ['#fde68a', '#fbbf24', '#ffffff'],
  overload: ['#a5f3fc', '#fde047', '#ef4444', '#ffffff'],
}
const FIRE_BREATH = ['#fde047', '#fb923c', '#ef4444', '#fff7cc'] as const
const ICE_BREATH = ['#e0f2fe', '#7dd3fc', '#ffffff', '#38bdf8'] as const
const TIDAL_SPRAY = ['#ccfbf1', '#5eead4', '#0e7490', '#ffffff'] as const
const ECLIPSE_COLORS = ['#4c1d95', '#a21caf', '#fde68a', '#1e1b4b'] as const
const BURN_COLORS = ['#fb923c', '#f97316', '#fde047'] as const
const DAWN_COLORS = ['#fff7cc', '#fde68a', '#ffffff'] as const
const STORM_COLORS = ['#e0f2fe', '#a5b4fc', '#facc15'] as const
const METEOR_COLORS = ['#f43f5e', '#fb923c', '#fde047', '#7c2d12'] as const
const SHIELD_COLORS = ['#c4b5fd', '#f5f3ff', '#a78bfa'] as const
const SKILL_COLORS = ['#fde68a', '#ffffff', '#facc15'] as const
const HEAL_COLORS = ['#86efac', '#bbf7d0', '#ffffff'] as const
const BLEED_COLORS = ['#dc2626', '#7f1d1d', '#f87171'] as const
const QUAKE_COLORS = ['#a8a29e', '#78716c', '#fde68a'] as const
const ARC_COLORS = ['#e0f2fe', '#a5b4fc', '#fde047'] as const
const RUNE_COLORS = ['#c084fc', '#f0abfc', '#fde68a'] as const
const PARRY_COLORS = ['#ffffff', '#fde68a', '#e2e8f0'] as const
const POISON_COLORS = ['#84cc16', '#4d7c0f', '#bef264'] as const

/**
 * Bucle de combate automático: movimiento, rangos, ataques sincronizados con la animación,
 * proyectiles, quemaduras, muerte/reaparición del héroe y spawn de enemigos.
 */
export class CombatSystem {
  enemy: Enemy | null = null
  /** Resto de la oleada: esperan en fila detrás del enemigo que pelea (no atacan). */
  readonly queue: Enemy[] = []
  /** Enemigos reproduciendo su animación de muerte. */
  readonly dying: Enemy[] = []
  readonly projectiles = new ProjectileSystem()
  private spawnTimer = 0.5
  /** Último ataque que ya activó efectos "cada N" (la flecha extra no los repite). */
  private lastProc = -1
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
      if (this.spawnTimer <= 0) {
        // El siguiente de la fila toma el relevo; si no hay, llega uno nuevo.
        const next = this.queue.shift()
        if (next) this.enemy = next
        else this.spawn(this.hooks.createNextEnemy())
        this.fillQueue()
      }
    }
    this.moveQueue(dt)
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
      if (gap <= enemy.def.range + 0.5 && enemy.attackCooldown <= 0 && !enemy.isAttacking && enemy.telegraphTime <= 0) {
        const speed = enemy.attackSpeedNow(ENCHANT_EFFECTS.ice.attackSpeedMult) * this.hooks.enemyAttackSpeedMult()
        if (enemy.def.isBoss && ++enemy.bossSwings % GAME_FEEL.bossTelegraphEvery === 0) this.beginTelegraph(enemy, speed)
        else enemy.beginAttack(speed)
      }
    }
    if (enemy && enemy.telegraphTime > 0) this.tickTelegraph(enemy, dt)
    if (heroImpact && enemy && !enemy.dead && !hero.dead) this.heroStrike(enemy, cls)
    if (enemyImpact && enemy && !enemy.dead && !hero.dead && this.gap() <= enemy.def.range + 6) {
      this.enemyStrike(enemy)
    }

    // --- Quemadura, Hielo y habilidades de jefe ---
    if (enemy && !enemy.dead) {
      this.tickBossAbility(enemy, dt)
      enemy.tickChill(dt)
      const burn = enemy.tickBurn(dt)
      if (burn > 0) this.damageEnemy(enemy, burn, false, 'burn')
      const bleed = enemy.tickBleed(dt)
      if (bleed > 0 && !enemy.dead) {
        this.fx.particles.puff(enemy.centerX, enemy.centerY, BLEED_COLORS, 2, 5)
        this.damageEnemy(enemy, bleed, false, 'burn')
      }
      const rune = enemy.tickRune(dt)
      if (rune > 0 && !enemy.dead) {
        this.fx.particles.puff(enemy.centerX, enemy.feetY - 4, RUNE_COLORS, 12, enemy.width / 2)
        this.fx.text(t('cb.rune'), enemy.centerX, enemy.bounds.y - 16, 'info', '#f0abfc')
        this.fx.events.push({ type: 'weaponProc', mechanic: 'rune' })
        this.damageEnemy(enemy, this.rollDamage(rune), false, 'extra')
      }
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

  /** Llena la fila con el resto de la oleada (hasta `EXPEDITION.visibleQueue`). */
  private fillQueue(): void {
    if (this.resting || !this.enemy) return
    while (this.queue.length < EXPEDITION.visibleQueue && this.hooks.canQueue()) {
      const e = this.hooks.createNextEnemy()
      const prev = this.queue[this.queue.length - 1] ?? this.enemy
      e.x = Math.max(this.spawnX, prev.x + prev.width + 10)
      e.feetY = this.hero.feetY
      this.queue.push(e)
    }
  }

  /** La fila avanza detrás del enemigo actual, cada uno a su hueco. */
  private moveQueue(dt: number): void {
    let prev: Enemy | null = this.enemy
    for (const e of this.queue) {
      e.tick(dt)
      e.tickChill(dt)
      let moving = false
      if (prev) {
        const room = e.x - (prev.x + prev.width + 10)
        if (room > 0.01) {
          moving = true
          const speed = room > COMBAT.approachDistance ? Math.max(e.def.speed, COMBAT.approachSpeed) : e.def.speed
          e.x -= Math.min(room, speed * dt)
        }
      }
      e.settle(moving)
      prev = e
    }
  }

  /** Retira la oleada en pantalla (caída del héroe, viaje, Ascensión). */
  clearWave(): void {
    this.enemy = null
    this.queue.length = 0
    this.projectiles.clear()
  }

  /** Retrasa la llegada del siguiente enemigo (pausa entre oleadas). */
  delaySpawn(seconds: number): void {
    this.spawnTimer = Math.max(this.spawnTimer, seconds)
  }

  private scrollWorld(dx: number): void {
    if (this.enemy) this.enemy.x -= dx
    for (const q of this.queue) q.x -= dx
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
    // El enemigo que peleaba vuelve a la fila: la oleada sigue tras el Jefe Pomodoro.
    const current = this.enemy
    if (current && !current.dead) this.queue.unshift(current)
    this.spawn(enemy)
  }

  private rollDamage(base: number): number {
    return Math.max(1, Math.round(base * randRange(this.rng, 1 - COMBAT.damageVariance, 1 + COMBAT.damageVariance)))
  }

  /** ¿Hay un enemigo vivo al alcance del héroe? (la Definitiva nunca se lanza al aire) */
  get enemyInRange(): boolean {
    const e = this.enemy
    return !!e && !e.dead && !this.hero.dead && this.gap() <= this.hooks.classConfig().attackRange + 24
  }

  /**
   * Impacto de una Definitiva sobre el enemigo actual. `crit`: 'force' (Golpe Sagrado) o 'roll'.
   * Devuelve el daño infligido (0 si no hay enemigo).
   */
  ultimateStrike(ratio: number, crit: 'force' | 'roll', ignoreShield = false): number {
    const enemy = this.enemy
    if (!enemy || enemy.dead) return 0
    const stats = this.hooks.effectiveStats()
    const isCrit = crit === 'force' || this.rng() < stats.critChance
    const damage = this.rollDamage(stats.attack * ratio) * (isCrit ? stats.critMultiplier : 1)
    const dealt = Math.max(1, Math.round(damage * this.hooks.damageMult(enemy)))
    // Disparo del Cazador: atraviesa el escudo sin gastarlo.
    const shield = enemy.shield
    if (ignoreShield) enemy.shield = 0
    this.damageEnemy(enemy, damage, isCrit, 'auto')
    if (ignoreShield && !enemy.dead) enemy.shield = shield
    return dealt
  }

  /** Multiplicador de daño de las habilidades (primer golpe y remate). */
  private skillDamageMult(enemy: Enemy): number {
    const sk = this.hooks.skills()
    let m = enemy.heroHits === 0 ? sk.openingMult : 1
    if (sk.execute && enemy.hp / Math.max(1, enemy.maxHp) < sk.execute.below) m *= sk.execute.mult
    // Fervor del Cruzado: golpes seguidos al mismo enemigo.
    if (sk.ramp) m *= 1 + Math.min(sk.ramp.max, enemy.heroHits * sk.ramp.perHit)
    return m
  }

  /** Efectos "cada N ataques": golpe extra y aturdimiento (una vez por ataque). */
  private skillProcs(enemy: Enemy, attack: number): void {
    const sk = this.hooks.skills()
    const count = this.hero.attackCount
    if (count === this.lastProc) return
    this.lastProc = count
    if (sk.stagger && count % sk.stagger.n === 0 && !enemy.dead) {
      enemy.attackCooldown += sk.stagger.delay
      enemy.stunTime = Math.max(enemy.stunTime, sk.stagger.delay)
      this.fx.text(t('cb.stunned'), enemy.centerX, enemy.bounds.y - 14, 'info', '#fde68a')
    }
    if (sk.everyNth && count % sk.everyNth.n === 0 && !enemy.dead) {
      this.fx.particles.puff(enemy.centerX, enemy.centerY, SKILL_COLORS, 6, 5)
      this.damageEnemy(enemy, this.rollDamage(attack * sk.everyNth.ratio), false, 'extra')
    }
    // --- Rama B del Grimorio ---
    if (enemy.dead) return
    if (sk.markMult > 1) enemy.expose(sk.markMult, 3)
    if (sk.sunder && count % sk.sunder.n === 0) {
      enemy.expose(sk.sunder.mult, sk.sunder.seconds)
      this.fx.particles.puff(enemy.centerX, enemy.centerY, QUAKE_COLORS, 4, 5)
    }
    if (sk.poison && count % sk.poison.n === 0) {
      enemy.applyBurn(Math.max(1, Math.round(attack * sk.poison.ratio)), sk.poison.ticks, sk.poison.duration)
      this.tryThermal(enemy)
      this.fx.particles.puff(enemy.centerX, enemy.centerY, POISON_COLORS, 4, 5)
    }
    if (sk.frostTrap && count % sk.frostTrap.n === 0) {
      enemy.attackCooldown += sk.frostTrap.delay
      enemy.chillTime = Math.max(enemy.chillTime, 2)
      this.tryThermal(enemy)
      this.fx.particles.puff(enemy.centerX, enemy.feetY - 4, ICE_BREATH, 6, enemy.width / 3)
    }
    if (sk.regen && count % sk.regen.n === 0 && !this.hero.dead) this.hero.heal(this.hero.maxHp * sk.regen.heal)
    if (sk.burst && count % sk.burst.n === 0) {
      this.fx.particles.puff(enemy.centerX, enemy.feetY - 4, METEOR_COLORS, 10, enemy.width / 2)
      this.fx.shake.shake('medium')
      this.damageEnemy(enemy, this.rollDamage(attack * sk.burst.ratio), false, 'extra')
    }
  }

  /** Tajo Amplio / Flecha Perforante / Explosión Ígnea: alcanza al siguiente de la fila. */
  private cleave(enemy: Enemy, damage: number): void {
    const ratio = this.hooks.skills().cleaveRatio
    const next = this.queue[0]
    if (ratio <= 0 || !next || next.dead || next.x - enemy.right > 70) return
    this.fx.particles.puff(next.centerX, next.centerY, SKILL_COLORS, 3, 4)
    this.damageEnemy(next, Math.max(1, Math.round(damage * ratio)), false, 'extra')
  }

  private heroStrike(enemy: Enemy, cls: ClassConfig): void {
    this.hooks.onHeroAttack()
    this.hero.attackCount++
    const stats = this.hooks.effectiveStats()
    const crit = this.rng() < stats.critChance
    const fam = this.hooks.family()
    const count = this.hero.attackCount
    const sk = this.hooks.skills()
    const damage =
      this.rollDamage(stats.attack) *
      (crit ? stats.critMultiplier * sk.critBoost : 1) *
      this.skillDamageMult(enemy) *
      this.familyDamageMult(fam, enemy, count)
    // Manto de Fe: escudo al golpear (con enfriamiento).
    if (sk.faithShield && this.hero.faithCooldown <= 0) {
      this.hero.faithCooldown = sk.faithShield.cooldown
      this.hero.shield = Math.max(this.hero.shield, Math.round(this.hero.maxHp * sk.faithShield.ratio))
      this.fx.particles.puff(this.hero.centerX, this.hero.centerY, SHIELD_COLORS, 6, this.hero.width / 2)
    }
    enemy.heroHits++
    if (cls.attackKind === 'melee') {
      this.damageEnemy(enemy, damage, crit, 'auto')
      if (!enemy.dead) this.cleave(enemy, damage)
      this.familyAfterHit(fam, enemy, damage, stats.attack, count)
      this.skillProcs(enemy, stats.attack)
      this.applyEnchant(enemy, stats.attack)
      this.applyMythic(enemy, stats.attack)
      return
    }
    const y = this.hero.centerY - 2
    this.projectiles.fire(cls.attackKind, this.hero.right, y, enemy, damage, crit, cls.burn !== null)
    if (crit && cls.extraArrowOnCrit > 0 && this.rng() < cls.extraArrowOnCrit) {
      // Sale un poco por detrás para que se vea como un segundo disparo.
      this.projectiles.fire('arrow', this.hero.right - 18, y - 4, enemy, this.rollDamage(stats.attack * 0.6), false, false)
    }
    this.familyOnFire(fam, enemy, damage, this.hero.right, y)
  }

  /** Multiplicador previo al golpe de la familia (Tajo Pesado, Descarga Fluida). */
  familyDamageMult(fam: WeaponFamilyDef, enemy: Enemy, count: number): number {
    const m = fam.mechanic
    if (m.kind === 'heavy') return count % m.n === 0 ? m.mult : 1
    if (m.kind === 'flow') return 1 + Math.min(m.max, enemy.flowHits * m.perHit)
    return 1
  }

  /** Ráfaga Doble al disparar (líder o compañero con arco corto). */
  familyOnFire(fam: WeaponFamilyDef, enemy: Enemy, damage: number, x: number, y: number, owner: ProjectileOwner = 'hero'): void {
    const m = fam.mechanic
    if (m.kind !== 'double' || this.rng() >= m.chance) return
    this.projectiles.fire('arrow', x - 14, y + 3, enemy, Math.max(1, Math.round(damage * m.ratio)), false, false, owner, null, null)
  }

  /** Mecánica de la familia tras impactar. `attack`: base para sangrados y runas; `count`: nº de ataque. */
  private familyAfterHit(fam: WeaponFamilyDef, enemy: Enemy, damage: number, attack: number, count: number): void {
    const m = fam.mechanic
    const next = this.queue[0]
    const nextInReach = !!next && !next.dead && next.x - enemy.right <= 70
    switch (m.kind) {
      case 'heavy':
        if (count % m.n === 0) {
          this.fx.particles.puff(enemy.centerX, enemy.centerY, SKILL_COLORS, 6, enemy.width / 2)
          this.fx.events.push({ type: 'weaponProc', mechanic: 'heavy' })
          if (nextInReach && next) this.damageEnemy(next, Math.max(1, Math.round(damage * m.cleaveRatio)), false, 'extra')
        }
        break
      case 'bleed':
        if (!enemy.dead) enemy.addBleed(attack * m.perStack, m.maxStacks, m.duration)
        break
      case 'quake':
        if (count % m.n === 0 && !enemy.dead) {
          enemy.attackCooldown += m.stun
          enemy.stunTime = Math.max(enemy.stunTime, m.stun)
          if (enemy.shield > 0) enemy.shield = Math.max(0, enemy.shield - Math.round(enemy.maxShield * m.shieldBreak))
          this.fx.particles.puff(enemy.centerX, enemy.feetY - 2, QUAKE_COLORS, 10, enemy.width / 2)
          this.fx.text(t('cb.seismic'), enemy.centerX, enemy.bounds.y - 14, 'info', '#fde68a')
          this.fx.shake.shake('medium')
          this.fx.events.push({ type: 'weaponProc', mechanic: 'quake' })
        }
        break
      case 'pierce':
        if (nextInReach && next) this.damageEnemy(next, Math.max(1, Math.round(damage * m.ratio)), false, 'extra')
        break
      case 'shieldbreaker':
        if (!enemy.dead) {
          if (enemy.shield > 0) enemy.shield = Math.max(0, enemy.shield - Math.round(damage * (m.shieldMult - 1)))
          enemy.expose(m.exposedMult, m.exposedTime)
        }
        break
      case 'flow':
        enemy.flowHits++
        break
      case 'arc':
        if (this.rng() < m.chance) {
          const target = nextInReach && next ? next : enemy
          if (!target.dead) {
            this.fx.particles.puff(target.centerX, target.feetY - target.height, ARC_COLORS, 5, 4)
            this.fx.events.push({ type: 'weaponProc', mechanic: 'arc' })
            this.damageEnemy(target, this.rollDamage(attack * m.ratio), false, 'extra')
            this.reactLightning(target)
          }
        }
        break
      case 'rune':
        if (count % m.n === 0 && !enemy.dead) {
          enemy.plantRune(attack * m.ratio, m.delay)
          this.fx.particles.puff(enemy.centerX, enemy.feetY - 2, RUNE_COLORS, 4, enemy.width / 3)
        }
        break
      case 'parry':
      case 'double':
        break
    }
  }

  private projectileHit(p: Projectile, enemy: Enemy, cls: ClassConfig): void {
    if (p.kind === 'fireball') this.fx.particles.puff(enemy.x + 2, p.y, BURN_COLORS, 4, 4)
    if (p.label) this.fx.text(p.label, enemy.centerX, enemy.feetY - enemy.height - 18, 'info', '#c4b5fd')
    // Punto Débil: flecha del Montaraz (líder o compañero) contra un enemigo aturdido.
    const ranger = p.kind === 'arrow' && (p.owner === 'support' || (p.owner === 'hero' && cls.attackKind === 'arrow'))
    if (ranger && weakPointReady(enemy)) {
      consumeReaction(enemy)
      const cm = this.hooks.effectiveStats().critMultiplier
      p.damage = Math.max(1, Math.round(p.damage * (p.crit ? 1 : cm) * (1 + REACTIONS.weakpoint.bonus)))
      p.crit = true
      this.reactionFx(enemy, 'weakpoint')
    }
    this.damageEnemy(enemy, p.damage, p.crit, p.owner === 'hero' ? 'auto' : 'pet')
    if (p.owner === 'hero' && p.label === null) this.cleave(enemy, p.damage)
    // Compañeros: heredan el encantamiento de SU arma (escalado con el daño del proyectil).
    if (p.owner === 'support' && p.enchant && !enemy.dead) this.applyEnchantOf(p.enchant, enemy, p.damage)
    // Dragón Ancestral: su bola de fuego quema (ticks del % del daño de la bola).
    if (p.owner === 'pet' && p.enchant === 'fire' && !enemy.dead) {
      const d = PET_EVOLUTION.dragon[MAX_PET_STAGE]
      enemy.applyBurn(Math.max(1, Math.round(p.damage * d.burnRatio)), d.burnTicks, d.burnTicks)
    }
    // Compañeros: también la mecánica de SU familia de arma.
    if (p.owner === 'support' && p.family) this.familyAfterHit(p.family, enemy, p.damage, p.damage, p.seq)
    if (p.owner !== 'hero' || p.label !== null) return
    const atk = this.hooks.effectiveStats().attack
    this.familyAfterHit(this.hooks.family(), enemy, p.damage, atk, this.hero.attackCount)
    if (enemy.dead) return
    this.skillProcs(enemy, atk)
    if (p.burn && cls.burn) {
      enemy.applyBurn(Math.max(1, Math.round(atk * cls.burn.damageRatio * this.hooks.skills().burnMult)), cls.burn.ticks, cls.burn.duration)
      this.tryThermal(enemy)
    }
    this.applyEnchant(enemy, atk)
    this.applyMythic(enemy, atk)
  }

  /** Pasivas de las armas Míticas tras un golpe automático del héroe. */
  private applyMythic(enemy: Enemy, attack: number): void {
    const passives = this.hooks.equipment().passives
    if (passives.length === 0 || enemy.dead) return
    if (passives.includes('dawnStrike') && this.rng() < MYTHIC_TUNING.dawnStrike.chance) {
      this.fx.particles.puff(enemy.centerX, enemy.bounds.y, DAWN_COLORS, 6, 4)
      this.damageEnemy(enemy, this.rollDamage(attack * MYTHIC_TUNING.dawnStrike.damageRatio), false, 'extra')
    }
    if (!enemy.dead && passives.includes('chainLightning') && this.rng() < MYTHIC_TUNING.chainLightning.chance) {
      this.fx.particles.puff(enemy.centerX, enemy.feetY - enemy.height, STORM_COLORS, 6, 3)
      this.damageEnemy(enemy, this.rollDamage(attack * MYTHIC_TUNING.chainLightning.damageRatio), false, 'extra')
      this.reactLightning(enemy)
    }
    if (!enemy.dead && passives.includes('meteor')) {
      this.hero.meteorCounter++
      if (this.hero.meteorCounter >= MYTHIC_TUNING.meteor.every) {
        this.hero.meteorCounter = 0
        this.fx.particles.puff(enemy.centerX, enemy.feetY - 4, METEOR_COLORS, 12, enemy.width / 2)
        this.fx.shake.shake('medium')
        this.damageEnemy(enemy, this.rollDamage(attack * MYTHIC_TUNING.meteor.damageRatio), false, 'extra')
      }
    }
  }

  /** Efecto del encantamiento del arma tras un golpe automático del héroe. */
  private applyEnchant(enemy: Enemy, attack: number): void {
    const enchant = this.hooks.enchant()
    if (!enchant || enemy.dead) return
    this.applyEnchantOf(enchant, enemy, attack)
  }

  private applyEnchantOf(enchant: Enchant, enemy: Enemy, attack: number): void {
    const colors = ENCHANTS[enchant].particles
    this.fx.particles.puff(enemy.centerX, enemy.centerY, colors, 3, 6)
    switch (enchant) {
      case 'fire': {
        const fx = ENCHANT_EFFECTS.fire
        enemy.applyBurn(Math.max(1, Math.round(attack * fx.damageRatio * this.hooks.fireEnchantMult())), fx.ticks, fx.duration)
        this.tryThermal(enemy)
        break
      }
      case 'ice':
        enemy.chillTime = ENCHANT_EFFECTS.ice.duration
        this.tryThermal(enemy)
        break
      case 'lightning':
        if (this.rng() < ENCHANT_EFFECTS.lightning.chance) {
          this.fx.particles.puff(enemy.centerX, enemy.feetY - enemy.height, colors, 5, 3)
          this.damageEnemy(enemy, this.rollDamage(attack * ENCHANT_EFFECTS.lightning.damageRatio), false, 'extra')
          this.reactLightning(enemy)
        }
        break
    }
  }

  /** Daño directo de una mascota (mordisco del lobo). */
  petDamage(damage: number, bleedRatio = 0, bleedSeconds = 0): boolean {
    const enemy = this.enemy
    if (!enemy || enemy.dead) return false
    const dmg = Math.max(1, Math.round(damage))
    this.damageEnemy(enemy, dmg, false, 'pet')
    // Lobo Alfa: sangrado leve (el % del mordisco repartido en los segundos del efecto).
    if (bleedRatio > 0 && bleedSeconds > 0 && !enemy.dead) enemy.addBleed((dmg * bleedRatio) / bleedSeconds, 1, bleedSeconds)
    return true
  }

  /** Carga cuerpo a cuerpo del ejército contra el enemigo actual. */
  armyDamage(damage: number): boolean {
    const enemy = this.enemy
    if (!enemy || enemy.dead || this.hero.dead) return false
    this.damageEnemy(enemy, Math.max(1, Math.round(damage)), false, 'army')
    return true
  }

  /** Proyectil de apoyo (mascota o espectador de Twitch) contra el enemigo actual. */
  fireSupport(
    kind: ProjectileKind,
    x: number,
    y: number,
    damage: number,
    owner: ProjectileOwner,
    label: string | null = null,
    enchant: Enchant | null = null,
    family: WeaponFamilyDef | null = null,
    seq = 0,
  ): boolean {
    const enemy = this.enemy
    if (!enemy || enemy.dead || this.hero.dead) return false
    const dmg = Math.max(1, Math.round(damage * (family ? this.familyDamageMult(family, enemy, seq) : 1)))
    this.projectiles.fire(kind, x, y, enemy, dmg, false, false, owner, label, enchant, family, seq)
    if (family) this.familyOnFire(family, enemy, dmg, x, y, owner)
    return true
  }

  /** Distancia horizontal héroe → enemigo actual. */
  get enemyGap(): number {
    return this.gap()
  }

  /** Regeneración del Troll Ancestral y aura del Dragón Dorado (solo estado + partículas). */
  private tickBossAbility(enemy: Enemy, dt: number): void {
    const healed = enemy.tickRegen(dt)
    if (healed > 0) {
      this.fx.particles.puff(enemy.centerX, enemy.centerY, REGEN_COLORS, 6, enemy.width / 3)
      this.fx.text(`+${healed}`, enemy.centerX, enemy.bounds.y - 4, 'heal', '#86efac')
    }
    if (enemy.def.ability === 'eclipse' || enemy.def.ability === 'voidEclipse') {
      const sovereign = enemy.def.ability === 'voidEclipse'
      enemy.abilityTimer += dt
      if (enemy.abilityTimer >= (sovereign ? BOSS_TUNING.voidEclipseInterval : BOSS_TUNING.eclipseInterval)) {
        enemy.abilityTimer = 0
        const added = enemy.addShield(sovereign ? BOSS_TUNING.voidEclipseShieldRatio : BOSS_TUNING.eclipseShieldRatio)
        this.fx.particles.puff(enemy.centerX, enemy.centerY, ECLIPSE_COLORS, 12, enemy.width / 2)
        this.fx.text(`Eclipse +${added}`, enemy.centerX, enemy.bounds.y - 4, 'info', '#c4b5fd')
      }
    }
    if (enemy.def.ability === 'goldenAura') {
      enemy.abilityTimer -= dt
      if (enemy.abilityTimer <= 0) {
        enemy.abilityTimer = 0.45
        this.fx.particles.goldenAura(enemy.centerX, enemy.feetY, enemy.width * 0.8, 2)
      }
    }
  }

  /** Jefe: en vez de atacar ya, avisa durante 0.85 s (pulso carmesí y «¡!»). */
  private beginTelegraph(enemy: Enemy, speed: number): void {
    enemy.telegraphTime = GAME_FEEL.telegraph
    enemy.parryState = 'pending'
    enemy.attackCooldown = 1 / Math.max(0.05, speed) + GAME_FEEL.telegraph
    this.fx.events.push({ type: 'bossTelegraph' })
  }

  /** Cuenta atrás del aviso; al llegar a 0 cae el golpe (−70% si se paró). */
  private tickTelegraph(enemy: Enemy, dt: number): void {
    if (enemy.dead || this.hero.dead) {
      enemy.telegraphTime = 0
      return
    }
    enemy.telegraphTime -= dt
    if (enemy.telegraphTime > 0) return
    enemy.telegraphTime = 0
    enemy.anim.play('attack', 0.22)
    if (this.gap() <= enemy.def.range + 6) this.enemyStrike(enemy, enemy.parryState === 'parried' ? GAME_FEEL.parryDamageMult : 1)
  }

  /** ¿Hay un golpe avisado de jefe en curso? (el renderer lo usa para el pulso) */
  get telegraphing(): boolean {
    return (this.enemy?.telegraphTime ?? 0) > 0
  }

  /**
   * Parada: clic en el líder (o Impulso) en los últimos 0.50 s del aviso. Reduce el golpe un 70%,
   * contraataca con el 150% (crítico garantizado en los últimos 0.22 s) y da +15 de energía.
   * Pulsar antes de la ventana la pierde para ese golpe.
   */
  tryParry(): ParryResult {
    const enemy = this.enemy
    const hero = this.hero
    if (!enemy || enemy.dead || hero.dead || enemy.telegraphTime <= 0 || enemy.parryState !== 'pending') return 'none'
    if (enemy.telegraphTime > GAME_FEEL.parryWindow) {
      enemy.parryState = 'missed'
      this.fx.text(t('cb.tooSoon'), hero.centerX, hero.feetY - hero.height - 14, 'info', '#9ca3af')
      return 'early'
    }
    const perfect = enemy.telegraphTime <= GAME_FEEL.perfectWindow
    enemy.parryState = 'parried'
    const stats = this.hooks.effectiveStats()
    this.fx.particles.puff(hero.right, hero.centerY, PARRY_COLORS, 10, 6)
    this.fx.slashes.spawn(hero.right + 2, hero.centerY, 'parry', perfect ? 'crit' : 'none', 18, 0)
    this.fx.text(perfect ? t('cb.perfectParry') : t('cb.parry'), hero.centerX, hero.feetY - hero.height - 18, 'info', perfect ? '#fde047' : '#fde68a')
    this.fx.impact('boss')
    this.fx.events.push({ type: 'parry', perfect })
    this.fx.bus.emit({ type: 'parry_success', perfect })
    this.hooks.onParry(perfect)
    const damage = this.rollDamage(stats.attack * GAME_FEEL.counterRatio) * (perfect ? stats.critMultiplier : 1)
    this.damageEnemy(enemy, damage, perfect, 'counter')
    return perfect ? 'perfect' : 'parried'
  }

  private enemyStrike(enemy: Enemy, mult = 1): void {
    const ability = enemy.def.ability
    if (ability === 'fireBreath' || ability === 'iceBreath') {
      const mouthY = enemy.bounds.y + enemy.height * 0.35
      this.fx.particles.breath(enemy.x + 4, mouthY, ability === 'fireBreath' ? FIRE_BREATH : ICE_BREATH, 12)
    }
    // Leviatán Abisal: cada 3er ataque es un Maremoto.
    let tidal = 1
    if (ability === 'tidalWave') {
      enemy.abilityTimer += 1
      const mouthY = enemy.bounds.y + enemy.height * 0.4
      if (enemy.abilityTimer % BOSS_TUNING.tidalEvery === 0) {
        tidal = BOSS_TUNING.tidalMult
        this.fx.particles.breath(enemy.x + 4, mouthY, TIDAL_SPRAY, 18)
        this.fx.text(t('cb.tidalWave'), this.hero.centerX, this.hero.feetY - this.hero.height - 12, 'info', '#5eead4')
      } else {
        this.fx.particles.breath(enemy.x + 4, mouthY, TIDAL_SPRAY, 6)
      }
    }
    const hero = this.hero
    // Espejismo Arcano: esquiva.
    const dodge = this.hooks.skills().dodge
    if (dodge > 0 && this.rng() < dodge) {
      this.fx.particles.puff(hero.centerX, hero.centerY, SHIELD_COLORS, 4, hero.width / 2)
      this.fx.text(t('cb.dodge'), hero.centerX, hero.feetY - hero.height - 2, 'info', '#c4b5fd')
      return
    }
    // Parada Ágil (espada ligera): desvía el golpe y contraataca.
    const fm = this.hooks.family().mechanic
    if (fm.kind === 'parry' && this.rng() < fm.chance) {
      this.fx.particles.puff(hero.right, hero.centerY, PARRY_COLORS, 6, 4)
      this.fx.text(t('cb.parry'), hero.centerX, hero.feetY - hero.height - 2, 'info', '#fde68a')
      this.fx.events.push({ type: 'weaponProc', mechanic: 'parry' })
      this.damageEnemy(enemy, this.rollDamage(this.hooks.effectiveStats().attack * fm.counterRatio), false, 'extra')
      return
    }
    const block = this.hooks.blockChance()
    if (block > 0 && this.rng() < block) {
      this.fx.particles.puff(hero.centerX, hero.centerY, SHIELD_COLORS, 3, hero.width / 2)
      this.fx.text(t('cb.block'), hero.centerX, hero.feetY - hero.height - 2, 'info', '#93c5fd')
      return
    }
    // Furia Volcánica: los enemigos también pueden asestar críticos.
    const crit = enemy.mods.critChance > 0 && this.rng() < enemy.mods.critChance
    const eq = this.hooks.equipment()
    // Defensa de la armadura (tope 60%) y resistencia a jefes.
    const reduction = (1 - eq.defensePercent) * (enemy.def.isBoss ? 1 - eq.bossResistPercent : 1)
    let damage = Math.max(1, Math.round(this.rollDamage(enemy.attack) * tidal * mult * (crit ? HERO_BASE.critMultiplier + (enemy.mods.critDamage ?? 0) : 1) * reduction))
    if (hero.shield > 0) {
      const absorbed = Math.min(hero.shield, damage)
      hero.shield -= absorbed
      damage -= absorbed
      this.fx.particles.puff(hero.centerX, hero.centerY, SHIELD_COLORS, 3, hero.width / 2)
      if (damage <= 0) {
        this.fx.text(`(${absorbed})`, hero.centerX, hero.feetY - hero.height - 2, 'info', '#c4b5fd')
        return
      }
    }
    // Armadura del Rey Inmortal: resucita al instante una vez cada 60 s.
    let killed: boolean
    if (damage >= hero.hp && eq.passives.includes('revive') && hero.mythicReviveCooldown <= 0) {
      hero.mythicReviveCooldown = MYTHIC_TUNING.revive.cooldown
      hero.takeDamage(Math.max(0, hero.hp - 1))
      hero.heal(hero.maxHp * MYTHIC_TUNING.revive.hpRatio)
      this.fx.particles.goldenAura(hero.centerX, hero.feetY, hero.width + 8, 14)
      this.fx.text(t('cb.undying'), hero.centerX, hero.feetY - hero.height - 16, 'heal')
      killed = false
    } else if (damage >= hero.hp && this.hooks.skills().lastStand && hero.lastStandCooldown <= 0) {
      // Mártir Invicto: aguanta a 1 PV y se cura.
      const ls = this.hooks.skills().lastStand
      hero.lastStandCooldown = ls ? ls.cooldown : 90
      hero.takeDamage(Math.max(0, hero.hp - 1))
      hero.heal(hero.maxHp * (ls ? ls.heal : 0.3))
      this.fx.particles.goldenAura(hero.centerX, hero.feetY, hero.width + 8, 12)
      this.fx.text(t('gw.exclaim', { text: ls ? ls.name : '' }), hero.centerX, hero.feetY - hero.height - 16, 'heal')
      killed = false
    } else {
      killed = hero.takeDamage(damage)
    }
    // Segundo Aliento / Rodar y Esquivar / Escudo de Maná.
    const sw = this.hooks.skills().secondWind
    if (!killed && sw && hero.secondWindCooldown <= 0 && hero.hp / hero.maxHp < sw.below) {
      hero.secondWindCooldown = sw.cooldown
      hero.heal(hero.maxHp * sw.heal)
      this.fx.particles.puff(hero.centerX, hero.centerY, HEAL_COLORS, 8, hero.width / 2)
      this.fx.text(t('gw.exclaim', { text: sw.name }), hero.centerX, hero.feetY - hero.height - 24, 'heal')
    }
    // Manto de Escamas Carmesí: refleja parte del daño.
    if (eq.passives.includes('reflect') && !enemy.dead) {
      this.damageEnemy(enemy, Math.max(1, Math.round(damage * MYTHIC_TUNING.reflect.ratio)), false, 'extra')
    }
    // Voto de Espinas.
    const thorns = this.hooks.skills().thorns
    if (thorns > 0 && !enemy.dead && damage > 0) this.damageEnemy(enemy, Math.max(1, Math.round(damage * thorns)), false, 'extra')
    this.fx.text(crit ? `-${damage}!` : `-${damage}`, hero.centerX, hero.feetY - hero.height - 2, crit ? 'crit' : 'damage', '#f87171')
    this.fx.particles.hitSparks(hero.right - 3, hero.centerY, false)
    this.fx.shake.shake('light')
    this.fx.events.push({ type: 'hit', crit: false, target: 'hero' })
    if (killed) {
      hero.reviveTimer = HERO_BASE.reviveTime
      this.projectiles.clear()
      this.fx.text(t('cb.down'), hero.centerX, hero.feetY - hero.height - 16, 'info')
      this.fx.events.push({ type: 'heroDown' })
      this.hooks.onHeroDown(enemy)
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

  /** Choque Térmico: quemadura + hielo sobre el mismo enemigo. */
  private tryThermal(enemy: Enemy): void {
    if (!thermalReady(enemy)) return
    consumeReaction(enemy)
    if (enemy.shield > 0) enemy.shield = Math.max(0, enemy.shield - Math.round(enemy.maxShield * REACTIONS.thermal.shieldBreak))
    this.reactionFx(enemy, 'thermal')
    this.damageEnemy(enemy, this.rollDamage(this.hooks.effectiveStats().attack * REACTIONS.thermal.ratio), false, 'extra')
  }

  /** Un rayo golpeó a `enemy`: si sangraba, Sobrecarga (salpica al siguiente y da Energía). */
  reactLightning(enemy: Enemy): void {
    if (!overloadReady(enemy)) return
    consumeReaction(enemy)
    this.reactionFx(enemy, 'overload')
    const next = this.queue[0]
    const target = next && !next.dead ? next : null
    if (target) {
      this.fx.particles.puff(target.centerX, target.centerY, ARC_COLORS, 5, 4)
      this.damageEnemy(target, this.rollDamage(this.hooks.effectiveStats().attack * REACTIONS.overload.ratio), false, 'extra')
    }
  }

  /** Texto y chispas de la reacción (pools existentes) y aviso a la lógica. */
  private reactionFx(enemy: Enemy, id: ReactionId): void {
    this.fx.text(t(`reaction.${id}`), enemy.centerX, enemy.feetY - enemy.height - 24, 'info', REACTIONS[id].color)
    this.fx.particles.puff(enemy.centerX, enemy.centerY, REACTION_COLORS[id], 8, enemy.width / 2)
    this.hooks.onReaction(id)
  }

  private damageEnemy(enemy: Enemy, rawDamage: number, crit: boolean, source: DamageSource): void {
    const exposed = enemy.exposedTime > 0 ? enemy.exposedMult : 1
    const damage = Math.max(1, Math.round(rawDamage * this.hooks.damageMult(enemy) * exposed))
    const killed = enemy.takeDamage(damage)
    const top = enemy.feetY - enemy.height - 2
    const tx = enemy.centerX + randRange(this.rng, -6, 6)
    if (source === 'burn') {
      this.fx.text(String(damage), tx, top, 'damage', '#fb923c')
      this.fx.particles.puff(enemy.centerX, enemy.centerY, BURN_COLORS, 3, 6)
    } else if (source === 'pet' || source === 'extra' || source === 'army') {
      this.fx.text(String(damage), tx, top - 8, 'damage', source === 'pet' ? '#c4b5fd' : source === 'army' ? '#93c5fd' : '#fde047')
      this.fx.particles.hitSparks(enemy.x + 3, enemy.centerY, false)
      this.fx.events.push({ type: 'hit', crit: false, target: 'enemy' })
    } else {
      this.fx.text(crit ? `${damage}!` : String(damage), tx, top, crit ? 'crit' : 'damage')
      if (crit) this.fx.bus.emit({ type: 'crit_hit' })
      this.fx.particles.hitSparks(enemy.x + 3, enemy.centerY, crit)
      this.spawnSlash(enemy, crit, source)
      if (crit) this.fx.impact('crit')
      else if (this.fx.impactEnabled) this.fx.shake.shake('light')
      this.fx.events.push(source === 'manual' ? { type: 'manualHit' } : { type: 'hit', crit, target: 'enemy' })
    }
    const lifesteal = this.hooks.classConfig().lifesteal + this.hooks.lifestealBonus() + this.hooks.skills().lifesteal
    if (lifesteal > 0 && source !== 'pet' && source !== 'army' && !this.hero.dead) this.hero.heal(damage * lifesteal)
    if (killed) this.killEnemy(enemy)
  }

  /** Tajo/estela sobre el enemigo golpeado: forma por clase, color por crítico o encantamiento. */
  private spawnSlash(enemy: Enemy, crit: boolean, source: DamageSource): void {
    const kind = this.hooks.classConfig().attackKind
    const shape: SlashShape = source === 'manual' || source === 'counter' ? 'arc' : SLASH_SHAPE[kind]
    const enchant = this.hooks.enchant()
    const palette: SlashPalette = crit ? 'crit' : enchant ?? 'none'
    const size = Math.min(30, Math.max(12, enemy.height * 0.55)) * (crit ? 1.25 : 1)
    this.fx.slashes.spawn(enemy.x + Math.min(10, enemy.width * 0.35), enemy.centerY, shape, palette, size, this.rng() * 2 - 1)
  }

  private killEnemy(enemy: Enemy): void {
    this.fx.particles.deathBurst(enemy.centerX, enemy.centerY, enemy.def.color)
    if (enemy.def.isBoss) this.fx.impact('boss')
    else if (enemy.elite) this.fx.impact('elite')
    this.fx.events.push({ type: 'enemyKilled', boss: enemy.def.isBoss })
    this.dying.push(enemy)
    if (enemy !== this.enemy) {
      // Cayó uno de la fila (golpe en área): sale de la fila y la oleada sigue.
      const i = this.queue.indexOf(enemy)
      if (i >= 0) this.queue.splice(i, 1)
      this.hooks.onEnemyKilled(enemy)
      return
    }
    this.enemy = null
    // Con fila, el siguiente avanza casi sin pausa; si no, llega uno nuevo.
    this.spawnTimer = this.queue.length > 0 ? 0.15 : COMBAT.respawnDelay
    // Las flechas y bolas de fuego en vuelo siguen hacia el siguiente de la fila (no se pierden).
    this.hooks.onEnemyKilled(enemy)
  }

  private reviveHero(): void {
    this.hero.revive()
    this.fx.text(t('cb.up'), this.hero.centerX, this.hero.feetY - this.hero.height - 6, 'heal')
    // Reinicia al enemigo actual (vida completa, desde el borde derecho).
    const current = this.enemy
    if (current) this.spawn(new Enemy(current.def, current.wave, current.baseMods, current.elite))
  }

  /** Reubica tras un cambio de tamaño. */
  resize(width: number, feetY: number): void {
    this.width = width
    if (this.enemy) {
      this.enemy.feetY = feetY
      this.enemy.x = Math.min(this.enemy.x, this.spawnX)
    }
    for (const d of this.dying) d.feetY = feetY
    for (const q of this.queue) q.feetY = feetY
  }
}
