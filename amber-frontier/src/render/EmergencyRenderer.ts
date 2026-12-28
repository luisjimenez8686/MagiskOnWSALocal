import { CONTAINMENT_EMERGENCY as CE, CONTAINMENT_RIG as CR, DISTRICTS, GAME_HEIGHT, GROUND_Y, GROWTH, HIT_FLASH, RESPONSE_TEAM, STRIKE, TURRET } from '../game/config'
import type { Fugitive } from '../game/ContainmentEmergencySystem'
import { FLYER_ALTITUDE, type GameWorld } from '../game/GameWorld'
import { ParkSystem } from '../game/ParkSystem'
import { SPECIES } from '../game/speciesCatalog'
import { t, type TranslationKey } from '../i18n'
import { crewLook, type CrewRenderer } from './CrewRenderer'
import { EnemyStrike, StrikeBursts } from './EnemyStrike'
import { FieldArt } from './FieldArt'
import { DINO_STEPS } from './sprites/dinoTurn'
import { dinoTurns, pastFront, Turns, turnSeconds, turnStep } from './turning'
import type { FieldVehicles } from './FieldVehicles'
import { iconCanvas } from './IconArt'
import { BEACON_H, BEACON_LAMP, BEACON_W, beaconArt, BREACH_X, breachArt, BUOY_H, BUOY_W, buoyArt, haloArt, rescueRov, ROV_H, ROV_W, SPARKS, SWEEP_H, SWEEP_W, sweepArt, type BreachKind } from './park/EmergencyArt'
import type { ProjectilePool } from './ProjectilePool'
import { RigRenderer } from './RigRenderer'
import type { SceneLight } from './SceneLight'
import type { Silhouettes } from './Silhouettes'
import { rocking, soft } from './softLight'
import { variantSheet, variantStrike } from './sprites/DinoVariants'
import { fill, oval } from './sprites/hdDraw'
import { px } from './sprites/pixelArt'
import { OUTLINE, type BakedSheet } from './sprites/sheet'
import type { TacticalArt } from './TacticalArt'
import { moodArt } from './TrailArt'
import { JeepCrew } from './vehicles/JeepCrew'
import { coneArt } from './vehicles/SmallArt'

/** Alto máximo de un animal en la franja (Estilo M) y dentro de una laguna, y escala a la que vive en su recinto. */
const MAX_H = 98
const MAX_TANK_H = 66
const LABEL_FONT = 'bold 8px "Courier New", monospace'
/** Altura del centro de un volador al rozar el suelo en su zambullida. */
const SKIM = 24
const BAR_W = 76
/** Lo que tarda un volador en posarse dormido, o en encogerse cualquiera para dormir (s). */
const SETTLE = 0.6
const ROV_CONE_H = 52
const LAMPS = 2
/** Vueltas por segundo de las lámparas. */
const SPIN = 0.9

/**
 * Emergencias de contención en el Parque: la cerca rota con sus chispas, las balizas del perímetro, el animal fuera de
 * su recinto, el equipo que acude, los drones de respaldo y las barras. Dibuja en px del parque y solo lee el mundo.
 */
export class EmergencyRenderer {
  private readonly turns = new Turns()
  private readonly strike = new EnemyStrike()
  private readonly look = crewLook()
  private readonly breaches: Partial<Record<BreachKind, HTMLCanvasElement>> = {}
  private readonly beacons: HTMLCanvasElement[] = []
  private readonly buoys: HTMLCanvasElement[] = []
  private readonly rovs: HTMLCanvasElement[] = []
  private readonly halo = [haloArt('#fbbf24', 17, 0.95), haloArt('#ff5a45', 17, 0.95)] as const
  private readonly sweep = [sweepArt('#fcd34d'), sweepArt('#ff7a66')] as const
  private readonly arc = haloArt('#bfe9ff', 9, 1)
  private readonly heart = moodArt('heart')
  /** (L5·24) Red, boya, barrera o cebo. */
  private readonly rig: RigRenderer
  private readonly zzz = moodArt('zzz')
  private cone: HTMLCanvasElement | null = null
  /** Lo último que se midió del animal: centro, borde superior y ancho. */
  private mid = 0
  private top = 0
  private wide = 0
  private high = 0

