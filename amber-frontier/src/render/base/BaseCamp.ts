import { GAME_HEIGHT, PETS } from '../../game/config'
import type { GameWorld } from '../../game/GameWorld'
import { SPECIES } from '../../game/speciesCatalog'
import type { SpecialistId } from '../../game/SpecialistSystem'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { Fauna, herd } from '../backgrounds/Fauna'
import { FieldArt } from '../FieldArt'
import { DINO_STEPS } from '../sprites/dinoTurn'
import { dinoTurns, pastFront, Turns, turnSeconds, turnStep } from '../turning'
import type { FieldVehicles } from '../FieldVehicles'
import { drawMotions, drawSway, motionAlpha, wind } from '../Motion'
import { AXIS, SOLE } from '../people/Figure'
import type { SceneLight } from '../SceneLight'
import { dinoSheets } from '../sprites/HdDinosaurs'
import { moodArt } from '../TrailArt'
import { bakeCamp, BASE, blanketArt, FLAME, flameArt, HAMMOCK, hammockArt, SHORE, SPOT, type Camp } from './campArt'
import { cellH, cellW, LYING, REST_FRAMES, RestSheets } from './restFigures'

/** Balanceo máximo de la hamaca (px a cada lado). */
const SWING = 2
/** Sitio de cada especialista dentro del claro y altura del eje del cuerpo de quien está tumbado. */
const PLACE: Readonly<Record<SpecialistId, number>> = { tracker: SPOT.hammock, paleontologist: SPOT.reader, vet: SPOT.tea, photographer: SPOT.photo, ranger: SPOT.guitar, engineer: SPOT.cot + 2 }
const HAMMOCK_AXIS = BASE - 33
const COT_AXIS = BASE - 23
/** Quién baja a beber a la otra orilla, a 9 px por metro. */
const HERDS = {
  park: [
    herd('brachiosaurus', 'walk', 2, 0.26, SHORE + 2, 1.6, 0.14, 0.14, 30),
    herd('brachiosaurus', 'walk', 2, 0.3, SHORE + 2, -1.6, 0.12, 0.62, 34),
    herd('triceratops', 'walk', 3, 0.28, SHORE + 3, 2, 0.1, 0.4, 12),
    herd('parasaurolophus', 'walk', 4, 0.28, SHORE + 3, -2.6, 0.1, 0.86, 9),
    herd('pteranodon', 'fly', 3, 0.26, 34, 8, 0.3, 0.3, 10),
  ],
}
/** Fotogramas por segundo de cada cual: dormir es lento; rasguear, no tanto. */
const PACE: Readonly<Record<SpecialistId, number>> = { tracker: 1.7, engineer: 1.9, vet: 1.5, photographer: 1.3, paleontologist: 1.1, ranger: 3.2 }

/**
 * El campamento mientras nadie usa la computadora: el equipo descansa junto a la fogata, el todoterreno está bajo su
 * toldo y la historia no avanza. Solo dibuja. El claro se hornea por pasos; hasta que está listo se queda la escena anterior.
 */
export class BaseCamp {
  private camp: Camp | null = null
  private width = 0
  private phase: DayPhase = 'day'
  private job: Generator<void, Camp> | null = null
  private jobWidth = 0
  private jobPhase: DayPhase = 'day'
  private readonly sheets = new RestSheets()
  private readonly fauna = new Fauna(HERDS)
  private readonly flames: HTMLCanvasElement[] = []
  private readonly blankets: HTMLCanvasElement[] = []
  private readonly cloth: { back: HTMLCanvasElement; front: HTMLCanvasElement }[] = []
  private zzz: HTMLCanvasElement | null = null
  private heart: HTMLCanvasElement | null = null
  private readonly turns = new Turns()
  /** Cuántas personas tienen ya lista su lámina de descanso. */
  private dressed = 0

  constructor(private readonly light: SceneLight) {}

