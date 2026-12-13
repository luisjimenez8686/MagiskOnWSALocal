import { t, type TranslationKey } from '../i18n'
import { AlbumSystem, momentOf, newAlbumState } from './AlbumSystem'
import { ENERGY, EXPEDITION, GAME_HEIGHT, GROUND_Y, MAX_DT, POMODORO, TEAM_LAYOUT } from './config'
import { EventQueue, FloatingTextPool, ToastQueue } from './events/FxEvents'
import { ExpeditionSystem, isBiomeUnlocked, newExpeditionState, totalCompleted, type ExpeditionOutcome, type TeamPowers } from './ExpeditionSystem'
import { formatNumber } from './format'
import { AmbientParticles, type AmbientKind } from './graphics/AmbientParticles'
import { CameraShake } from './graphics/CameraShake'
import { ParticleSystem } from './graphics/ParticleSystem'
import { IncubatorSystem, newIncubatorState, type IncubatorOutcome } from './IncubatorSystem'
import { fenceUpgradeCost, newParkState, parkLevelCost, ParkSystem, type ParkOutcome, type ParkWalker } from './ParkSystem'
import { PomodoroSystem } from './PomodoroSystem'
import { AchievementSystem, achievementName, type AchievementId, type AchievementStats } from './progression/AchievementSystem'
import { computeOffline, type OfflineReport } from './progression/OfflineSystem'
import { dateKey, newStreakState, StreakSystem } from './progression/StreakSystem'
import type { LoadedGame, SaveData } from './SaveSystem'
import { SAVE } from './config'
import { DEFAULT_SETTINGS, type Settings } from './Settings'
import {
  ABILITY_OF, gearUpgradeCost, newTeamState, SPECIALIST_COLOR, SPECIALIST_IDS, SpecialistSystem,
  type GearSlot, type SpecialistId,
} from './SpecialistSystem'
import { RARITY_COLOR, SPECIES, type BodySize, type SpeciesId } from './speciesCatalog'
import { pointInRect, type Rect, type Rng } from './types'
import { BIOMES, type PlayableBiomeId } from './world/biomes'
import { DayNightSystem } from './world/DayNightSystem'
import { WeatherSystem } from './world/WeatherSystem'

/**
 * Mundo de Amber Frontier: une equipo, expedición, parque, laboratorio, álbum y productividad.
 * Lógica pura (sin DOM ni Electron). Las dos vistas, Expedición y Parque, se simulan SIEMPRE a la vez;
 * el modo solo decide cuál se dibuja y recibe clics (se alterna en 1 clic).
 */
export type GameMode = 'expedition' | 'park'

/** Caja de clic de un dinosaurio según su tamaño (px en pantalla, a escala de personaje). */
export const DINO_BOX: Readonly<Record<BodySize, { readonly w: number; readonly h: number }>> = {
  small: { w: 48, h: 44 },
  medium: { w: 64, h: 36 },
  large: { w: 70, h: 50 },
  huge: { w: 84, h: 80 },
}
/** Altura de vuelo (centro) del Pteranodon sobre el suelo. */
export const FLYER_ALTITUDE = 46
/** Profundidad de nado (centro) de los acuáticos sobre el fondo de la Laguna. */
export const SWIM_ALTITUDE = 40
/** En el Parque los acuáticos nadan dentro de su tanque, más bajos. */
export const TANK_SWIM_ALTITUDE = 24

function ambientFor(mode: GameMode, biome: PlayableBiomeId): AmbientKind {
  if (mode === 'park') return 'butterflies'
  return biome === 'amber_canyon' ? 'dust' : biome === 'coral_lagoon' ? 'bubbles' : 'spores'
}

export type BuyResult = 'ok' | 'funds' | 'max' | 'locked'

export interface GameWorldOptions {
  rng?: Rng
  hourNow?: () => number
}

export class GameWorld {
  mode: GameMode = 'expedition'
  /** Fondos disponibles y totales ganados (para logros y tarjeta). */
  funds = 0
  totalFunds = 0
  settings: Settings = { ...DEFAULT_SETTINGS }
  width = 1280
  time = 0