  constructor(
    private readonly light: SceneLight,
    private readonly vehicles: FieldVehicles,
    private readonly cabin: JeepCrew,
    private readonly crew: CrewRenderer,
    private readonly shots: ProjectilePool,
    private readonly bursts: StrikeBursts,
    private readonly tactical: TacticalArt,
    private readonly flash: Silhouettes,
  ) {
    this.rig = new RigRenderer(light)
  }

  /**
   * Con el parque ya desplazado a sus px. `front` = por delante de la vegetación del primer término (el paseo); si no,
   * dentro del recinto: todo lo de una laguna, y el animal de tierra mientras aún no ha salido.
   */
  draw(ctx: CanvasRenderingContext2D, w: GameWorld, front: boolean, clean: boolean): void {
    const r = w.response
    const em = w.emergency
    if (!r.on) return
    if (!front) {
      if (r.wet) this.scene(ctx, w)
      else if (em.active && em.out01 < 0.4) this.drawFoe(ctx, w)
      return
    }
    if (!r.wet) this.scene(ctx, w)
    this.drawBeacons(ctx, w)
    if (!clean && em.phase === 'fight') this.drawBars(ctx, w)
  }

  /** El boquete, el equipo con su todoterreno, el animal y los efectos, de atrás hacia delante. */
  private scene(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const r = w.response
    const em = w.emergency
    const e = em.foe
    const night = w.dayNight.phase === 'night'
    const time = w.time
    this.drawBreach(ctx, w)
    const o = this.look
    o.kit = r.wet ? 'dive' : null
    o.wet = r.wet
    o.shots = em.phase === 'fight' ? em.squad.shots : null
    o.hurt = em.phase === 'fight' ? em.squad.hurt : 0
    o.recoil = 14
    o.lights = o.leadLight = night && !r.wet
    o.cheer = false
    o.drop = 0
    o.alpha = 1
    if (r.wet) {
      // Bajan desde la superficie: lo que asoma por encima del agua no se ve.
      const u = r.dive * r.dive * (3 - 2 * r.dive)
      o.drop = 5 - Math.round(u * RESPONSE_TEAM.diveDepth)
      ctx.save()
      ctx.beginPath()
      ctx.rect(w.park.camera.px - 40, DISTRICTS.surface + 1, w.width + 80, GAME_HEIGHT)
      ctx.clip()
    }
    this.crew.draw(ctx, w, r.cast, o, true)
    if (em.active && r.wet) this.rig.drawUnder(ctx, em, time)
    if (em.active && (r.wet || em.out01 >= 0.4)) {
      this.drawFoe(ctx, w)
      if (em.phase === 'alert') this.rig.warm(em, this.wide, this.high)
      else if (!r.wet) this.rig.drawFront(ctx, em, Math.round(e.x), this.wide, this.high, time)
    }
    if (!r.wet) {
      const module = w.crew.vehicle
      if (night) this.vehicles.drawJeepLights(ctx, r.truckX, module)
      // (L5·69) Llegan y se van con el líder al volante y los demás detrás.
      this.vehicles.drawJeepBack(ctx, r.truckX, time, r.rolled, r.driving, module, JeepCrew.led(w, r.cast))
      this.cabin.draw(ctx, w, r.cast, r.truckX, this.vehicles.jolt(r.rolled, r.driving), false, null)
      this.vehicles.drawJeepFront(ctx, r.truckX, time, r.rolled, r.driving, module, night)
    }
    const sq = em.squad
    const lead = r.cast.of(w.formation()[0] ?? 'tracker')
    const turretX = e.standX - DISTRICTS.landHalf[SPECIES[e.species].size] - CE.stage.gap + TURRET.ahead
    if (em.phase === 'fight' && sq.turret > 0) {
      const rise = Math.min(1, (TURRET.seconds - sq.turret) / TURRET.deploySeconds, sq.turret / TURRET.deploySeconds)
      this.vehicles.drawTurret(ctx, turretX, rise, rise >= 1 && sq.turretT > TURRET.every - 0.16)
    }
    this.crew.draw(ctx, w, r.cast, o, false)
    if (em.phase === 'fight') {
      this.bursts.draw(ctx, this.strike, Math.round(lead.x) + 16)
      if (sq.dome > 0) this.tactical.drawDome(ctx, lead.x - CE.stage.spacing * 2.05 - 40, lead.x + 40, sq.dome * 2, time)
      this.shots.draw(ctx, time, sq.shots, r.cast, turretX, this.mid, Math.round(this.strike.dx), Math.round(this.strike.dy), false, o.drop)
    }
    if (em.phase === 'drones' || (!em.won && (em.phase === 'sedated' || em.phase === 'return'))) this.drawBackup(ctx, w)
    if (r.wet) ctx.restore()
  }

