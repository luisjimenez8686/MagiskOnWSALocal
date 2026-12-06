import { CLASSES, getClass, type ClassConfig, type ClassId } from './classes/ClassRegistry'
import { CombatSystem, type EffectiveStats } from './CombatSystem'
import { CRIT_HARD_CAP, ENERGY, FEET_SINK, GAME_HEIGHT, GROUND_HEIGHT, HERO_BASE, POMODORO, SAVE } from './config'
import { Enemy, ENEMY_DEFS, waveScale, WAVE_SCALING } from './entities/Enemy'
import { Hero } from './entities/Hero'
import { formatNumber } from './format'
import { Fx } from './Fx'
import {
  addToInventory,
  equipWeapon,
  RARITIES,
  rollDrop,
  sellByRarity,
  sellWeapon,
  unequipWeapon,
  type DropSource,
} from './items/WeaponSystem'
import { PomodoroSystem } from './PomodoroSystem'
import { newProgress, type PlayerProgress } from './Progress'
import { serialize, type LoadedGame, type SaveData } from './SaveSystem'
import { DEFAULT_SETTINGS, type Settings } from './Settings'
import { computeStats, xpToNextLevel, type StatBlock } from './stats'
import type { Rng } from './types'
import { tryBuyUpgrade, type BuyResult, type UpgradeId } from './UpgradeSystem'
import { nextEnemyType, registerKill } from './WaveSystem'
import { BiomeSystem } from './world/BiomeSystem'

/**
 * Estado completo del juego y sus reglas. Lógica pura: sin DOM, sin Canvas, sin Electron.
 * Las capas de presentación leen sus getters y llaman a sus comandos.
 */
export class GameWorld {
  progress: PlayerProgress = newProgress()
  settings: Settings = { ...DEFAULT_SETTINGS }
  stats: StatBlock
  readonly hero: Hero
  readonly fx: Fx
  readonly combat: CombatSystem
  readonly pomodoro = new PomodoroSystem()
  readonly biome: BiomeSystem
  width = 800
  readonly height = GAME_HEIGHT
  private saveTimer = 0
  /** true cuando hay cambios que conviene guardar ya. */
  saveRequested = false

  constructor(
    private readonly rng: Rng = Math.random,
    private readonly now: () => number = Date.now,
  ) {
    this.stats = this.computeStats()
    this.hero = new Hero(this.stats.maxHp)
    this.fx = new Fx(rng)
    this.biome = new BiomeSystem(rng)
    this.combat = new CombatSystem(this.hero, this.fx, rng, {
      effectiveStats: () => this.effectiveStats(),
      classConfig: () => this.classConfig,
      createNextEnemy: () => this.createNextEnemy(),
      onEnemyKilled: (e) => this.onEnemyKilled(e),
      onScroll: (dx) => this.biome.scroll(dx),
    })
    this.hero.x = Math.round(this.width * HERO_BASE.startRatio)
    this.layout()
  }

  // ---------- Lectura ----------

  get groundTop(): number {
    return this.height - GROUND_HEIGHT
  }

  get feetY(): number {
    return this.groundTop + FEET_SINK
  }

  get classConfig(): ClassConfig {
    return getClass(this.progress.classId)
  }

  get xpToNext(): number {
    return xpToNextLevel(this.progress.level)
  }

  effectiveStats(): EffectiveStats {
    const s = this.stats
    return {
      attack: s.attack,
      attackSpeed: s.attackSpeed * this.hero.attackSpeedMultiplier(),
      critChance: Math.min(CRIT_HARD_CAP, s.critChance + (this.hero.inFrenzy ? ENERGY.frenzyCritBonus : 0)),
    }
  }

  pomodoroRemaining(): number {
    return this.pomodoro.remaining(this.now())
  }

  // ---------- Ciclo ----------

  resize(width: number): void {
    this.width = width
    this.layout()
  }

  private layout(): void {
    this.hero.feetY = this.feetY
    this.hero.x = Math.min(this.hero.x, this.combat.anchorX)
    this.combat.resize(this.width, this.feetY)
    this.fx.particles.groundY = this.feetY
  }