  /** Adelanta un paso el horneado si hace falta (el claro y luego una persona por fotograma); `true` cuando se puede dibujar. */
  prepare(w: GameWorld, width: number, phase: DayPhase): boolean {
    const fresh = this.camp !== null && this.width === width && this.phase === phase
    if (fresh) {
      this.job = null
      const id = w.formation()[this.dressed]
      if (id === undefined) return true
      this.dressed++
      this.sheets.sheetFor(id, w.team.member(id), w.wardrobe[id])
      return false
    }
    if (!this.job || this.jobWidth !== width || this.jobPhase !== phase) {
      this.job = bakeCamp(width, phase)
      this.jobWidth = width
      this.jobPhase = phase
    }
    const step = this.job.next()
    if (step.done) {
      this.camp = step.value
      this.width = width
      this.phase = phase
      this.job = null
    }
    // Al cambiar la hora se sigue viendo la base de antes; con otro ancho de pantalla, no serviría.
    return this.camp !== null && this.width === width && this.dressed >= w.formation().length
  }

  draw(ctx: CanvasRenderingContext2D, w: GameWorld, vehicles: FieldVehicles, scenery: number, ground: boolean): void {
    const c = this.camp
    if (!c) return
    const time = w.lowPower ? 0 : w.time
    motionAlpha(scenery)
    if (!ground) {
      ctx.globalAlpha = scenery
      const trees = c.sway[0]
      const wash = c.sway[1]
      ctx.drawImage(c.far, 0, 0)
      this.fauna.draw(ctx, 'park', this.phase, 0, 0, this.width, time, scenery)
      ctx.globalAlpha = scenery
      if (trees) drawSway(ctx, trees, 0, time)
      ctx.drawImage(c.back, 0, 0)
      if (wash) drawSway(ctx, wash, 0, time)
      ctx.globalAlpha = 1
      drawMotions(ctx, c.life, 0, 0, time)
    }
    ctx.drawImage(c.props, 0, 0)
    motionAlpha(1)
    vehicles.drawParked(ctx, c.x + SPOT.jeep, BASE + 1, w.crew.vehicle)
    drawMotions(ctx, c.life, 1, 0, time)
    this.drawTeam(ctx, w, c, time)
    if (w.crew.pet !== null) this.drawPet(ctx, w, c.x + SPOT.pet, time)
    if (w.camp.here) this.drawVisitor(ctx, w, time)
    const flame = (this.flames[Math.floor(time * 11) % FLAME.frames] ??= flameArt(Math.floor(time * 11) % FLAME.frames))
    ctx.drawImage(flame, c.x + SPOT.fire - FLAME.w / 2, BASE - 4 - FLAME.h)
    drawMotions(ctx, c.glow, 2, 0, time)
    drawMotions(ctx, c.life, 2, 0, time)
    if (!ground) {
      ctx.globalAlpha = scenery
      ctx.drawImage(c.near, 0, 0)
      ctx.globalAlpha = 1
    }
  }

  private drawTeam(ctx: CanvasRenderingContext2D, w: GameWorld, c: Camp, time: number): void {
    const team = w.formation()
    const swing = Math.round(wind(time * 1.4, 1) * SWING)
    const cloth = (this.cloth[swing + SWING] ??= { back: hammockArt(false, swing).canvas(), front: hammockArt(true, swing).canvas() })
    const hx = c.x + SPOT.hammock - HAMMOCK.w / 2
    const hy = BASE + 4 - HAMMOCK.h
    ctx.drawImage(this.light.of(cloth.back), hx, hy)
    for (const id of team) if (LYING[id]) this.drawOne(ctx, w, c, id, time, id === 'tracker' ? swing : 0)
    ctx.drawImage(this.light.of(cloth.front), hx, hy)
    // La manta del catre: puesta si alguien duerme debajo, sube y baja con la respiración.
    if (team.includes('engineer')) {
      const b = Math.sin(time * 1.5) > 0.2 ? 1 : 0
      ctx.drawImage(this.light.of(this.blankets[b] ??= blanketArt(b).canvas()), c.x + SPOT.cot - 13, COT_AXIS - 13)
    }
    for (const id of team) if (!LYING[id]) this.drawOne(ctx, w, c, id, time, 0)
    for (const id of team) if (LYING[id]) this.drawSleep(ctx, c.x + PLACE[id] - 30, (id === 'tracker' ? HAMMOCK_AXIS : COT_AXIS) - 14, time + (id === 'tracker' ? 0 : 1.7))
  }

