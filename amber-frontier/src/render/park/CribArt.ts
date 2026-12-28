import { DISTRICTS, GROUND_Y, NURSERY } from '../../game/config'
import type { GameWorld } from '../../game/GameWorld'
import type { ParkSystem } from '../../game/ParkSystem'
import { AMBER, ball, bar, OAK, PINE, post, STEEL } from '../art/build'
import { Painter, ramp, tone, type Ramp } from '../art/Painter'
import { shadeArt } from '../CrewRenderer'
import { moveFrame, type Move } from '../people/moves'
import type { SpecialistSheets } from '../people/SpecialistSheets'
import { CELL_H, CELL_W, SOLE, AXIS } from '../people/Figure'
import { turnFlip, turnFrame } from '../people/sheets'
import type { SceneLight } from '../SceneLight'
import { hash } from '../sprites/dino/Raster'
import { BARK, CORAL, LEAF, LEAF_D, LIME, PURPLE, RED, TEAL, YEL } from './parkKit'
import { puddle } from './NurseryArt'

/** Todo se apoya donde pisan las crías. */
const FLOOR = GROUND_Y + 4
const S = DISTRICTS.scale
const W = NURSERY.seesaw
/** Largo del tronco (px): 2,5 m. */
const LOG = W.seat * 2 + 22
/** Móvil: alto del poste, radio del aro, piezas que cuelgan y su celda. */
const POLE = 74
const RING = 19
const HANG = 5
const TOY_W = 15
const TOY_H = 24
const SHADE_W = 30

/** Tronco del balancín, descortezado por arriba, con asideros de cuerda y los cantos pintados. */
function logArt(): HTMLCanvasElement {
  const h = W.r * 2 + 9
  const p = new Painter(LOG + 4, h)
  const cy = h - W.r - 2
  p.begin()
  p.area(2, cy - W.r, LOG + 2, cy + W.r + 1, (x, y) => {
    const v = (y - cy) / (W.r + 0.5)
    if (Math.abs(v) > 1) return null
    const end = Math.min(x - 2, LOG + 1 - x)
    if (end < 2) return tone(PINE, 0.7 - v * 0.4)
    if (end < 8) return tone(end < 5 ? CORAL : YEL, 0.55 - v * 0.6)
    const grain = (p.noise(x * 0.25, y * 1.6, 4, 21) - 0.5) * 0.9
    return tone(v < -0.35 ? PINE : BARK, (v < -0.35 ? 0.6 : 0.45) - v * 0.55 + grain)
  })
  p.end({ ink: 0.62, shadow: 0.3 })
  // Asideros: un aro de cuerda delante de cada sitio.
  for (const d of [-1, 1] as const) {
    const x = 2 + LOG / 2 + d * (W.seat - 19)
    p.begin()
    p.area(x - 4, cy - W.r - 7, x + 5, cy - W.r + 1, (i, j) => {
      const r = Math.hypot((i - x) / 4, (j - cy + W.r) / 6.4)
      return r > 1 || r < 0.55 ? null : tone(ramp('#d8bd84'), 0.5 - (i - x) * 0.1)
    })
    p.end({ ink: 0.5, shadow: 0 })
  }
  return p.canvas()
}

/** Tocón con horquilla en el que se apoya el tronco. */
function forkArt(): HTMLCanvasElement {
  const H = W.up + W.r + 3
  const p = new Painter(34, H + 2)
  p.begin()
  p.area(3, 1, 31, H, (x, y) => {
    const u = (x - 16.5) / (9 + (y / H) * 4.4)
    if (Math.abs(u) > 1) return null
    // La muesca donde descansa el tronco.
    if (y < W.r * 1.5 && Math.abs(x - 16.5) < W.r + 0.6 - y * 0.2) return null
    return tone(BARK, 0.4 - u * 0.5 + (p.noise(x * 1.8, y * 0.3, 4, 5) - 0.5) * 0.9)
  })
  p.end({ ink: 0.62, shadow: 0.3 })
  for (const [x, y] of [[4, H - 2], [28, H - 1], [23, H]] as const) ball(p, x, y - 2, 4, 3, x === 23 ? LEAF : LEAF_D, { end: { ink: 0.4, shadow: 0.2 } })
  return p.canvas()
}