  update(dt: number): void {
    if (this.pomodoro.update(this.now())) this.summonPomodoroBoss()
    this.combat.update(dt)
    this.biome.update(dt, this.width, this.groundTop)
    this.fx.update(dt)
    this.saveTimer += dt
    if (this.saveTimer >= SAVE.intervalSeconds) this.saveRequested = true
  }

  /** Lo llama quien guarda, tras persistir. */
  markSaved(): void {
    this.saveTimer = 0
    this.saveRequested = false
  }

  // ---------- Interacción ----------

  isInteractiveAt(x: number, y: number): boolean {
    return this.combat.enemy?.hitTest(x, y) === true || this.hero.hitTest(x, y)
  }

  /** Clic dentro del canvas (coordenadas lógicas). Devuelve true si algo lo consumió. */
  click(x: number, y: number): boolean {
    const enemy = this.combat.enemy
    if (enemy?.hitTest(x, y)) return this.combat.manualHit()
    if (this.hero.hitTest(x, y)) {
      const hero = this.hero
      if (hero.tryBoost()) {
        this.fx.text('¡Furia!', hero.centerX, hero.feetY - hero.height - 14, 'info', '#38bdf8')
        this.fx.particles.puff(hero.centerX, hero.centerY, ['#38bdf8', '#e0f2fe'], 8, 10)
        this.fx.events.push({ type: 'boost' })
      } else if (!hero.dead) {
        this.fx.text(`Listo en ${Math.ceil(hero.boostCooldown)}s`, hero.centerX, hero.feetY - hero.height - 14, 'info')
      }
      return true
    }
    return false
  }

  /** Pulso de actividad laboral (teclado/ratón global). */
  activityPulse(): void {
    if (this.hero.addEnergy(ENERGY.perPulse)) {
      const h = this.hero
      this.fx.text('¡FRENESÍ!', h.centerX, h.feetY - h.height - 16, 'levelUp', '#f472b6')
      this.fx.particles.goldenAura(h.centerX, h.feetY, h.width)
      this.fx.events.push({ type: 'frenzy' })
    }
  }

  buyUpgrade(id: UpgradeId): BuyResult {
    const result = tryBuyUpgrade(this.progress.upgrades, id, this.progress.gold)
    if (result.ok) {
      this.progress.gold -= result.cost
      this.refreshStats(id === 'armor' ? 'healDiff' : 'keepRatio')
      this.requestSave()
    }
    return result
  }

  selectClass(id: ClassId): void {
    if (this.progress.classId === id || !(id in CLASSES)) return
    this.progress.classId = id
    this.refreshStats('keepRatio')
    this.combat.projectiles.clear()
    this.requestSave()
  }

  equip(weaponId: string): void {
    if (equipWeapon(this.progress.inventory, weaponId)) {
      this.refreshStats('keepRatio')
      this.requestSave()
    }
  }

  unequip(): void {
    if (unequipWeapon(this.progress.inventory)) {
      this.refreshStats('keepRatio')
      this.requestSave()
    }
  }

  sell(weaponId: string): void {
    this.addGold(sellWeapon(this.progress.inventory, weaponId))
    this.requestSave()
  }

  sellCommonAndRare(): number {
    const gold = sellByRarity(this.progress.inventory, ['common', 'rare'])
    this.addGold(gold)
    this.requestSave()
    return gold
  }

  startPomodoro(seconds: number): void {
    this.pomodoro.start(seconds, this.now())
  }

  cancelPomodoro(): void {
    this.pomodoro.cancel()
  }

  updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch }
    this.requestSave()
  }

  // ---------- Persistencia ----------

  toSaveData(): SaveData {
    return serialize(this.progress, this.settings, this.stats, this.now())
  }

  load(game: LoadedGame): void {
    this.progress = game.progress
    this.settings = game.settings
    this.biome.setWave(this.progress.wave)
    this.refreshStats('full')
  }

  /** Reinicia la partida (mantiene los ajustes). */
  reset(): void {
    this.progress = newProgress()
    this.biome.setWave(1)
    this.combat.enemy = null
    this.combat.projectiles.clear()
    this.hero.revive()
    this.refreshStats('full')
    this.requestSave()
  }

  // ---------- Interno ----------

  private requestSave(): void {
    this.saveRequested = true
    this.fx.events.push({ type: 'progressChanged' })
  }

  private computeStats(): StatBlock {
    const p = this.progress
    return computeStats({ level: p.level, classId: p.classId, upgrades: p.upgrades, weapon: p.inventory.equipped })
  }

  private refreshStats(mode: 'keepRatio' | 'healDiff' | 'full'): void {
    this.stats = this.computeStats()
    this.hero.setMaxHp(this.stats.maxHp, mode)
  }

  private addGold(amount: number): void {
    this.progress.gold += Math.max(0, Math.round(amount))
  }

  private createNextEnemy(): Enemy {
    const p = this.progress
    return new Enemy(ENEMY_DEFS[nextEnemyType(this.rng, p.wave, p.waveKills)], p.wave)
  }

  private summonPomodoroBoss(): void {
    const boss = new Enemy(ENEMY_DEFS.pomodoro_boss, this.progress.wave)
    this.combat.forceSpawn(boss)
    this.fx.notify('¡DESCANSO! Jefe Pomodoro invocado', POMODORO.notificationSeconds)
    this.fx.shake.shake('heavy')
    this.fx.particles.goldenAura(this.width - 40, this.feetY, 50, 18)
    this.fx.events.push({ type: 'pomodoroBoss' })
  }

  private onEnemyKilled(enemy: Enemy): void {
    const p = this.progress
    const mult = this.pomodoro.rewardMult
    const gold = Math.round(enemy.gold * mult)
    const xp = Math.round(enemy.xp * mult)
    const x = enemy.centerX
    const top = enemy.feetY - enemy.height

    this.addGold(gold)
    this.fx.text(`+${formatNumber(gold)} Oro`, x, top - 12, 'gold')
    this.fx.events.push({ type: 'coin' })

    let source: DropSource = enemy.def.isBoss ? 'boss' : 'normal'
    if (enemy.def.id === 'pomodoro_boss') {
      source = 'pomodoro'
      // Cofre de bonificación.
      const chest = Math.round(15 * waveScale(enemy.wave, WAVE_SCALING.reward))
      this.addGold(chest)
      this.fx.text(`¡Cofre! +${formatNumber(chest)} Oro`, x, top - 26, 'gold')
      this.fx.particles.coins(x, top, 6)
      this.pomodoro.bossDefeated()
    } else if (registerKill(p)) {
      if (this.biome.setWave(p.wave)) {
        this.fx.notify(`Oleada ${p.wave} · ${this.biome.current.name}`, 3)
      } else {
        this.fx.notify(`Oleada ${p.wave}`, 2)
      }
    }

    this.gainXp(xp)
    this.rollLoot(source, x, top)
    this.requestSave()
  }

  private gainXp(amount: number): void {
    const p = this.progress
    p.xp += amount
    let leveled = false
    while (p.xp >= xpToNextLevel(p.level)) {
      p.xp -= xpToNextLevel(p.level)
      p.level++
      leveled = true
    }
    if (!leveled) return
    // Subir de nivel: más HP y ataque, y curación completa.
    this.refreshStats('full')
    const h = this.hero
    if (h.dead) h.revive()
    this.fx.text(`¡Nivel ${p.level}!`, h.centerX, h.feetY - h.height - 20, 'levelUp')
    this.fx.particles.goldenAura(h.centerX, h.feetY, h.width + 8)
    this.fx.events.push({ type: 'levelUp', level: p.level })
  }

  private rollLoot(source: DropSource, x: number, top: number): void {
    const weapon = rollDrop(this.rng, this.progress.wave, source)
    if (!weapon) return
    const color = RARITIES[weapon.rarity].color
    this.fx.text(`¡${weapon.name}!`, x, top - 40, 'loot', color)
    this.fx.events.push({ type: 'loot', rarity: weapon.rarity })
    const result = addToInventory(this.progress.inventory, weapon)
    if (!result.added) {
      this.addGold(result.soldFor)
      this.fx.text(`Inventario lleno: +${result.soldFor} Oro`, x, top - 54, 'info')
    }
  }
}

