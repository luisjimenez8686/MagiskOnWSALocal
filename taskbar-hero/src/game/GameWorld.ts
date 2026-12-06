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
import { ascend, buyPerk, canAscend, perkModifiers, soulsForWave, type PerkId } from './progression/AscensionSystem'
import { CAMP, CampSystem, computeOfflineReward, type OfflineReward } from './progression/OfflineSystem'
import { WORLD_EVENTS, WorldEventSystem, type WorldEventKind } from './world/WorldEventSystem'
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
  readonly camp = new CampSystem()
  readonly worldEvents: WorldEventSystem
  /** Recompensa offline pendiente de reclamar (modal de bienvenida). */
  pendingOffline: OfflineReward | null = null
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
    this.worldEvents = new WorldEventSystem(rng)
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

  get perks(): ReturnType<typeof perkModifiers> {
    return perkModifiers(this.progress.ascension, this.progress.wave)
  }

  /** Multiplicador total de oro (Pomodoro + Ascensión). */
  get goldMult(): number {
    return this.pomodoro.rewardMult * this.perks.goldMult
  }

  get canAscend(): boolean {
    return canAscend(this.progress.wave)
  }

  get soulsOnAscend(): number {
    return soulsForWave(this.progress.wave)
  }

  effectiveStats(): EffectiveStats {
    const s = this.stats
    return {
      attack: s.attack,
      attackSpeed: s.attackSpeed * this.hero.attackSpeedMultiplier() * this.perks.attackSpeedMult,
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
    this.worldEvents.resize(this.width, this.feetY)
  }

  update(dt: number): void {
    if (this.pomodoro.update(this.now())) this.summonPomodoroBoss()
    this.updateCamp(dt)
    this.combat.update(dt)
    this.updateWorldEvents(dt)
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
    return (
      this.worldEvents.hitGoblin(x, y) ||
      this.worldEvents.hitMerchant(x, y) ||
      this.combat.enemy?.hitTest(x, y) === true ||
      this.hero.hitTest(x, y)
    )
  }

  /** Clic dentro del canvas (coordenadas lógicas). Devuelve true si algo lo consumió. */
  click(x: number, y: number): boolean {
    if (this.worldEvents.hitGoblin(x, y)) {
      this.catchGoblin(false)
      return true
    }
    if (this.worldEvents.hitMerchant(x, y)) {
      this.fx.events.push({ type: 'merchantOpened' })
      return true
    }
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
    this.fx.bus.emit({ type: 'activity_pulse' })
    if (this.camp.activity()) {
      this.combat.resting = false
      this.fx.notify('¡De vuelta a la aventura!', 2)
    }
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
    this.fx.bus.emit({ type: 'class_changed', classId: id })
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

  // ---------- Ascensión ----------

  ascend(): number {
    const wave = this.progress.wave
    const souls = ascend(this.progress)
    if (souls <= 0) return 0
    this.combat.enemy = null
    this.combat.projectiles.clear()
    this.hero.revive()
    this.hero.x = Math.round(this.width * HERO_BASE.startRatio)
    this.biome.setWave(1)
    this.refreshStats('full')
    this.fx.notify(`¡Ascensión! +${souls} Fragmentos de Alma`, 4)
    this.fx.particles.goldenAura(this.hero.centerX, this.hero.feetY, 40, 20)
    this.fx.events.push({ type: 'levelUp', level: 1 })
    this.fx.bus.emit({ type: 'ascension', souls, wave })
    this.requestSave()
    return souls
  }

  buyPerk(id: PerkId): boolean {
    const ok = buyPerk(this.progress.ascension, id)
    if (ok) {
      this.refreshStats('keepRatio')
      this.requestSave()
    }
    return ok
  }

  // ---------- Offline y campamento ----------

  /** Calcula la recompensa offline al cargar (se reclama desde el modal). */
  computeOffline(lastSavedTimestamp: number | null): OfflineReward | null {
    if (lastSavedTimestamp === null) return null
    this.pendingOffline = computeOfflineReward(this.now() - lastSavedTimestamp, this.stats, this.progress.wave, this.perks.goldMult)
    return this.pendingOffline
  }

  claimOffline(): void {
    const r = this.pendingOffline
    if (!r) return
    this.pendingOffline = null
    this.addGold(r.gold)
    this.fx.text(`+${formatNumber(r.gold)} Oro`, this.hero.centerX, this.hero.feetY - this.hero.height - 14, 'gold')
    this.fx.particles.coins(this.hero.centerX, this.hero.feetY - this.hero.height, 6)
    this.fx.events.push({ type: 'coin' })
    this.requestSave()
  }

  /** Botón de prueba: acampar ya. */
  forceCamp(): void {
    this.camp.forceIdle()
  }

  private updateCamp(dt: number): void {
    const camp = this.camp
    camp.thresholdSeconds = this.settings.afkMinutes * 60
    // Sin seguimiento de actividad no podemos saber si el usuario está ausente.
    const tracking = this.settings.activityEnabled
    if (!tracking && camp.active) {
      camp.activity()
      this.combat.resting = false
    }
    const canStart = tracking && !this.combat.enemy && !this.hero.dead && this.pomodoro.state !== 'boss_fight'
    if (camp.update(dt, canStart)) {
      this.combat.resting = true
      camp.fireX = this.hero.right + 16
      this.fx.notify('Zzz... el héroe acampa mientras descansas', 3)
      this.fx.bus.emit({ type: 'camp_started' })
    }
    if (!camp.active) return
    const hero = this.hero
    hero.heal(hero.maxHp * CAMP.hpRegenPerSecond * dt)
    hero.energy = Math.min(ENERGY.max - 1, hero.energy + CAMP.energyPerSecond * dt)
    camp.sparkTimer -= dt
    if (camp.sparkTimer <= 0) {
      camp.sparkTimer = CAMP.sparkInterval
      this.fx.particles.puff(camp.fireX, this.feetY - 6, ['#fdba74', '#fde047', '#fb923c'], 1, 2)
    }
  }

  // ---------- Eventos sorpresa ----------

  triggerWorldEvent(kind: WorldEventKind): void {
    this.worldEvents.trigger(kind, this.width, this.feetY, this.progress.wave, this.perks.luckMult)
    this.fx.notify(kind === 'goblin' ? '¡Un Goblin del Tesoro! ¡Atrápalo!' : 'Ha llegado un Mercader Ambulante (60 s)', 3)
    this.fx.events.push({ type: 'eventSpawned' })
  }

  private updateWorldEvents(dt: number): void {
    const start = this.worldEvents.update(dt, this.width)
    if (start) this.triggerWorldEvent(start)
  }

  catchGoblin(byPet: boolean): void {
    const g = this.worldEvents.goblin
    if (!g || g.caught) return
    g.caught = true
    const wave = this.progress.wave
    const gold = Math.round(ENEMY_DEFS.goblin.gold * waveScale(wave, WAVE_SCALING.reward) * WORLD_EVENTS.goblinGoldMult * this.goldMult)
    const x = g.centerX
    const top = g.feetY - g.height
    this.addGold(gold)
    this.fx.particles.deathBurst(x, top + g.height / 2, '#facc15')
    this.fx.particles.coins(x, top, 8)
    this.fx.shake.shake('medium')
    this.fx.text(`¡Tesoro! +${formatNumber(gold)} Oro`, x, top - 12, 'gold')
    this.fx.events.push({ type: 'coin' })
    this.rollLoot('treasure', x, top)
    this.fx.bus.emit({ type: 'goblin_caught', byPet })
    this.requestSave()
  }

  buyMerchantOffer(): 'ok' | 'gold' | 'full' | 'gone' {
    const m = this.worldEvents.merchant
    if (!m || m.sold) return 'gone'
    if (this.progress.gold < m.price) return 'gold'
    const result = addToInventory(this.progress.inventory, m.offer)
    if (!result.added) return 'full'
    this.progress.gold -= m.price
    m.sold = true
    m.timeLeft = Math.min(m.timeLeft, 1.5)
    this.fx.text(`¡${m.offer.name}!`, m.centerX, m.feetY - m.height - 20, 'loot', RARITIES[m.offer.rarity].color)
    this.fx.events.push({ type: 'loot', rarity: m.offer.rarity })
    this.fx.bus.emit({ type: 'merchant_purchase' })
    this.requestSave()
    return 'ok'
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
    this.camp.activity()
    this.combat.resting = false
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
    return computeStats({
      level: p.level,
      classId: p.classId,
      upgrades: p.upgrades,
      weapon: p.inventory.equipped,
      attackMult: perkModifiers(p.ascension, p.wave).damageMult,
    })
  }

  private refreshStats(mode: 'keepRatio' | 'healDiff' | 'full'): void {
    this.stats = this.computeStats()
    this.hero.setMaxHp(this.stats.maxHp, mode)
  }

  private addGold(amount: number): void {
    const add = Math.max(0, Math.round(amount))
    if (add === 0) return
    this.progress.gold += add
    this.fx.bus.emit({ type: 'gold_changed', gold: this.progress.gold })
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
    const gold = Math.round(enemy.gold * this.goldMult)
    const xp = Math.round(enemy.xp * this.pomodoro.rewardMult)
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
      this.fx.bus.emit({ type: 'pomodoro_completed' })
    } else if (registerKill(p)) {
      p.ascension.bestWave = Math.max(p.ascension.bestWave, p.wave)
      this.fx.bus.emit({ type: 'wave_reached', wave: p.wave })
      if (this.biome.setWave(p.wave)) {
        this.fx.notify(`Oleada ${p.wave} · ${this.biome.current.name}`, 3)
      } else {
        this.fx.notify(`Oleada ${p.wave}`, 2)
      }
    }

    this.fx.bus.emit({ type: 'enemy_killed', enemy: enemy.def.id, boss: enemy.def.isBoss, night: false })
    if (enemy.def.isBoss) this.fx.bus.emit({ type: 'boss_killed', enemy: enemy.def.id })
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
    this.fx.bus.emit({ type: 'level_up', level: p.level })
  }

  private rollLoot(source: DropSource, x: number, top: number, chanceMult = 1): void {
    const weapon = rollDrop(this.rng, this.progress.wave, source, this.perks.luckMult, chanceMult)
    if (!weapon) return
    this.fx.bus.emit({ type: 'weapon_looted', rarity: weapon.rarity })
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