/** Poste curvo del móvil (2 m), con maceta de flores al pie y tejadillo. */
function poleArt(): HTMLCanvasElement {
  const p = new Painter(RING * 2 + 24, POLE + 6)
  const x = RING * 2 + 14
  const cx = RING + 4
  post(p, x, 14, POLE + 2, 4, PINE, { kind: 'wood' })
  // El brazo sale en arco y termina sobre el centro del aro.
  let px = x
  let py = 16
  for (let k = 1; k <= 12; k++) {
    const a = (k / 12) * Math.PI * 0.5
    const nx = x - (x - cx) * Math.sin(a)
    const ny = 4 + 12 * Math.cos(a)
    bar(p, px, py, nx, ny, 3, PINE)
    px = nx
    py = ny
  }
  bar(p, x, 32, x - 14, 9, 2, OAK)
  p.line(cx, 5, cx, 12, 1, tone(STEEL, 0.4))
  // Tejadillo de tela, a gajos.
  p.begin()
  p.area(cx - 13, 9, cx + 14, 17, (i, j) => {
    const half = 3 + (j - 9) * 1.5
    if (Math.abs(i - cx) > half || (j === 16 && (i + 60) % 5 === 0)) return null
    return tone(Math.floor((i - cx + half) / (half / 2.5)) % 2 ? YEL : TEAL, 0.6 - (i - cx) * 0.03 - (j - 9) * 0.03)
  })
  p.end({ ink: 0.55, shadow: 0.2 })
  p.begin()
  p.rect(x - 6, POLE - 4, 13, 7, tone(CORAL, 0.4))
  p.rect(x - 7, POLE - 5, 15, 2, tone(CORAL, 0.8))
  p.end({ ink: 0.6, shadow: 0.3 })
  for (const [d, r] of [[-5, LEAF], [0, LIME], [5, LEAF_D]] as const) ball(p, x + d, POLE - 7, 4, 3.4, r, { end: { ink: 0.4, shadow: 0.2 } })
  for (const [d, c] of [[-5, YEL], [1, PURPLE], [6, RED]] as const) p.rect(x + d, POLE - 9 + (d & 1), 2, 2, tone(c, 0.6))
  return p.canvas()
}

/** Lo que cuelga del aro, con su hilo: estrella, huevo, hoja, volador y pez. */
function toysArt(): HTMLCanvasElement {
  const p = new Painter(TOY_W * HANG, TOY_H)
  const shape = (i: number, r: Ramp, f: (a: number, b: number) => number | null): void => {
    const cx = TOY_W * i + 7
    p.line(cx, 0, cx, 11, 1, tone(ramp('#d8bd84'), 0.3))
    p.begin()
    p.area(TOY_W * i, 10, TOY_W * (i + 1), TOY_H, (x, y) => {
      const l = f(x - cx, y - 16)
      return l === null ? null : tone(r, l)
    })
    p.end({ ink: 0.6, shadow: 0 })
  }
  shape(0, YEL, (a, b) => {
    const t = Math.atan2(b, a) + Math.PI / 2
    const r = Math.hypot(a, b)
    return r > 3.4 + 2.6 * Math.pow(Math.abs(Math.cos(t * 2.5)), 1.4) ? null : 0.7 - (a + b) * 0.09
  })
  shape(1, ramp('#f4e6c4'), (a, b) => (Math.hypot(a / 4.4, b / (b < 0 ? 6 : 5)) > 1 ? null : (hash(a >> 1, b >> 1, 3) > 0.74 ? -0.5 : 0.6 - a * 0.1)))
  shape(2, LIME, (a, b) => (Math.abs(a) > 4.6 * Math.sqrt(Math.max(0, 1 - (b / 6) ** 2)) ? null : a === 0 ? -0.4 : 0.5 - a * 0.1))
  shape(3, CORAL, (a, b) => {
    // Volador de alas abiertas.
    const wing = -2 + Math.abs(a) * 0.36
    return Math.abs(a) > 7 || b < wing - 1.4 || b > wing + 2.6 - Math.abs(a) * 0.3 ? (Math.abs(a) < 1.6 && b > -4 && b < 4 ? 0.3 : null) : 0.5 - b * 0.1
  })
  shape(4, TEAL, (a, b) => {
    if (a > 3) return a < 7 && Math.abs(b) < (a - 2) * 0.9 ? 0.2 : null
    return Math.hypot((a + 1) / 5, b / 3.6) > 1 ? null : a === -4 && b === -1 ? -1 : 0.6 - b * 0.16
  })
  return p.canvas()
}