  // ---------------------------------------------------------------- el animal

  private drawFoe(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const em = w.emergency
    const e = em.foe
    const d = SPECIES[e.species]
    const wet = d.diet === 'swimmer'
    const flyer = d.diet === 'flyer'
    const alpha = e.stage === 'alpha'
    const sheet = variantSheet(e.species, e.rare, e.morph, e.female, e.patternSeed, false, alpha, e.region)
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const grown = e.stage === 'juvenile' ? GROWTH.juvenileScale : alpha ? GROWTH.alphaScale : 1
    const out = em.out01
    // En su recinto se ve un poco más lejos: crece al salir al paseo.
    const k = Math.min(grown, (wet ? MAX_TANK_H : MAX_H) / fh) * (wet ? 1 : DISTRICTS.scale + (1 - DISTRICTS.scale) * out)
    const h = Math.round(fh * k)
    const time = w.time
    const asleep = em.phase === 'sedated'
    const nap = asleep ? Math.min(1, em.t / SETTLE) : 0
    const rest = nap * nap * (3 - 2 * nap)
    const home = this.homeY(w, h, flyer, wet)
    let bottom: number
    if (flyer) {
      // Bajo la red apenas puede moverse, y más abajo.
      const pull = RigRenderer.pull(em)
      const air = GROUND_Y - FLYER_ALTITUDE + CR.netDrop * pull + Math.sin(time * 2.2) * 3 * (1 - pull * 0.7) + h / 2
      bottom = home + (air - home) * out
      // Se posa para dormir y, al despertar, remonta.
      const down = asleep ? rest : em.phase === 'return' ? 1 - Math.min(1, em.t / SETTLE) : 0
      bottom += (GROUND_Y + 2 - bottom) * down
    } else if (wet) {
      const water = (DISTRICTS.surface + DISTRICTS.bed) / 2 + Math.sin(time * 1.6) * 2 + h / 2
      bottom = home + (water - home) * out + (Math.min(DISTRICTS.bed - 2, water + 8) - water) * rest
    } else bottom = GROUND_Y + 4 - 2 * out
    bottom = Math.round(bottom)
    this.top = bottom - h
    this.mid = bottom - h / 2
    this.wide = fw * k
    this.high = h

    const x = Math.round(e.x)
    const going = e.pose === 'walk'
    // De salida mira hacia donde va; plantado, al equipo; de vuelta, a su casa.
    const right = going && (em.phase === 'return' ? e.breachX > e.standX : e.standX > e.homeX)
    const s = this.strike
    const fights = em.phase === 'fight'
    const held = !fights || e.status.stun > 0 || e.status.deep > 0 || em.rig.holds
    const ramming = e.charge >= 0 && e.move === 'ram'
    const roared = e.struckBig && e.pose === 'roar'
    const next = held || (e.charge >= 0 && !ramming) ? Infinity : ramming ? e.charge : e.attackT
    // Contra la barrera no llega hasta el equipo.
    const lead = em.rig.through < 1 ? RigRenderer.wallX(em, this.wide) - 8 : e.standX - DISTRICTS.landHalf[d.size] - CE.stage.gap
    s.solve(e.species, next, fights && !roared ? e.struckT : 99, ramming ? CE.charge.warn : STRIKE.wind, ramming || e.struckBig, x - this.wide / 2 - lead, wet ? 0 : GROUND_Y - SKIM - this.mid, time)
    // Sus posturas de ataque se hornean mientras ruge junto a la cerca, no en el primer golpe.
    if (em.phase === 'alert') variantStrike(e.species, e.rare, e.morph, e.female, e.patternSeed, alpha, e.region, false)

    if (!wet && !flyer) {
      ctx.globalAlpha = 0.3
      oval(ctx, x + Math.round(s.dx), bottom - 1, Math.round(this.wide * 0.4), 3, '#0b1220')
      ctx.globalAlpha = 1
    }
    const flying = flyer && !(asleep && nap >= 1)
    const anim = asleep ? (flyer && nap >= 1 ? 'perch' : 'idle') : s.flip && s.style === 'dive' ? 'walk' : flying && e.pose === 'idle' ? 'walk' : e.pose
    const tick = asleep && !flying ? 0 : Math.floor(time * (anim === 'roar' ? 5 : going ? 10 : 6))
    // Dormido se encoge un poco y respira despacio.
    const squash = 1 - rest * (0.17 + Math.sin(time * 2.1) * 0.02)
    const spun = this.turns.progress(e, right ? 1 : -1, time, turnSeconds(this.wide))
    dinoTurns.warm(sheet, time)
    if (spun < 1 && s.row === 'base' && s.turn === 0 && !asleep) this.spin(ctx, sheet, turnStep(spun), x, bottom, k, right)
    else this.beast(ctx, e, alpha, sheet, anim, tick, x, bottom, k, squash, right, false)
    if (e.hitFlash > 0 && fights) {
      ctx.globalAlpha = HIT_FLASH.alpha * Math.min(1, e.hitFlash / HIT_FLASH.seconds)
      this.beast(ctx, e, alpha, sheet, anim, tick, x, bottom, k, squash, right, true)
      ctx.globalAlpha = 1
    }
    if (e.maxShield > 0 && e.shield > 0 && fights) this.tactical.drawBubble(ctx, x + s.dx, this.mid, this.wide + 14, h + 12, time)
    if (fights) this.drawSigns(ctx, w, e, x)
    else if (asleep) this.drawSleep(ctx, x, h, em.t, em.won, time)
    else if (em.phase === 'return') this.drawBubbleOver(ctx, this.heart, x, em.t, time)
    if (fights && roared && e.struckT < 0.7) this.drawRoar(ctx, x - this.wide * 0.42, this.top + h * 0.26, e.struckT / 0.7)
  }