  readonly rng: Rng
  readonly team: SpecialistSystem
  readonly expedition: ExpeditionSystem
  readonly park: ParkSystem
  readonly incubator: IncubatorSystem
  readonly album: AlbumSystem
  readonly streak: StreakSystem
  readonly achievements = new AchievementSystem()
  readonly pomodoro = new PomodoroSystem()
  readonly weather: WeatherSystem
  readonly dayNight: DayNightSystem
  readonly particles: ParticleSystem
  readonly ambient: AmbientParticles
  readonly shake: CameraShake
  readonly floats = new FloatingTextPool()
  readonly toasts = new ToastQueue()
  readonly events = new EventQueue()
  /** Informe de producción ausente pendiente de mostrar (la UI lo consume). */
  offlineReport: OfflineReport | null = null

  /** Segundos desde el último pulso genérico de actividad. */
  private sinceActivity = Infinity
  private secondTimer = 0
  private readonly powers: TeamPowers = { tracker: 1, vet: 1, photographer: 1, paleontologist: 1, findMult: 1, photoMult: 1 }
  private readonly formationBuf: SpecialistId[] = []
  private readonly levelUps: SpecialistId[] = []
  private readonly newAchievements: AchievementId[] = []
  private readonly fundsBuf: number[] = [0]
  private readonly stats: AchievementStats = {
    rescues: 0, speciesInPark: 0, hatched: 0, rareHatched: 0, parkLevel: 1, fundsEarned: 0, pomodoros: 0, canyonExpeditions: 0, incidents: 0, albumSeen: 0,
  }
  private readonly hit: Rect = { x: 0, y: 0, width: 0, height: 0 }