/** Media vuelta del aro (la de atrás o la de delante), con cuentas de madera. */
function ringArt(front: boolean): HTMLCanvasElement {
  const p = new Painter(RING * 2 + 8, 16)
  const cx = RING + 4
  for (let k = 0; k <= 40; k++) {
    const a = (k / 40) * Math.PI
    const x = cx + Math.cos(a) * RING
    const y = 8 + Math.sin(a) * 4 * (front ? 1 : -1)
    p.rect(Math.round(x), Math.round(y), 2, 2, tone(k % 5 === 0 ? AMBER : PINE, front ? 0.5 : -0.1))
  }
  // Tirantes hasta el tejadillo.
  if (front) for (const d of [-1, 1]) p.line(cx + d * RING, 8, cx + d * 5, 0, 1, tone(ramp('#d8bd84'), 0.2))
  return p.canvas()
}

/** Botiquín abierto junto a quien pasa consulta. */
function bagArt(): HTMLCanvasElement {
  const p = new Painter(26, 22)
  p.begin()
  p.rect(3, 9, 20, 11, tone(RED, 0.35))
  p.rect(3, 9, 20, 2, tone(RED, 0.8))
  p.rect(3, 18, 20, 2, tone(RED, -0.2))
  p.end({ ink: 0.62, shadow: 0.3 })
  p.rect(12, 11, 2, 7, [255, 255, 255])
  p.rect(9, 13, 8, 3, [255, 255, 255])
  // Vendas, frasco y termómetro que asoman.
  p.begin()
  p.rect(6, 5, 4, 5, [250, 246, 238])
  p.rect(12, 3, 4, 7, tone(TEAL, 0.6))
  p.rect(13, 1, 2, 2, tone(AMBER, 0.4))
  p.rect(19, 4, 1, 6, tone(STEEL, 0.8))
  p.end({ ink: 0.5, shadow: 0 })
  return p.canvas()
}

function poolArt(): HTMLCanvasElement {
  const p = new Painter(72, 22)
  puddle(p, 36, 11, 27, 6, 37)
  return p.canvas()
}

/**
 * (L5·36) Guardería viva: con tres crías o más aparecen un tercer charco, un balancín hecho con un tronco y un móvil que
 * gira, y el Veterinario del equipo pasa consulta. Todo se hornea una vez; por frame solo hay drawImage.
 */
export class CribArt {
  private log: HTMLCanvasElement | null = null
  private fork: HTMLCanvasElement | null = null
  private pole: HTMLCanvasElement | null = null
  private toys: HTMLCanvasElement | null = null
  private ringB: HTMLCanvasElement | null = null
  private ringF: HTMLCanvasElement | null = null
  private pool: HTMLCanvasElement | null = null
  private bag: HTMLCanvasElement | null = null
  private shade: HTMLCanvasElement | null = null

  constructor(private readonly light: SceneLight, private readonly dolls: SpecialistSheets) {}

  /** Bajo las crías: lo que solo está cuando son varias. */
  back(ctx: CanvasRenderingContext2D, park: ParkSystem): void {
    const n = park.nursery
    if (n.show <= 0 || !this.near(park, n.extraX, n.mobileX)) return
    ctx.globalAlpha = n.show
    const pool = this.light.of((this.pool ??= poolArt()))
    ctx.drawImage(pool, Math.round(n.extraX) - 36, GROUND_Y - 4)
    // Móvil: detrás, las piezas del fondo; luego el aro y las de delante.
    const pole = this.light.of((this.pole ??= poleArt()))
    const mx = Math.round(n.mobileX)
    const top = FLOOR - POLE - 4
    ctx.drawImage(pole, mx - RING - 4, top)
    const ry = top + 17
    ctx.drawImage(this.light.of((this.ringB ??= ringArt(false))), mx - RING - 4, ry)
    this.hang(ctx, mx, ry + 8, n.spin, false)
    ctx.drawImage(this.light.of((this.ringF ??= ringArt(true))), mx - RING - 4, ry)
    this.hang(ctx, mx, ry + 8, n.spin, true)
    // Balancín.
    const sx = Math.round(n.seesawX)
    const fork = this.light.of((this.fork ??= forkArt()))
    ctx.save()
    ctx.translate(sx, FLOOR - W.up)
    ctx.rotate(n.tilt)
    const log = this.light.of((this.log ??= logArt()))
    ctx.drawImage(log, -Math.round(log.width / 2), -log.height + W.r + 2)
    ctx.restore()
    ctx.drawImage(fork, sx - 17, FLOOR - fork.height + 2)
    ctx.globalAlpha = 1
  }