  /** Borde inferior del animal dentro de su recinto (el paseante que dejó su sitio vacío sigue ahí, sin dibujarse). */
  private homeY(w: GameWorld, h: number, flyer: boolean, wet: boolean): number {
    if (!flyer && !wet) return GROUND_Y + 4
    for (const wk of w.park.walkers) {
      if (!wk.out) continue
      if (wet) return ParkSystem.swimY(wk, h) + h / 2
      return wk.settle >= 1 && wk.perchY >= 0 ? wk.perchY : ParkSystem.flyY(wk, h) + h / 2
    }
    return wet ? DISTRICTS.bed - 6 : GROUND_Y - 30
  }

  /** Dándose la vuelta hacia `right`, en el paso `step` (0–10). */
  private spin(ctx: CanvasRenderingContext2D, sheet: BakedSheet, step: number, x: number, bottom: number, k: number, right: boolean): void {
    const img = dinoTurns.frame(sheet, Math.max(1, Math.min(DINO_STEPS - 1, step)))
    FieldArt.drawScaledXY(ctx, this.light.of(img), 0, 0, img.width, img.height, x, bottom - (step & 1), k, k, pastFront(step) === right)
  }

  private beast(ctx: CanvasRenderingContext2D, e: Fugitive, alpha: boolean, base: BakedSheet, anim: string, tick: number, x: number, bottom: number, k: number, squash: number, right: boolean, white: boolean): void {
    const s = this.strike
    const hit = s.row === 'base' ? null : variantStrike(e.species, e.rare, e.morph, e.female, e.patternSeed, alpha, e.region, false)
    const sheet = hit ?? base
    const name = hit ? s.row : base.rows[anim] === undefined ? 'idle' : anim
    const cell = hit ? s.cell : tick % (sheet.frames[name] ?? 1)
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const flip = right !== s.flip
    const cx = x + s.dx + (hit ? (flip ? -hit.ax : hit.ax) * k : 0)
    const by = Math.round(bottom + s.dy + (hit ? hit.ay * k : 0))
    if (s.turn > 0) {
      const img = dinoTurns.frame(base, s.turn)
      FieldArt.drawScaledXY(ctx, white ? this.flash.of(img) : this.light.of(img), 0, 0, img.width, img.height, cx, by, k, k * squash, right !== pastFront(s.turn))
      return
    }
    FieldArt.drawScaledXY(ctx, white ? this.flash.of(sheet.canvas) : this.light.of(sheet.canvas), cell * fw, (sheet.rows[name] ?? 0) * fh, fw, fh, cx, by, k, k * squash, flip)
  }