  constructor(opts: GameWorldOptions = {}) {
    this.rng = opts.rng ?? Math.random
    this.team = new SpecialistSystem(newTeamState())
    this.expedition = new ExpeditionSystem(newExpeditionState(), this.rng)
    this.park = new ParkSystem(newParkState(), this.rng)
    this.incubator = new IncubatorSystem(newIncubatorState(), this.rng)
    this.album = new AlbumSystem(newAlbumState())
    this.streak = new StreakSystem(newStreakState())
    this.weather = new WeatherSystem(this.rng)
    this.dayNight = new DayNightSystem(opts.hourNow ?? (() => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 }))
    this.particles = new ParticleSystem(this.rng)
    this.particles.groundY = GROUND_Y
    this.ambient = new AmbientParticles(this.rng, GAME_HEIGHT)
    this.shake = new CameraShake(this.rng)
    this.resize(this.width)
  }

  // ---------------------------------------------------------------- modo y disposición

  setMode(mode: GameMode): void {
    if (mode === this.mode) return
    this.mode = mode
    this.ambient.setKind(ambientFor(mode, this.expedition.biome))
    this.weather.sanitize(this.weatherOptions())
    this.events.push({ type: 'modeChanged' })
  }

  toggleMode(): GameMode {
    this.setMode(this.mode === 'expedition' ? 'park' : 'expedition')
    return this.mode
  }

  resize(width: number): void {
    this.width = Math.max(320, Math.round(width))
    this.expedition.resize(this.width)
    this.park.resize(this.width)
    this.ambient.resize(this.width)
  }

  /** Orden de la fila (líder primero). Lista reutilizada. */
  formation(): readonly SpecialistId[] {
    return this.team.formation(this.formationBuf)
  }

  /** x (centro) del especialista en la posición `slot` de la fila (0 = líder, delante). */
  specialistX(slot: number): number {
    return this.expedition.teamFrontX - slot * TEAM_LAYOUT.spacing
  }

  /** Centro de un dinosaurio del evento de expedición (y hacia arriba desde el suelo). */
  eventCenterY(species: SpeciesId): number {
    const box = DINO_BOX[SPECIES[species].size]
    const diet = SPECIES[species].diet
    if (diet === 'flyer') return GROUND_Y - FLYER_ALTITUDE
    if (diet === 'swimmer') return GROUND_Y - SWIM_ALTITUDE
    return GROUND_Y - box.h / 2
  }

  walkerCenterY(w: ParkWalker): number {
    if (SPECIES[w.species].diet === 'swimmer') return GROUND_Y - TANK_SWIM_ALTITUDE
    return this.eventCenterY(w.species)
  }

  private weatherOptions(): readonly ('clear' | 'rain' | 'fog' | 'ash')[] {
    return this.mode === 'park' ? BIOMES.fern_valley.weathers : BIOMES[this.expedition.biome].weathers
  }

  // ---------------------------------------------------------------- simulación

  /** Pulso genérico de actividad (teclado/ratón). Nunca se sabe qué tecla. */
  activityPulse(count = 1): void {
    if (!this.settings.activityEnabled) return
    this.sinceActivity = 0
    this.team.chargeAll(ENERGY.perPulse * Math.max(1, Math.min(10, count)))
  }

  /** ¿Cuenta como enfoque real ahora? (actividad reciente o Pomodoro en foco) */
  get focused(): boolean {
    return this.sinceActivity <= ENERGY.activityWindow || this.pomodoro.isFocus
  }

  /** Multiplicador de fondos del parque: racha × Pomodoro × Ráfaga Documental. */
  get fundsMult(): number {
    return (1 + this.streak.bonus) * this.pomodoro.rewardMult * this.team.fundsMult
  }

  /** Fondos por minuto actuales (para la UI y la producción ausente). */
  fundsPerMinute(): number {
    return this.park.baseFundsPerMinute() * this.fundsMult
  }

  /** Avanza la simulación. `now` = reloj real (ms) para Pomodoro y racha. */
  update(rawDt: number, now: number): void {
    const dt = Math.min(MAX_DT, Math.max(0, rawDt))
    this.time += dt
    this.sinceActivity += dt
    this.team.update(dt)
    this.fillPowers()
    if (this.team.state.autoAbilities) this.autoAbilities()

    const wasWalking = this.expedition.walking
    const before = this.expedition.distance
    this.handleExpedition(this.expedition.update(dt, this.powers))
    const scrolled = this.expedition.distance - before
    if (this.mode === 'expedition' && scrolled > 0) {
      this.particles.scroll(scrolled)
      this.floats.scroll(scrolled)
    }
    if (!wasWalking && this.expedition.walking && this.mode === 'expedition') this.events.push({ type: 'track' })

    this.handlePark(this.park.update(dt, this.powers.vet, this.fundsMult, this.fundsBuf))
    this.earn(this.fundsBuf[0] ?? 0)
    this.handleIncubator(this.incubator.update(dt, this.focused, this.powers.paleontologist))

    const pomo = this.pomodoro.update(now)
    if (pomo === 'completed') this.onPomodoroDone()

    this.secondTimer += dt
    if (this.secondTimer >= 1) {
      this.secondTimer -= 1
      this.everySecond(now)
    }

    if (this.weather.enabled !== this.settings.weatherEnabled) this.weather.enabled = this.settings.weatherEnabled
    this.weather.update(dt, this.weatherOptions())
    this.dayNight.update(dt)
    this.particles.update(dt)
    this.ambient.update(dt, this.mode === 'expedition' ? scrolled : 0)
    this.floats.update(dt)
    this.toasts.update(dt)
    this.shake.update(dt)
  }

  /** Paso con la ventana oculta (1 Hz): se trocea en pasos de MAX_DT sin efectos visuales. */
  hiddenTick(seconds: number, now: number): void {
    let left = seconds
    while (left > 0) {
      const step = Math.min(MAX_DT, left)
      this.update(step, now)
      left -= step
    }
  }

  private fillPowers(): void {
    const p = this.powers
    p.tracker = this.team.power('tracker')
    p.vet = this.team.power('vet')
    p.photographer = this.team.power('photographer')
    p.paleontologist = this.team.power('paleontologist')
    p.findMult = this.team.findMult
    p.photoMult = this.team.fundsMult
  }

  private everySecond(now: number): void {
    const today = dateKey(new Date(now))
    if (this.sinceActivity <= ENERGY.activityWindow || this.pomodoro.isFocus) {
      if (this.streak.tick(today, 1)) this.onStreakDay()
    }
    const s = this.stats
    s.rescues = this.expedition.state.rescues
    s.speciesInPark = this.park.speciesCount
    s.hatched = this.incubator.state.hatched
    s.rareHatched = this.incubator.state.rareHatched
    s.parkLevel = this.park.state.level
    s.fundsEarned = this.totalFunds
    s.pomodoros = this.pomodoro.completed
    s.canyonExpeditions = this.expedition.state.completed.amber_canyon
    s.incidents = this.park.state.incidentsResolved
    s.albumSeen = this.album.seenCount
    for (const id of this.achievements.check(s, this.newAchievements)) {
      this.toasts.push(t('toast.achievement'), achievementName(id), '#f59e0b', 5)
      this.events.push({ type: 'achievement', id })
    }
  }

  private earn(amount: number): void {
    if (amount <= 0) return
    this.funds += amount
    this.totalFunds += amount
  }

  // ---------------------------------------------------------------- resultados

  private handleExpedition(list: readonly ExpeditionOutcome[]): void {
    const show = this.mode === 'expedition'
    for (const o of list) {
      switch (o.type) {
        case 'dna': {
          this.incubator.addDna(o.species, o.amount)
          this.album.see(o.species)
          this.teamXp(EXPEDITION.eventXp)
          if (show) {
            this.floats.spawn(t('float.dna', { n: o.amount }), o.x, GROUND_Y - 40, '#fbbf24')
            this.particles.dnaSparkle(o.x, GROUND_Y - 10)
          }
          this.events.push({ type: 'dna' })
          break
        }
        case 'egg': {
          const kept = this.incubator.addAmberEgg(o.species)
          this.toasts.push(t('toast.amberEgg'), kept ? SPECIES[o.species].name : t('toast.amberEggToDna'), '#f59e0b')
          if (show) this.particles.goldenAura(o.x, GROUND_Y - 6, 20, 12)
          break
        }
        case 'funds': {
          this.earn(o.amount)
          if (show) {
            this.floats.spawn(t('float.funds', { n: formatNumber(o.amount) }), o.x, GROUND_Y - 54, '#fde68a')
            this.particles.coins(o.x, GROUND_Y - 20, 4)
          }
          this.events.push({ type: 'coin' })
          break
        }
        case 'photo': {
          const value = Math.round(o.value * (1 + this.streak.bonus))
          this.earn(value)
          const isNew = this.album.photo(o.species, value, momentOf(o.pose, this.weather.raining))
          if (isNew) this.toasts.push(t('toast.newSpecies'), SPECIES[o.species].name, RARITY_COLOR[SPECIES[o.species].rarity])
          if (show) this.floats.spawn(t('float.photo', { n: formatNumber(value) }), o.x, GROUND_Y - 70, '#fef3c7')
          this.events.push({ type: 'photo' })
          break
        }
        case 'rescued':
          this.onRescued(o.species, o.x, show)
          break
        case 'fled': {
          if (show) this.floats.spawn(t('float.fled'), o.x, GROUND_Y - 64, '#cbd5e1')
          break
        }
        case 'stage':
          this.events.push({ type: 'progressChanged' })
          break
        case 'complete': {
          this.earn(o.funds)
          this.teamXp(o.xp)
          this.toasts.push(t('toast.expeditionDone', { biome: BIOMES[o.biome].name, level: o.level }), t('toast.expeditionReward', { n: formatNumber(o.funds) }), '#a3e635', 5)
          if (o.biome === 'fern_valley' && this.expedition.state.completed.fern_valley === 1) {
            this.toasts.push(t('toast.biomeUnlocked'), BIOMES.amber_canyon.name, '#fb923c', 6)
          }
          if (totalCompleted(this.expedition.state) === BIOMES.coral_lagoon.unlockExpeditions) {
            this.toasts.push(t('toast.biomeUnlocked'), BIOMES.coral_lagoon.name, '#22d3ee', 6)
          }
          this.events.push({ type: 'complete' })
          this.events.push({ type: 'progressChanged' })
          break
        }
      }
    }
  }

  private onRescued(id: SpeciesId, x: number, show: boolean): void {
    const def = SPECIES[id]
    this.album.rescued(id)
    this.teamXp(EXPEDITION.rescueXp)
    if (this.streak.rescue(dateKey(new Date()))) this.onStreakDay()
    if (this.park.enclosure(id)) {
      // Especie repetida: muestra de ADN y donación de los visitantes (no se amontonan en el parque).
      const dna = Math.max(1, Math.round(def.dnaForEgg * EXPEDITION.duplicateDnaFraction))
      const funds = Math.round(EXPEDITION.duplicateFunds * this.expedition.level)
      this.incubator.addDna(id, dna)
      this.earn(funds)
      this.toasts.push(t('toast.duplicate', { name: def.name }), t('toast.duplicateReward', { dna, n: formatNumber(funds) }), '#5eead4')
    } else {
      this.park.addDino(id, false)
      this.toasts.push(t('toast.rescued'), t('toast.toPark', { name: def.name }), RARITY_COLOR[def.rarity], 5)
    }
    if (show) {
      this.floats.spawn(t('float.rescued'), x, GROUND_Y - 80, '#86efac', true)
      this.particles.bond(x, this.eventCenterY(id))
      this.shake.shake('light')
    }
    this.events.push({ type: 'rescue', species: id })
    this.events.push({ type: 'progressChanged' })
  }

  private handlePark(list: readonly ParkOutcome[]): void {
    for (const o of list) {
      if (o.type === 'incident') {
        this.toasts.push(t('toast.incident'), t('toast.incidentText', { name: SPECIES[o.species].name }), '#f87171', 6)
        this.events.push({ type: 'incident' })
      } else {
        this.earn(o.funds)
        if (this.mode === 'park') {
          const x = this.park.zoneCenter(o.species)
          this.floats.spawn(t(o.manual ? 'float.calmedManual' : 'float.calmedVet'), x, GROUND_Y - 70, '#5eead4')
          this.particles.bond(x, GROUND_Y - 30)
        }
        this.events.push({ type: 'incidentResolved' })
      }
    }
  }

  private handleIncubator(list: readonly IncubatorOutcome[]): void {
    for (const o of list) {
      if (o.type === 'rareSecured') {
        this.toasts.push(t('toast.rareSecured'), SPECIES[o.species].name, '#c084fc')
        continue
      }
      this.album.hatched(o.species)
      this.park.addDino(o.species, o.rare)
      if (this.streak.rescue(dateKey(new Date()))) this.onStreakDay()
      this.toasts.push(t(o.rare ? 'toast.hatchedRare' : 'toast.hatched'), SPECIES[o.species].name, o.rare ? '#c084fc' : '#fbbf24', 6)
      if (this.mode === 'park') this.particles.goldenAura(70, GROUND_Y - 20, 30, 16)
      this.events.push({ type: 'hatch', rare: o.rare })
      this.events.push({ type: 'progressChanged' })
    }
  }

  private teamXp(amount: number): void {
    for (const id of this.team.addTeamXp(amount, this.levelUps)) {
      this.toasts.push(t('toast.levelUp'), t('toast.levelUpText', { name: specialistLabel(id), level: this.team.member(id).level }), SPECIALIST_COLOR[id])
      this.events.push({ type: 'levelUp' })
    }
  }

  private onPomodoroDone(): void {
    this.handleIncubator(this.incubator.pomodoroCompleted())
    this.toasts.push(t('toast.pomodoroDone'), t('toast.pomodoroText'), '#f59e0b', 6)
    this.particles.goldenAura(this.mode === 'park' ? 70 : this.specialistX(0), GROUND_Y - 20, 40, 18)
    this.events.push({ type: 'pomodoroDone' })
  }

  private onStreakDay(): void {
    this.toasts.push(t('toast.streak', { n: this.streak.state.current }), t('toast.streakText', { n: Math.round(this.streak.bonus * 100) }), '#fbbf24', 5)
    this.events.push({ type: 'progressChanged' })
  }

  // ---------------------------------------------------------------- habilidades

  /** Usa la habilidad de un especialista si su energía está llena. */
  useAbility(id: SpecialistId): boolean {
    if (!this.team.consume(id)) return false
    const ability = ABILITY_OF[id]
    switch (ability) {
      case 'flare':
        this.expedition.flare()
        break
      case 'calmProtocol':
        this.expedition.calmEncounter()
        this.handlePark(this.park.calmProtocol())
        break
      case 'burst':
        this.team.startBurst()
        break
      case 'scan':
        this.team.startScan()
        break
    }
    this.toasts.push(t(`ability.${ability}.name`), t(`ability.${ability}.text`), SPECIALIST_COLOR[id], 3)
    this.events.push({ type: 'ability', id: ability })
    return true
  }

  /** Modo idle: cada habilidad se usa sola cuando tiene sentido. */
  private autoAbilities(): void {
    for (const id of SPECIALIST_IDS) {
      if (!this.team.isReady(id)) continue
      const e = this.expedition.event
      const useful =
        id === 'vet'
          ? this.park.incident !== null || (this.expedition.hasEvent && e.kind === 'encounter' && e.stress > EXPEDITION.stressSlowdownFrom)
          : id === 'photographer'
            ? this.park.dinoCount > 0 || (e.kind === 'encounter' && e.active)
            : true
      if (useful) this.useAbility(id)
    }
  }

  // ---------------------------------------------------------------- compras y acciones del panel

  private spend(cost: number): boolean {
    if (this.funds < cost) return false
    this.funds -= cost
    return true
  }

  upgradeGear(id: SpecialistId, slot: GearSlot): BuyResult {
    if (!this.team.canUpgradeGear(id, slot)) return 'max'
    if (!this.spend(gearUpgradeCost(this.team.member(id).gear[slot]))) return 'funds'
    this.team.upgradeGear(id, slot)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  upgradeFence(id: SpeciesId): BuyResult {
    const e = this.park.enclosure(id)
    if (!e) return 'locked'
    if (e.fence >= 5) return 'max'
    if (!this.spend(fenceUpgradeCost(e.fence))) return 'funds'
    this.park.upgradeFence(id)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  upgradePark(): BuyResult {
    const cost = parkLevelCost(this.park.state.level)
    if (cost === null) return 'max'
    if (!this.spend(cost)) return 'funds'
    this.park.upgradeLevel()
    this.toasts.push(t('toast.parkLevel', { level: this.park.state.level }), t(`parkLevel.${this.park.state.level}` as TranslationKey), '#f59e0b', 5)
    this.events.push({ type: 'progressChanged' })
    return 'ok'
  }

  prepareEgg(id: SpeciesId): boolean {
    const ok = this.incubator.prepare(id)
    if (ok) this.events.push({ type: 'progressChanged' })
    return ok
  }

  setBiome(biome: PlayableBiomeId): boolean {
    if (!isBiomeUnlocked(this.expedition.state, biome)) return false
    const ok = this.expedition.setBiome(biome)
    if (ok) {
      this.ambient.setKind(ambientFor(this.mode, biome))
      this.weather.sanitize(this.weatherOptions())
      this.events.push({ type: 'progressChanged' })
    }
    return ok
  }

  setLeader(id: SpecialistId): void {
    this.team.setLeader(id)
    this.events.push({ type: 'progressChanged' })
  }

  rotateLeader(): SpecialistId {
    const id = this.team.rotateLeader()
    this.events.push({ type: 'progressChanged' })
    return id
  }

  startPomodoro(now: number, testMode = false): void {
    this.pomodoro.start(testMode ? POMODORO.testSeconds : POMODORO.defaultSeconds, now)
  }

  cancelPomodoro(): void {
    this.pomodoro.cancel()
  }

  // ---------------------------------------------------------------- clics en la franja

  /** ¿Hay algo clicable en (x, y) de la franja de 140 px? Usa posiciones BASE (sin sacudida). */
  isInteractiveAt(x: number, y: number): boolean {
    return this.targetAt(x, y) !== null
  }

  private targetAt(x: number, y: number): 'leader' | 'event' | 'incident' | ParkWalker | null {
    const h = this.hit
    if (this.mode === 'expedition') {
      h.width = TEAM_LAYOUT.hitWidth
      h.height = TEAM_LAYOUT.hitHeight
      h.x = this.specialistX(0) - h.width / 2
      h.y = GROUND_Y - h.height
      if (pointInRect(x, y, h, 2)) return 'leader'
      const e = this.expedition.event
      if (this.expedition.hasEvent && e.active) {
        const box = e.kind === 'encounter' ? DINO_BOX[SPECIES[e.species].size] : DINO_BOX.small
        h.width = box.w
        h.height = box.h
        h.x = e.x - box.w / 2
        h.y = (e.kind === 'encounter' ? this.eventCenterY(e.species) : GROUND_Y - box.h / 2) - box.h / 2
        if (pointInRect(x, y, h, 2)) return 'event'
      }
      return null
    }
    const inc = this.park.incident
    if (inc) {
      h.width = 44
      h.height = 44
      h.x = inc.x - 22
      h.y = GROUND_Y - 96
      if (pointInRect(x, y, h, 4)) return 'incident'
    }
    for (const w of this.park.walkers) {
      const box = DINO_BOX[SPECIES[w.species].size]
      h.width = box.w
      h.height = box.h
      h.x = w.x - box.w / 2
      h.y = this.walkerCenterY(w) - box.h / 2
      if (pointInRect(x, y, h)) return w
    }
    return null
  }

  /** Clic del jugador en la franja. Devuelve true si hizo algo. */
  click(x: number, y: number): boolean {
    const target = this.targetAt(x, y)
    if (target === null) return false
    if (target === 'leader' || target === 'event') {
      if (!this.team.tryImpulse()) return true
      this.team.chargeAll(ENERGY.perPulse)
      if (this.expedition.impulse()) {
        const e = this.expedition.event
        this.particles.puff(e.x, GROUND_Y - 8, ['#a3e635', '#fef3c7'], 5, 4)
      }
      this.events.push({ type: 'click' })
      return true
    }
    if (target === 'incident') {
      this.handlePark(this.park.clickIncident())
      this.shake.shake('light')
      this.events.push({ type: 'click' })
      return true
    }
    this.park.pokeWalker(target)
    this.events.push({ type: 'click' })
    return true
  }

  // ---------------------------------------------------------------- guardado

  toSaveData(now: number): SaveData {
    return {
      game: 'amber-frontier',
      version: SAVE.version,
      savedAt: now,
      lastSavedTimestamp: now,
      settings: { ...this.settings },
      mode: this.mode,
      funds: Math.floor(this.funds),
      totalFunds: Math.floor(this.totalFunds),
      pomodoros: this.pomodoro.completed,
      team: this.team.state,
      expedition: this.expedition.state,
      park: this.park.state,
      incubator: this.incubator.state,
      album: this.album.state,
      streak: this.streak.state,
      achievements: this.achievements.list(),
    }
  }

  /** Carga una partida ya validada y calcula la producción ausente. */
  load(g: LoadedGame, now: number): void {
    this.settings = g.settings
    this.funds = g.funds
    this.totalFunds = Math.max(g.totalFunds, g.funds)
    this.pomodoro.completed = g.pomodoros
    this.team.state = g.team
    this.expedition.state = g.expedition
    this.expedition.hasEvent = false
    this.park.state = g.park
    this.park.incident = null
    this.park.markRosterDirty()
    this.incubator.state = g.incubator
    this.album.state = g.album
    this.streak.state = g.streak
    this.achievements.load(g.achievements)
    this.weather.enabled = g.settings.weatherEnabled
    this.mode = g.mode
    this.ambient.setKind(ambientFor(this.mode, this.expedition.biome))
    const fpm = this.park.baseFundsPerMinute() * (1 + this.streak.bonus)
    const report = computeOffline(g.lastSavedTimestamp, now, fpm)
    if (report) {
      this.earn(report.funds)
      this.offlineReport = report
    }
  }
}

function specialistLabel(id: SpecialistId): string {
  return t(`spec.${id}.name`)
}