  private near(park: ParkSystem, a: number, b: number): boolean {
    const cam = park.camera.px
    return Math.max(a, b) > cam - 80 && Math.min(a, b) < cam + park.width + 80
  }

  /** Piezas del móvil del fondo (`front` = false) o de delante, que giran con el aro y se ven de canto al pasar. */
  private hang(ctx: CanvasRenderingContext2D, x: number, y: number, spin: number, front: boolean): void {
    const img = this.light.of((this.toys ??= toysArt()))
    for (let i = 0; i < HANG; i++) {
      const a = spin + (i * Math.PI * 2) / HANG
      const s = Math.sin(a)
      if (s >= 0 !== front) continue
      const w = Math.max(3, Math.round(TOY_W * (0.3 + 0.7 * Math.abs(Math.cos(a * 1.5 + i)))))
      ctx.drawImage(img, i * TOY_W, 0, TOY_W, TOY_H, Math.round(x + Math.cos(a) * RING - w / 2), Math.round(y + s * 4), w, TOY_H)
    }
  }

  /** Delante: quien pasa consulta, con su botiquín en el suelo. Es la misma persona del equipo, vestida igual. */
  front(ctx: CanvasRenderingContext2D, w: GameWorld): void {
    const v = w.park.nursery.vet
    if (!v.on || v.alpha <= 0 || !this.near(w.park, v.x, v.x)) return
    const turning = v.turn > 0
    const want: Move = turning ? 'turn' : v.phase === 'check' ? 'exam' : v.phase === 'note' ? 'note' : 'walk'
    const s = this.dolls.strip('vet', w.team.member('vet'), w.wardrobe.vet, null, want)
    const spun = 1 - v.turn / NURSERY.vet.spin
    const turned = turning && s.move === 'turn'
    const i = turned ? turnFrame(spun) : moveFrame(s.move, v.t, 1, v.walked / S)
    const flip = turned ? turnFlip(spun, v.dir) : v.dir < 0
    const x = Math.round(v.x)
    const cw = Math.round(CELL_W * S)
    const ch = Math.round(CELL_H * S)
    const top = Math.round(FLOOR + 1 - SOLE * S)
    ctx.globalAlpha = v.alpha
    const shade = (this.shade ??= shadeArt())
    ctx.drawImage(shade, Math.round(x - (SHADE_W * S) / 2), FLOOR - 2, Math.round(SHADE_W * S), 6)
    if (!turning && v.phase === 'check') {
      const bag = this.light.of((this.bag ??= bagArt()))
      // Lo posa al agacharse y lo recoge al levantarse.
      ctx.globalAlpha = v.alpha * Math.max(0, Math.min(1, v.t * 4, (NURSERY.vet.check - v.t) * 4))
      ctx.drawImage(bag, Math.round(x - v.dir * 22 - 10), FLOOR - 16, 21, 18)
      ctx.globalAlpha = v.alpha
    }
    const img = this.light.of(s.canvas)
    if (!flip) ctx.drawImage(img, i * CELL_W, 0, CELL_W, CELL_H, Math.round(x - AXIS * S), top, cw, ch)
    else {
      ctx.save()
      ctx.translate(Math.round(x + AXIS * S), top)
      ctx.scale(-1, 1)
      ctx.drawImage(img, i * CELL_W, 0, CELL_W, CELL_H, 0, 0, cw, ch)
      ctx.restore()
    }
    ctx.globalAlpha = 1
  }
}