  /** Estados sobre la cabeza y el «¡!» con lo que queda para pararlo. */
  private drawSigns(ctx: CanvasRenderingContext2D, w: GameWorld, e: Fugitive, x: number): void {
    const time = w.time
    if (e.status.stun > 0) stars(ctx, x - this.wide * 0.2, this.top + 4, 13, time * 7, 4)
    this.tactical.drawStatus(ctx, e.status, x, Math.max(28, this.top - 13), 0, time)
    if (e.charge < 0) return
    const ix = Math.round(x - this.wide / 2 - 20)
    const iy = Math.max(30, Math.round(this.top + 2)) - (Math.floor(time * 8) % 2)
    const u = Math.max(0, Math.min(1, e.charge / CE.charge.warn))
    // Un anillo que se cierra: cuando toca el icono, llega el golpe.
    ring(ctx, ix + 8, iy + 8, 10 + Math.round(u * 15), u > 0.35 ? '#fde047' : '#fb7185')
    ctx.drawImage(iconCanvas('charge'), ix, iy)
    fill(ctx, ix, iy + 18, 16, 3, OUTLINE)
    fill(ctx, ix + 1, iy + 19, Math.round(14 * u), 1, '#fde047')
  }

  /** Sedación segura: destello azul y ámbar de medio segundo, estrellas que giran y, enseguida, a dormir. */
  private drawSleep(ctx: CanvasRenderingContext2D, x: number, h: number, t0: number, won: boolean, time: number): void {
    if (t0 < 0.5) {
      const u = t0 / 0.5
      for (let i = 0; i < 2; i++) {
        const v = Math.min(1, Math.max(0, u * 1.35 - i * 0.35))
        if (v <= 0 || v >= 1) continue
        ctx.globalAlpha = (1 - v) * 0.5
        oval(ctx, x, Math.round(this.mid), Math.round(this.wide * (0.18 + v * 0.44)), Math.round(h * (0.16 + v * 0.42)), i === 0 ? '#38bdf8' : '#fbbf24')
      }
      ctx.globalAlpha = 1
    }
    const head = x - this.wide * 0.22
    const top = this.top + h * 0.17
    stars(ctx, head, Math.max(32, top - 5), 15, time * 6, 5)
    if (t0 > 0.55) this.drawBubbleOver(ctx, this.zzz, x + this.wide * 0.12, t0 - 0.55, time)
    if (won && t0 < 1) for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.3
      const r = 12 + t0 * 34
      ctx.globalAlpha = 1 - t0
      px(ctx, Math.round(x + Math.cos(a) * r * 1.5), Math.round(this.mid + Math.sin(a) * r * 0.7), i % 2 ? '#fde68a' : '#7dd3fc')
    }
    ctx.globalAlpha = 1
  }

  private drawBubbleOver(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, age: number, time: number): void {
    ctx.globalAlpha = Math.min(1, age * 4)
    ctx.drawImage(img, Math.round(x - img.width / 2), Math.max(26, Math.round(this.top - img.height - 3)) - (Math.floor(time * 2) % 2))
    ctx.globalAlpha = 1
  }

  /** Rugido: tres ondas que salen de la boca hacia el equipo. */
  private drawRoar(ctx: CanvasRenderingContext2D, x: number, y: number, u: number): void {
    for (let i = 0; i < 3; i++) {
      const v = u * 1.5 - i * 0.22
      if (v <= 0 || v >= 1) continue
      const r = 10 + v * 74
      ctx.globalAlpha = (1 - v) * 0.75
      ctx.fillStyle = i === 1 ? '#fde68a' : '#f8fafc'
      const n = Math.ceil(r * 0.9)
      for (let j = 0; j <= n; j++) {
        const a = Math.PI + (j / n - 0.5) * 1.15
        ctx.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 2, 2)
      }
    }
    ctx.globalAlpha = 1
  }

  // ---------------------------------------------------------------- el recinto

  /** El boquete por el que salió, con sus chispas; se repara (se desvanece) cuando el equipo se marcha. */
  private drawBreach(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const em = w.emergency
    const e = em.foe
    const plot = w.park.plotOf(e.species)
    if (!plot) return
    const fence = w.park.enclosure(e.species)?.fence ?? 1
    const kind: BreachKind = w.response.wet ? 'gate' : SPECIES[e.species].diet === 'flyer' ? 'net' : fence >= 5 ? 'wall' : fence >= 3 ? 'cable' : 'log'
    const img = (this.breaches[kind] ??= breachArt(kind))
    const x = e.breachX
    const left = Math.round(x - BREACH_X)
    const top = GAME_HEIGHT - img.height
    const time = w.time
    const show = w.response.alarm
    ctx.globalAlpha = w.response.leaving ? show : 1
    ctx.drawImage(this.light.of(img), left, top)
    // Se rompe de golpe: polvo y astillas en el primer medio segundo.
    if (em.phase === 'alert' && em.t < 0.7) {
      const u = em.t / 0.7
      for (let i = 0; i < 12; i++) {
        const a = -0.2 - i * 0.25
        const v = 26 + (i * 17) % 34
        ctx.globalAlpha = 0.75 * (1 - u)
        oval(ctx, Math.round(x + Math.cos(a) * v * u * 1.6), Math.round(GROUND_Y - 8 + Math.sin(a) * v * u + 26 * u * u), 5 - Math.round(u * 3), 4 - Math.round(u * 2), kind === 'gate' ? '#d8f6ff' : '#cdb189')
      }
    }
    ctx.globalAlpha = 1
    if (!w.response.leaving) for (let i = 0; i < 2; i++) {
      const at = SPARKS[kind][i]
      if (at) this.sparks(ctx, x + at[0], top + at[1], time + i * 0.83, i)
    }
  }

  /** Un cortocircuito: a ratos salta un arco azul y caen unas chispas que rebotan. */
  private sparks(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, seed: number): void {
    const cycle = 1.25 + seed * 0.3
    const p = (time % cycle) / 0.75
    if (p >= 1) return
    const turn = Math.floor(time / cycle)
    if (p < 0.4 && Math.floor(time * 22) % 3 !== 0) {
      ctx.drawImage(this.arc, Math.round(x - 9), Math.round(y - 9))
      fill(ctx, x - 1, y - 1, 3, 3, '#ffffff')
      let ax = x
      let ay = y
      for (let i = 0; i < 4; i++) {
        ax += ((turn * 7 + i * 5 + Math.floor(time * 22)) % 5) - 2
        ay += 2
        fill(ctx, ax, ay, 2, 2, i % 2 ? '#7dd3fc' : '#e0f2fe')
      }
    }
    for (let i = 0; i < 7; i++) {
      const vx = ((turn * 13 + i * 29) % 50) - 25
      const vy = 18 + ((turn * 11 + i * 17) % 26)
      const sy = y - vy * p + 62 * p * p
      if (sy > GROUND_Y + 8) continue
      ctx.globalAlpha = 1 - p
      fill(ctx, x + vx * p, sy, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, i % 2 ? '#fde68a' : '#fb923c')
    }
    ctx.globalAlpha = 1
  }

  /** Balizas en las dos lindes: postes que salen del suelo o, en una laguna, boyas en la superficie. */
  private drawBeacons(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const plot = w.park.plotOf(w.emergency.foe.species)
    const up = w.response.alarm
    if (!plot || up <= 0) return
    const wet = w.response.wet
    const on = !w.response.leaving
    if (wet && w.emergency.active) this.rig.drawFloat(ctx, w.emergency, w.time)
    for (let i = 0; i < LAMPS; i++) {
      const x = i === 0 ? plot.left + (wet ? 46 : 20) : plot.right - (wet ? 46 : 20)
      const turn = (w.time * SPIN + i * 0.5) % 1
      const a = turn * Math.PI * 2
      const face = !on || Math.sin(a) < -0.1 ? 0 : Math.cos(a) < -0.4 ? 1 : Math.cos(a) > 0.4 ? 3 : 2
      let ly: number
      if (wet) {
        const bob = Math.round(rocking(Math.sin(w.time * 1.7 + i * 2) * 1.5))
        const y = DISTRICTS.surface - BUOY_H + 9 + bob
        ctx.globalAlpha = up
        ctx.drawImage(this.light.of(this.buoys[i * 4 + face] ??= buoyArt(i === 1, face)), Math.round(x - BUOY_W / 2), y)
        ctx.globalAlpha = 1
        ly = y + BEACON_LAMP
      } else {
        const h = Math.round(BEACON_H * up)
        ctx.drawImage(this.light.of(this.beacons[i * 4 + face] ??= beaconArt(i === 1, face)), 0, 0, BEACON_W, h, Math.round(x - BEACON_W / 2), GROUND_Y + 6 - h, BEACON_W, h)
        ly = GROUND_Y + 6 - h + BEACON_LAMP
      }
      if (!on) continue
      // La luz da vueltas: el haz se alarga de perfil y el resplandor late cuando mira hacia aquí.
      const beam = this.sweep[i]
      const glow = this.halo[i]
      const bw = Math.round(Math.abs(Math.cos(a)) * SWEEP_W)
      if (beam && bw > 6) {
        ctx.save()
        ctx.translate(Math.round(x), Math.round(ly - SWEEP_H / 2))
        if (Math.cos(a) < 0) ctx.scale(-1, 1)
        ctx.globalAlpha = up * 0.8 * soft.beam
        ctx.drawImage(beam, 0, 0, SWEEP_W, SWEEP_H, 3, 0, bw, SWEEP_H)
        ctx.restore()
      }
      if (glow) {
        ctx.globalAlpha = up * (0.45 + 0.5 * soft.beam * Math.max(0, Math.sin(a)))
        ctx.drawImage(glow, Math.round(x - glow.width / 2), Math.round(ly - glow.height / 2))
      }
      ctx.globalAlpha = 1
    }
  }

  // ---------------------------------------------------------------- respaldo

  /** Tres drones (o robots submarinos) que bañan al animal en luz calmante; entran por la derecha y se van por ahí. */
  private drawBackup(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const em = w.emergency
    const e = em.foe
    const inn = em.phase === 'drones' ? Math.min(1, em.t / 0.8) : 1
    const out = em.phase === 'return' ? Math.min(1, em.t / 1.1) : 0
    if (out >= 1) return
    const shift = (1 - inn * (2 - inn)) * 420 + out * out * 460
    const calm = em.phase === 'drones' && inn >= 1 ? 0 : 1
    const gap = Math.max(34, this.wide * 0.34)
    for (let i = 0; i < 3; i++) {
      const x = e.standX + (i - 1) * gap + shift + i * shift * 0.12
      if (!w.response.wet) {
        this.vehicles.drawDrone(ctx, x, w.time + i * 1.9, calm, 'medic')
        continue
      }
      const y = Math.round(DISTRICTS.surface + 8 + (i % 2) * 5 + Math.sin(w.time * 2 + i * 2) * 2)
      if (calm < 1) {
        ctx.globalAlpha = 0.8
        ctx.drawImage((this.cone ??= coneArt('#34d399', ROV_CONE_H)), Math.round(x) - 12, y + ROV_H - 3)
        ctx.globalAlpha = 1
      }
      const f = Math.floor(w.time * 14 + i) % 2
      ctx.drawImage(this.light.of(this.rovs[f] ??= rescueRov(f)), Math.round(x - ROV_W / 2), y)
    }
  }

  // ---------------------------------------------------------------- barras

  /** Contención y Escudo de Adrenalina bajo el animal, con sus afinidades, y el Aguante del equipo. */
  private drawBars(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const em = w.emergency
    const e = em.foe
    const cx = Math.round(e.x)
    const x = cx - BAR_W / 2
    const shielded = e.maxShield > 0 && e.shield > 0
    const left = Math.max(0, Math.min(1, e.hp / e.maxHp))
    if (shielded) {
      fill(ctx, x - 1, GROUND_Y, BAR_W + 2, 5, OUTLINE)
      fill(ctx, x, GROUND_Y + 1, BAR_W, 2, '#16324a')
      fill(ctx, x, GROUND_Y + 1, Math.round(BAR_W * Math.min(1, e.shield / e.maxShield)), 2, '#38bdf8')
    }
    const y = GROUND_Y + 4
    fill(ctx, x - 1, y - 1, BAR_W + 2, 6, OUTLINE)
    fill(ctx, x, y, BAR_W, 4, '#1a2421')
    fill(ctx, x, y, Math.round(BAR_W * left), 4, left < 0.25 ? '#a7f3d0' : left < 0.6 ? '#f59e0b' : '#ef4444')
    fill(ctx, x, y, Math.round(BAR_W * left), 1, 'rgba(255,255,255,0.4)')
    for (let i = 1; i < 4; i++) fill(ctx, x + Math.round((BAR_W * i) / 4), y + 3, 1, 1, OUTLINE)
    label(ctx, shielded ? 'emergency.bar.adrenaline' : 'emergency.bar.containment', cx, shielded ? '#bae6fd' : '#f1f5f9')
    this.tactical.drawAffinity(ctx, e.species, cx, BAR_W + 34)
    const sq = em.squad
    const front = Math.round(e.standX - DISTRICTS.landHalf[SPECIES[e.species].size] - CE.stage.gap) + 14
    const back = front - Math.round(CE.stage.spacing * 2.05) - 28
    const ratio = Math.max(0, Math.min(1, sq.hp / Math.max(1, sq.stats.maxHp)))
    slim(ctx, back, GROUND_Y + 11, front - back, ratio, ratio < 0.3 ? '#ef4444' : ratio < 0.6 ? '#f59e0b' : '#22c55e')
    if (sq.shield > 0) fill(ctx, back, GROUND_Y + 11, Math.round((front - back) * Math.min(1, sq.shield / Math.max(1, sq.shieldMax))), 1, '#7dd3fc')
  }
}

