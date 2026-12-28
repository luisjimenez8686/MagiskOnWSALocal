import { CREW_STAGE, GAME_HEIGHT, HOMECOMING, PETS } from '../../game/config'
import { PET_IDS, type PetId } from '../../game/crew/FieldCrew'
import { FreePets, type PetPath } from '../FreePets'
import type { GameWorld } from '../../game/GameWorld'
import { SPECIES } from '../../game/speciesCatalog'
import { SPECIALIST_COLOR, SPECIALIST_IDS, type SpecialistId } from '../../game/SpecialistSystem'
import { t } from '../../i18n'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { Fauna, herd } from '../backgrounds/Fauna'
import { FieldArt } from '../FieldArt'
import { DINO_STEPS } from '../sprites/dinoTurn'
import { dinoTurns, pastFront, Turns, turnSeconds, turnStep } from '../turning'
import type { FieldVehicles } from '../FieldVehicles'
import { drawMotions, drawSway, motionAlpha, wind } from '../Motion'
import { crestArt, crestRev, drawCrestFlag } from '../Crest'
import { AXIS, SOLE } from '../people/Figure'
import { moveFrame, type Move } from '../people/moves'
import { drawStrip } from '../people/sheets'
import type { SpecialistSheets } from '../people/SpecialistSheets'
import type { SceneLight } from '../SceneLight'
import { dinoSheets } from '../sprites/HdDinosaurs'
import { moodArt } from '../TrailArt'
import { bakeCamp, BASE, blanketArt, CANOE, FLAME, flameArt, HAMMOCK, hammockArt, SHORE, SPOT, type Camp } from './campArt'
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
/**
 * (L5·64) Por dónde andan las que no salen de expedición: el compsognatus corretea entre las sillas y el fuego, el
 * protocerátops pasea junto a la hamaca, el dimorfodonte vuela de la radio al toldo del catre y la tortuga toma el sol en la orilla.
 */