  private drawOne(ctx: CanvasRenderingContext2D, w: GameWorld, c: Camp, id: SpecialistId, time: number, dx: number): void {
    const sheet = this.light.of(this.sheets.sheetFor(id, w.team.member(id), w.wardrobe[id]))
    const fw = cellW(id)
    const fh = cellH(id)
    const f = Math.floor(time * PACE[id] + PLACE[id]) % REST_FRAMES
    const x = c.x + PLACE[id] + dx
    if (LYING[id]) ctx.drawImage(sheet, f * fw, 0, fw, fh, x - 55, (id === 'tracker' ? HAMMOCK_AXIS : COT_AXIS) - (fh - AXIS), fw, fh)
    else ctx.drawImage(sheet, f * fw, 0, fw, fh, x - AXIS, BASE - SOLE, fw, fh)
  }

  /** Bocadillo de sueño que sube y se apaga. */
  private drawSleep(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    const p = (time * 0.28) % 1
    if (p > 0.72) return
    const img = (this.zzz ??= moodArt('zzz'))
    ctx.globalAlpha = Math.min(1, p * 6, (0.72 - p) * 5)
    ctx.drawImage(img, Math.round(x - img.width / 2 + Math.sin(p * 7) * 2), Math.round(y - img.height - p * 9))
    ctx.globalAlpha = 1
  }

  /** (L5·6) Quien se asoma al claro: anda, husmea, mira a la mascota o duerme hecho un ovillo. */
  private drawVisitor(ctx: CanvasRenderingContext2D, w: GameWorld, time: number): void {
    const v = w.camp
    if (!v.guest) return
    const id = v.guest.species
    const sheet = dinoSheets(id).normal
    const flyer = SPECIES[id].diet === 'flyer'
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const still = !v.moving
    const curled = still && v.act === 'curl'
    const anim = !still ? 'walk' : flyer ? 'perch' : v.act === 'sniff' ? 'eat' : 'idle'
    const rate = !still ? (flyer ? 7 : 6) : anim === 'eat' ? 2.6 : 2
    const f = curled ? 0 : Math.floor(time * rate) % (sheet.frames[anim] ?? 1)
    const row = sheet.rows[anim] ?? 0
    const bottom = BASE + (v.act === 'curl' ? 6 : 9) - (flyer && !still ? 26 : 0)
    const img = this.light.of(sheet.canvas)
    const x = Math.round(v.x)
    dinoTurns.warm(sheet, w.time)
    const spun = this.turns.progress(v, v.dir, w.time, turnSeconds(fw))
    const step = turnStep(spun)
    if (spun < 1 && step > 0 && step < DINO_STEPS) {
      const face = dinoTurns.frame(sheet, step)
      FieldArt.drawScaledXY(ctx, this.light.of(face), 0, 0, face.width, face.height, x, bottom - (step & 1), 1, 1, pastFront(step) === (v.dir === 1))
      return
    }
    const low = curled ? 0.8 + Math.sin(time * 1.7) * 0.02 : 1
    FieldArt.drawScaledXY(ctx, img, f * fw, row * fh, fw, fh, x, bottom, 1, low, v.dir === 1)
    if (curled && v.t > 3) this.drawSleep(ctx, x - fw * 0.3, bottom - fh * 0.7, time + 0.9)
    else if (still && v.act === 'pet' && w.crew.pet !== null) {
      // Se cae bien con la mascota: un corazón de vez en cuando.
      const p = (time * 0.16) % 1
      if (p > 0.4) return
      const h = (this.heart ??= moodArt('heart'))
      ctx.globalAlpha = Math.min(1, p * 12, (0.4 - p) * 10)
      ctx.drawImage(h, Math.round(x - fw * 0.3 - h.width / 2), Math.round(bottom - fh - h.height - 2 - p * 8))
      ctx.globalAlpha = 1
    }
  }

  /** La cría acompañante, tranquila junto al fuego; los voladores se posan y la tortuga se tumba. */
  private drawPet(ctx: CanvasRenderingContext2D, w: GameWorld, x: number, time: number): void {
    const id = w.crew.pet
    if (id === null) return
    const sheet = dinoSheets(id).normal
    const row = sheet.rows['idle'] ?? 0
    const f = Math.floor(time * 2) % (sheet.frames['idle'] ?? 1)
    const bottom = SPECIES[id].diet === 'flyer' ? BASE + 3 : BASE + 7
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), f * sheet.frameWidth, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, x, Math.min(GAME_HEIGHT - 2, bottom), PETS[id].scale, false)
  }
}