function label(ctx: CanvasRenderingContext2D, key: TranslationKey, cx: number, color: string): void {
  const text = t(key)
  ctx.font = LABEL_FONT
  ctx.textAlign = 'center'
  ctx.lineWidth = 3
  ctx.strokeStyle = OUTLINE
  ctx.strokeText(text, cx, GAME_HEIGHT - 1)
  ctx.fillStyle = color
  ctx.fillText(text, cx, GAME_HEIGHT - 1)
  ctx.textAlign = 'left'
}

function slim(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string): void {
  fill(ctx, x - 1, y - 1, w + 2, 5, OUTLINE)
  fill(ctx, x, y, w, 3, '#1a2421')
  fill(ctx, x, y, Math.round(w * ratio), 3, color)
}

/** Estrellas de mareo que giran en óvalo; las de detrás, más pequeñas. */
function stars(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, a0: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * Math.PI * 2
    const x = Math.round(cx + Math.cos(a) * r)
    const y = Math.round(cy + Math.sin(a) * r * 0.32)
    const near = Math.sin(a) > -0.2
    if (near) {
      fill(ctx, x - 2, y - 1, 5, 3, OUTLINE)
      fill(ctx, x - 1, y - 2, 3, 5, OUTLINE)
    }
    fill(ctx, x - 1, y, 3, 1, '#fde047')
    fill(ctx, x, y - 1, 1, 3, near ? '#fffbe0' : '#f59e0b')
  }
}

/** Aro de 2 px, a trazos. */
function ring(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color
  const n = Math.max(16, Math.round(r * 2.6))
  for (let i = 0; i < n; i++) {
    if (i % 6 === 5) continue
    const a = (i / n) * Math.PI * 2
    const y = Math.round(cy + Math.sin(a) * r)
    if (y >= 25) ctx.fillRect(Math.round(cx + Math.cos(a) * r), y, 2, 2)
  }
}