const FREE: Readonly<Record<PetId, PetPath>> = {
  compsognathus: { a: 636, b: 758, speed: 30, rest: 7, phase: 3, ya: BASE + 8, yb: BASE + 8, k: 1, back: false },
  protoceratops: { a: 214, b: 268, speed: 12, rest: 14, phase: 9, ya: BASE + 9, yb: BASE + 9, k: 1, back: false },
  dimorphodon: { a: SPOT.table + 15, b: SPOT.cot - 6, speed: 36, rest: 24, phase: 0, ya: BASE - 41, yb: BASE - 83, k: 0.8, back: true },
  archelon: { a: 566, b: 584, speed: 2.4, rest: 26, phase: 5, ya: 119, yb: 119, k: 0.62, back: true },
}
/** Dónde se planta quien deja la silla, y el primer paso de la despedida. */
const UP: Readonly<Record<SpecialistId, number>> = { tracker: SPOT.hammock + 8, paleontologist: SPOT.reader + 6, vet: SPOT.tea + 8, photographer: SPOT.photo - 8, ranger: SPOT.guitar - 8, engineer: SPOT.cot - 22 }
const WALK_OFF = 1.5
/** Con la vista estrecha, a cuánto del borde se para a hablar quien lidera y desde cuánto más allá viene andando (px). */
const ASIDE = { edge: 30, from: 44 } as const
/** Claves de lo que dice quien lidera (la última, tras una ausencia larga). */
const WORDS = Object.fromEntries(SPECIALIST_IDS.map((id) => [id, [`homecoming.${id}.1`, `homecoming.${id}.2`, `homecoming.${id}.3`] as const])) as Readonly<Record<SpecialistId, readonly [`homecoming.${SpecialistId}.1`, `homecoming.${SpecialistId}.2`, `homecoming.${SpecialistId}.3`]>>
const FAREWELL: readonly Move[] = ['wave', 'chat', 'thumbs', 'walk']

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
  private keep = -1
  private jobKeep = -1
  private mark: HTMLCanvasElement | null = null
  private markRev = -1
  private readonly pets: FreePets
  /** Cuántas personas tienen ya lista su lámina de descanso. */
  private dressed = 0

  constructor(private readonly light: SceneLight, private readonly dolls: SpecialistSheets) {
    this.pets = new FreePets(light)
  }

  /** Adelanta un paso el horneado si hace falta (el claro y luego una persona por fotograma); `true` cuando se puede dibujar. */
  prepare(w: GameWorld, width: number, phase: DayPhase): boolean {
    const keep = w.keepsakes
    const fresh = this.camp !== null && this.width === width && this.phase === phase && this.keep === keep
    if (fresh) {
      this.job = null
      const id = w.formation()[this.dressed]
      // Con todos en su sitio se prepara, a ratos, su ropa de calle: es la que se ve al despedirse.
      if (id === undefined) {
        if (this.dolls.dress(w, null)) this.warmUp(w)
        return true
      }
      this.dressed++
      this.sheets.sheetFor(id, w.team.member(id), w.wardrobe[id])
      return false
    }
    if (!this.job || this.jobWidth !== width || this.jobPhase !== phase || this.jobKeep !== keep) {
      this.job = bakeCamp(width, phase, keep)
      this.jobKeep = keep
      this.jobWidth = width
      this.jobPhase = phase
    }
    const step = this.job.next()
    if (step.done) {
      this.camp = step.value
      this.width = width
      this.phase = phase
      this.keep = keep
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
      if (this.keep & 4) this.drawCanoeMark(ctx, c, time)
      if (wash) drawSway(ctx, wash, 0, time)
      ctx.globalAlpha = 1
      drawMotions(ctx, c.life, 0, 0, time)
    }
    ctx.drawImage(c.props, 0, 0)
    motionAlpha(1)
    vehicles.drawParked(ctx, c.x + SPOT.jeep, BASE + 1, w.crew.vehicle)
    drawMotions(ctx, c.life, 1, 0, time)
    const fire = w.firePet
    for (const id of PET_IDS) if (id !== fire && FREE[id].back && w.petAvailable(id)) this.pets.draw(ctx, id, FREE[id], c.x, time)
    if (w.homecoming.left > 0) this.drawFarewell(ctx, w, c, time)
    else this.drawTeam(ctx, w, c, time)
    if (fire !== null) this.drawPet(ctx, fire, c.x + SPOT.pet, time)
    for (const id of PET_IDS) if (id !== fire && !FREE[id].back && w.petAvailable(id)) this.pets.draw(ctx, id, FREE[id], c.x, time)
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
    this.drawWords(ctx, w, c, vehicles)
  }

  /** (L5·62) Las animaciones de la despedida, una por frame, mientras el equipo descansa. */
  private warmUp(w: GameWorld): void {
    for (const id of w.formation()) for (const m of FAREWELL) if (this.dolls.strip(id, w.team.member(id), w.wardrobe[id], null, m).move !== m) return
  }

  /** (L5·63) El emblema de la Reserva en el casco de la canoa y en el banderín de popa. */
  private drawCanoeMark(ctx: CanvasRenderingContext2D, c: Camp, time: number): void {
    if (this.markRev !== crestRev) {
      this.mark = crestArt(4)
      this.markRev = crestRev
    }
    const x = c.x + CANOE.x
    if (this.mark) ctx.drawImage(this.light.of(this.mark), x + CANOE.mark - (this.mark.width >> 1), CANOE.y - 4 - (this.mark.height >> 1))
    ctx.fillStyle = '#5a4634'
    ctx.fillRect(x + CANOE.pole, CANOE.y - 44, 1, 36)
    drawCrestFlag(ctx, x + CANOE.pole + 1, CANOE.y - 43, 11, 1, time, 2)
  }

  /**
   * (L5·62) Al volver, se levantan uno tras otro, quien lidera saluda y dice unas palabras, el resto contesta y, al
   * final, echan a andar hacia el vehículo.
   */
  private drawFarewell(ctx: CanvasRenderingContext2D, w: GameWorld, c: Camp, time: number): void {
    const h = w.homecoming
    const t0 = HOMECOMING.seconds - h.left
    const team = w.formation()
    const cloth = (this.cloth[SWING] ??= { back: hammockArt(false, 0).canvas(), front: hammockArt(true, 0).canvas() })
    ctx.drawImage(this.light.of(cloth.back), c.x + SPOT.hammock - HAMMOCK.w / 2, BASE + 4 - HAMMOCK.h)
    ctx.drawImage(this.light.of(cloth.front), c.x + SPOT.hammock - HAMMOCK.w / 2, BASE + 4 - HAMMOCK.h)
    ctx.drawImage(this.light.of(this.blankets[0] ??= blanketArt(0).canvas()), c.x + SPOT.cot - 13, COT_AXIS - 13)
    const lead = team.indexOf(h.who)
    const boss = this.podium(c, h.who)
    const seat = c.x + UP[h.who]
    // El rincón de quien lidera no se ve: en vez de levantarse, llega andando desde fuera, por delante de los demás.
    const coming = boss === seat ? 0 : boss > seat ? 1 : -1
    for (let n = 0; n < team.length; n++) {
      const k = coming === 0 ? n : n === team.length - 1 ? lead : n < lead ? n : n + 1
      const id = team[k]
      if (id === undefined) continue
      const comes = k === lead && coming !== 0
      // Quien lidera se levanta primero; los demás, por turno.
      const order = k === lead ? 0 : k < lead ? k + 1 : k
      const u = comes ? 1 : (t0 - order * HOMECOMING.step) / HOMECOMING.rise
      if (u < 1) {
        ctx.globalAlpha = u <= 0 ? 1 : 1 - u
        this.drawOne(ctx, w, c, id, time, 0)
        ctx.globalAlpha = 1
      }
      if (u <= 0) continue
      const off = t0 - (HOMECOMING.seconds - WALK_OFF) - order * 0.1
      const walked = Math.max(0, off) * CREW_STAGE.gait.walk
      const left = comes ? Math.max(0, ASIDE.edge + ASIDE.from - t0 * CREW_STAGE.gait.walk) : 0
      const me = (comes ? boss : c.x + UP[id]) - left * coming
      const want: Move = off > 0 || left > 0 ? 'walk' : k === lead ? (t0 < HOMECOMING.talk + 1.5 ? 'wave' : 'chat') : t0 > HOMECOMING.talk + 1.2 + order * 0.25 ? (order % 2 ? 'thumbs' : 'wave') : 'idle'
      const s = this.dolls.strip(id, w.team.member(id), w.wardrobe[id], null, want)
      const f = s.move === 'walk' ? moveFrame('walk', 0, 1, walked - left) : moveFrame(s.move, t0 + k * 0.37, 1, 0)
      // Al incorporarse crece desde el asiento hasta quedar de pie.
      const lift = u < 1 ? Math.round((1 - u) * (1 - u) * 12) : 0
      const flip = off > 0 || (left > 0 ? coming < 0 : (k !== lead && boss < me) || (k === lead && me > c.x + SPOT.fire))
      ctx.globalAlpha = Math.min(1, u)
      drawStrip(ctx, this.light.of(s.canvas), f, Math.round(me - walked), BASE - SOLE + lift, flip)
      ctx.globalAlpha = 1
    }
  }

  /** (L5·62) Dónde habla quien lidera: donde descansaba o, si ese rincón no cabe en la vista, en el borde del claro. */
  private podium(c: Camp, id: SpecialistId): number {
    const x = c.x + UP[id]
    return Math.max(ASIDE.edge, Math.min(this.width - ASIDE.edge, x))
  }

  /** (L5·62) Lo que dice quien lidera, por delante de todo. */
  private drawWords(ctx: CanvasRenderingContext2D, w: GameWorld, c: Camp, vehicles: FieldVehicles): void {
    const h = w.homecoming
    const t0 = HOMECOMING.seconds - h.left
    if (h.left <= 0 || t0 < HOMECOMING.talk) return
    ctx.globalAlpha = Math.min(1, (t0 - HOMECOMING.talk) * 5, h.left * 3)
    const walked = Math.max(0, t0 - (HOMECOMING.seconds - WALK_OFF)) * CREW_STAGE.gait.walk
    vehicles.drawBubble(ctx, t(WORDS[h.who][h.line - 1] ?? WORDS[h.who][0]), Math.round(this.podium(c, h.who) - walked), BASE - 72, SPECIALIST_COLOR[h.who], w.squad.names[h.who])
    ctx.globalAlpha = 1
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
    else if (still && v.act === 'pet' && w.firePet !== null) {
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
  private drawPet(ctx: CanvasRenderingContext2D, id: PetId, x: number, time: number): void {
    const sheet = dinoSheets(id).normal
    const row = sheet.rows['idle'] ?? 0
    const f = Math.floor(time * 2) % (sheet.frames['idle'] ?? 1)
    const bottom = SPECIES[id].diet === 'flyer' ? BASE + 3 : BASE + 7
    FieldArt.drawScaled(ctx, this.light.of(sheet.canvas), f * sheet.frameWidth, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, x, Math.min(GAME_HEIGHT - 2, bottom), PETS[id].scale, false)
  }
}
