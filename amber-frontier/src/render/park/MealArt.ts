import { DISTRICTS, GROUND_Y, MEAL } from '../../game/config'
import type { ParkSystem } from '../../game/ParkSystem'
import { SPECIES } from '../../game/speciesCatalog'
import { AMBER, ball, bar, DARK_STEEL, OAK, PINE, STEEL, WHITE } from '../art/build'
import { Painter, ramp, rgb, tone } from '../art/Painter'
import type { SceneLight } from '../SceneLight'
import { fill } from '../sprites/hdDraw'
import { px } from '../sprites/pixelArt'
import { FERN, TEAL, YEL } from './parkKit'
import { LURE_H, LURE_W, lureArt } from './RigArt'

/**
 * (L5·41) La Hora de Comida, a la escala de los animales del Parque (28 px/m): la grúa del pescado de cada laguna, que
 * descansa plegada en su orilla; el dron de carga que baja la entrega especial en tierra, y la bandeja que se iza en el
 * Aviario. Todo llega y se va poco a poco. Se hornea la primera vez que asoma; por fotograma solo hay copias de imagen.
 */
const FISH = ramp('#86b4cf', 1, '#2b4664', '#f6fdff')
const ROPE = ramp('#d9c08c', 0.9, '#5f4a3a', '#fff6da')
const SALMON = ramp('#f0906a', 1, '#7a2f3a', '#fff0d8')
const ORANGE = ramp('#f0803a')
const CABLE = '#4b5568'
const RATIONS = 3

// ---------------------------------------------------------------- grúa del pescado

/** Giro de la pluma: de tendida (0) a izada. Cada paso va en su celda, con el eje en (`PIVOT_X`, `PIVOT_Y`). */
const LUFFS = 13
const BOOM = 58
const RISE = 0.62
const BOOM_W = 70
const BOOM_H = 48
const PIVOT_X = 62
const PIVOT_Y = 41
/** El eje, respecto al centro de la laguna y a la superficie. */
const CRANE = { dx: 47, dy: 11 } as const
const luff = (i: number): number => (RISE * i) / (LUFFS - 1)

function boomSheet(): HTMLCanvasElement {
  const strip = new Painter(BOOM_W * LUFFS, BOOM_H)
  for (let i = 0; i < LUFFS; i++) {
    const p = new Painter(BOOM_W, BOOM_H)
    const a = luff(i)
    const at = (d: number, up: number): readonly [number, number] => [PIVOT_X - Math.cos(a) * d + Math.sin(a) * up, PIVOT_Y - Math.sin(a) * d - Math.cos(a) * up]
    // Celosía: cordón de arriba, cordón de abajo y montantes en zigzag, que se afinan hacia la punta.
    const wide = (d: number): number => 2.6 * (1 - d / BOOM) + 1.1
    p.begin()
    for (let d = 0, k = 0; d < BOOM - 5; d += 5, k++) {
      const [x0, y0] = at(d, k % 2 ? wide(d) : -wide(d))
      const [x1, y1] = at(d + 5, k % 2 ? -wide(d + 5) : wide(d + 5))
      p.line(x0, y0, x1, y1, 1, tone(YEL, -0.25))
    }
    for (const s of [-1, 1] as const) {
      const [x0, y0] = at(0, wide(0) * s)
      const [x1, y1] = at(BOOM, wide(BOOM) * s * 0.4)
      p.line(x0, y0, x1, y1, 1, tone(YEL, s > 0 ? 0.7 : 0.1))
    }
    p.end({ ink: 0.62, shadow: 0.15 })
    // Polea de la punta y cilindro que la iza.
    const [tx, ty] = at(BOOM, 0)
    ball(p, tx, ty, 1.8, 1.8, DARK_STEEL, { gloss: 0.8, end: { ink: 0.6, shadow: 0 } })
    const [hx, hy] = at(17, -wide(17))
    bar(p, PIVOT_X - 3, PIVOT_Y + 6, hx, hy, 1.4, STEEL)
    strip.paste(p.canvas(), i * BOOM_W, 0)
  }
  return strip.canvas()
}

const BASE_W = 26
const BASE_H = 27
/** Columna giratoria con su cabina de cristal, el contrapeso y la lámpara. */
function craneBase(): HTMLCanvasElement {
  const p = new Painter(BASE_W, BASE_H)
  p.begin()
  p.rect(6, BASE_H - 3, 14, 3, tone(DARK_STEEL, 0.35))
  p.rect(6, BASE_H - 3, 14, 1, tone(DARK_STEEL, 0.9))
  p.rect(9, BASE_H - 9, 8, 6, tone(STEEL, 0.1))
  p.rect(9, BASE_H - 9, 2, 6, tone(STEEL, 0.7))
  p.end({ ink: 0.6, shadow: 0.2 })
  for (let k = 0; k < 4; k++) p.rect(9 + k * 2, BASE_H - 6, 1, 2, tone(k % 2 ? AMBER : DARK_STEEL, 0.3))
  // Cabina y contrapeso.
  p.begin()
  p.area(5, 5, 22, BASE_H - 9, (x, y) => (x < 8 && y < 7 ? null : tone(TEAL, 0.55 - (y - 5) * 0.07 - (x > 17 ? 0.3 : 0))))
  p.rect(20, 9, 4, 8, tone(DARK_STEEL, 0.25))
  p.end({ ink: 0.62, shadow: 0.2 })
  p.rect(7, 8, 6, 6, tone(ramp('#9fe0ee', 1, '#1f5a7a', '#ffffff'), 0.35))
  p.line(8, 13, 12, 9, 1, tone(WHITE, 0.95))
  p.rect(15, 10, 3, 1, tone(WHITE, 0.6))
  p.rect(15, 12, 3, 1, tone(WHITE, 0.6))
  // Lámpara giratoria.
  p.rect(13, 3, 3, 2, tone(AMBER, 0.8))
  return p.canvas()
}

const NET_W = 36
const NET_H = 31
/** Red colgada del gancho, repleta de pescado: de llena (0) a casi vacía (2). */
function fishNet(f: number): HTMLCanvasElement {
  const p = new Painter(NET_W, NET_H)
  const cx = NET_W / 2
  const full = f === 0 ? 1 : f === 1 ? 0.6 : 0.24
  const belly = 15 + full * 5
  const hoop = 9
  p.begin()
  p.rect(cx - 1, 0, 2, 4, tone(DARK_STEEL, 0.6))
  p.end({ ink: 0.55, shadow: 0 })
  for (const s of [-1, 0, 1] as const) p.line(cx, 4, cx + s * 12, hoop, 1, tone(ROPE, s === 0 ? -0.1 : 0.5))
  // Bolsa de malla: por dentro, en sombra.
  p.begin()
  p.area(2, hoop, NET_W - 2, hoop + 1 + belly, (x, y) => {
    const v = (y - hoop) / belly
    const hw = 13.6 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, v - 0.2) / 0.84, 2)))
    return Math.abs(x + 0.5 - cx) > hw ? null : rgb('#23415e')
  })
  p.end({ ink: 0.6, shadow: 0 })
  // Peces apretados: los del fondo primero y alguno asomando por el aro.
  const n = Math.round(15 * full) + 1
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 4)
    const y = hoop + belly - 4 - row * 3.6
    const x = cx + (((i * 7) % 4) - 1.5) * (row === 0 ? 3.6 : 5.4) + (row % 2 ? 1.6 : -1)
    const s = i % 2 ? 1 : -1
    const r = i % 5 === 3 ? SALMON : FISH
    ball(p, x, y, 4.6, 2.3, r, { gloss: 1, end: { ink: 0.5, shadow: 0 } })
    p.rect(x + s * 5 - (s < 0 ? 1 : 0), y - 2, 2, 4, tone(r, 0.35))
    p.put(x - s * 3, y - 1, rgb('#0b1220'))
  }
  for (let y = hoop + 2; y < hoop + belly; y++) for (let x = 3; x < NET_W - 3; x++) if (p.has(x, y) && ((x + y) % 6 === 0 || (x - y + 60) % 6 === 0)) p.put(x, y, tone(ROPE, 0.8), 0.55)
  // Aro con flotadores naranjas.
  p.begin()
  p.rect(cx - 14, hoop, 28, 2, tone(ROPE, 0.7))
  for (let k = 0; k < 5; k++) p.rect(cx - 14 + k * 6.25, hoop - 1, 3, 3, tone(ORANGE, 0.5))
  p.end({ ink: 0.55, shadow: 0 })
  return p.canvas()
}

const SNACK_W = 9
const SNACK_H = 6
/** Un pez suelto que cae. */
function snack(): HTMLCanvasElement {
  const p = new Painter(SNACK_W, SNACK_H)
  ball(p, 3.5, 2.5, 2.8, 1.5, FISH, { gloss: 1, end: { ink: 0.55, shadow: 0 } })
  p.rect(6, 1, 1, 4, tone(FISH, 0.2))
  p.put(1, 2, rgb('#0b1220'))
  return p.canvas()
}

// ---------------------------------------------------------------- dron de carga

const DRONE_W = 76
const DRONE_H = 24
/** Dron de carga de 2,5 m: cuatro rotores carenados, fuselaje con franja ámbar, patines y el cabrestante debajo. */
function cargoDrone(f: number): HTMLCanvasElement {
  const p = new Painter(DRONE_W, DRONE_H)
  const cx = DRONE_W / 2
  for (const near of [false, true]) for (const s of [-1, 1] as const) {
    const x = cx + s * (near ? 27 : 18)
    const y = near ? 9 : 6
    const l = near ? 0 : -0.35
    bar(p, cx + s * 8, 12, x, y + 1, near ? 2 : 1.4, STEEL, { ink: near ? 0.55 : 0.4, shadow: 0 })
    // Palas en giro: dos posiciones y el disco difuminado.
    const r = near ? 9 : 7
    p.rect(x - r, y - 4, r * 2, 1, tone(WHITE, 0.6), 0.35)
    p.rect(x - ((f + (near ? 0 : 1)) % 2 ? r : r * 0.45), y - 4, (f + (near ? 0 : 1)) % 2 ? r * 2 : r * 0.9, 1, tone(DARK_STEEL, 0.5))
    p.begin()
    p.rect(x - 1, y - 4, 2, 5, tone(DARK_STEEL, 0.5 + l))
    p.area(x - r - 1, y - 2, x + r + 1, y + 2, (px, py) => (Math.abs(px + 0.5 - x) > r - (py - y + 2) * 0.4 ? null : tone(near ? TEAL : STEEL, 0.75 - (py - y + 2) * 0.35 + l - (px > x + r * 0.4 ? 0.25 : 0))))
    p.end({ ink: near ? 0.6 : 0.42, shadow: 0 })
  }
  // Fuselaje.
  p.begin()
  p.area(cx - 13, 6, cx + 13, 18, (x, y) => {
    const u = (x + 0.5 - cx) / 12.5
    const v = (y - 12) / 5.6
    if (Math.pow(Math.abs(u), 3) + Math.pow(Math.abs(v), 2.6) > 1) return null
    return y === 13 || y === 14 ? tone(AMBER, 0.6 - Math.max(0, u) * 0.5) : tone(WHITE, 0.75 - (y - 6) * 0.11 - Math.max(0, u) * 0.35)
  })
  p.end({ ink: 0.62, shadow: 0.2 })
  p.rect(cx - 9, 9, 6, 3, tone(ramp('#7fd6ea', 1, '#1d4a6a', '#ffffff'), 0.3))
  p.put(cx - 8, 9, tone(WHITE, 1))
  // Patines y cabrestante.
  for (const s of [-1, 1] as const) {
    p.line(cx + s * 7, 17, cx + s * 10, 21, 1, tone(DARK_STEEL, 0.4))
    p.rect(cx + s * 10 - 4, 21, 8, 1, tone(DARK_STEEL, 0.7))
  }
  p.begin()
  p.rect(cx - 3, 17, 6, 3, tone(DARK_STEEL, 0.3))
  p.end({ ink: 0.55, shadow: 0 })
  p.rect(cx - 1, 18, 2, 1, tone(AMBER, 0.6))
  return p.canvas()
}

/** Entrega: la cesta de helecho y fruta o la bandeja de carne y pescado, en su palé con eslingas. */
function parcel(meat: boolean, f: number): HTMLCanvasElement {
  const p = new Painter(LURE_W, LURE_H + 4)
  p.paste(lureArt(meat, f), 0, 0)
  p.begin()
  p.rect(5, LURE_H - 3, LURE_W - 10, 2, tone(PINE, 0.6))
  for (const x of [8, LURE_W / 2 - 3, LURE_W - 14]) p.rect(x, LURE_H - 1, 6, 3, tone(OAK, 0.2))
  p.end({ ink: 0.6, shadow: 0.15 })
  return p.canvas()
}

// ---------------------------------------------------------------- bandeja del aviario

const TRAY_W = 48
const TRAY_H = 34
/** Bandeja de mimbre colgada de tres cabos, con el pescado asomando por el borde y ramas de helecho. */
function tray(f: number): HTMLCanvasElement {
  const p = new Painter(TRAY_W, TRAY_H)
  const cx = TRAY_W / 2
  const base = 27
  const left = f === 0 ? 1 : f === 1 ? 0.6 : 0.2
  for (const s of [-1, 0, 1]) p.line(cx, 2, cx + s * 19, base - 5, 1, tone(ROPE, s === 0 ? -0.2 : 0.4))
  ball(p, cx, 2, 2, 2, AMBER, { gloss: 0.8, end: { ink: 0.55, shadow: 0 } })
  for (let i = 0; i < Math.round(9 * left); i++) {
    const x = cx - 14 + ((i * 11) % 29)
    const y = base - 6 - (i % 3) * 2.4 * left
    const s = i % 2 ? 1 : -1
    ball(p, x, y, 5.4, 2.3, FISH, { gloss: 1, end: { ink: 0.58, shadow: 0.1 } })
    p.rect(x + s * 6 - (s < 0 ? 1 : 0), y - 2, 2, 4, tone(FISH, 0.1))
    p.put(x - s * 4, y - 1, rgb('#0b1220'))
  }
  p.begin()
  p.area(cx - 21, base - 5, cx + 21, base + 3, (x, y) => {
    const v = (y - base + 5) / 7
    const hw = 20.5 - v * v * 9
    if (Math.abs(x + 0.5 - cx) > hw) return null
    return y === base - 5 ? tone(PINE, 0.95) : tone((x + Math.floor((y - base + 5) / 2) * 2) % 4 < 2 ? PINE : OAK, 0.5 - v * 0.7 - (x > cx + 9 ? 0.25 : 0))
  })
  p.end({ ink: 0.62, shadow: 0.2 })
  // Borlas y helecho por los lados.
  for (const s of [-1, 1] as const) for (let k = 0; k < 3; k++) p.line(cx + s * 18, base - 5, cx + s * (22 - k * 2), base - 1 + k * 2, 1, tone(FERN, 0.6 - k * 0.3))
  p.rect(cx - 1, base + 3, 2, 3, tone(AMBER, 0.3))
  p.rect(cx, base + 3, 1, 4, tone(AMBER, 0.8))
  return p.canvas()
}

// ---------------------------------------------------------------- en escena

const ease = (u: number): number => {
  const k = Math.max(0, Math.min(1, u))
  return k * k * (3 - 2 * k)
}
/** Altura del dron en vuelo, y cuánto cuelga la entrega mientras baja. */
const HOVER = 33
const SLUNG = 12

export class MealArt {
  private booms: HTMLCanvasElement | null = null
  private base: HTMLCanvasElement | null = null
  private bite: HTMLCanvasElement | null = null
  private readonly nets: HTMLCanvasElement[] = []
  private readonly trays: HTMLCanvasElement[] = []
  private readonly parcels: HTMLCanvasElement[] = []
  private readonly drones: HTMLCanvasElement[] = []

  constructor(private readonly light: SceneLight) {}

  /** Va entre las láminas de delante del recinto y los animales. */
  draw(ctx: CanvasRenderingContext2D, park: ParkSystem, time: number): void {
    const meal = park.meals
    const cam = park.camera.px
    for (const p of park.plots()) {
      if (p.kind !== 'lagoon' || p.id === null || p.right < cam || p.left > cam + park.width) continue
      const eats = meal.on && meal.plot === p
      this.crane(ctx, Math.round((p.left + p.right) / 2), eats ? meal.t : 0, eats ? meal.left : 0, time)
    }
    const at = meal.plot
    if (!meal.on || !at || at.id === null || at.right < cam || at.left > cam + park.width) return
    if (meal.kind === 'tray') this.tray(ctx, meal.x, meal.t, meal.left, time)
    else if (meal.kind === 'drone') this.delivery(ctx, meal.x, SPECIES[at.id].diet !== 'herbivore', meal.t, meal.left, time)
  }

  /** Cuánta comida queda: 0 llena, 2 casi vacía. */
  private ration(t: number): number {
    const u = (t - MEAL.arrive) / (MEAL.seconds - MEAL.arrive - MEAL.leave)
    return Math.max(0, Math.min(RATIONS - 1, Math.floor(u * RATIONS)))
  }

  /** La pluma se iza y saca la red del agua; al acabar la devuelve y se tiende otra vez. */
  private crane(ctx: CanvasRenderingContext2D, cx: number, t: number, left: number, time: number): void {
    const line = DISTRICTS.surface
    const x = cx + CRANE.dx
    const y = line - CRANE.dy
    const up = left > 0 ? Math.min(ease(t / (MEAL.arrive * 0.8)), ease(left / MEAL.leave)) : 0
    const step = Math.round(up * (LUFFS - 1))
    const a = luff(step)
    const tx = Math.round(x - Math.cos(a) * BOOM)
    const ty = Math.round(y - Math.sin(a) * BOOM)
    if (left > 0) {
      const f = this.ration(t)
      const net = this.light.of(this.nets[f] ??= fishNet(f))
      // Cuelga justo por encima del agua, y se mece.
      const drop = Math.round(line + 2 - (NET_H + 5) * up + Math.sin(time * 1.1) * 0.8)
      const sway = Math.round(Math.sin(time * 0.9) * 1.6 * up)
      fill(ctx, tx, ty, 1, Math.max(0, Math.min(line, drop) - ty), CABLE)
      const h = Math.min(NET_H, line - drop)
      if (h > 0) ctx.drawImage(net, 0, 0, NET_W, h, tx - NET_W / 2 + sway, drop, NET_W, h)
      if (up > 0.95) this.spill(ctx, tx + sway, drop + NET_H - 5, line, t)
      // Al salir y al volver, gotas.
      else if (up > 0.15) for (let k = 0; k < 4; k++) {
        const u = (time * 1.4 + k * 0.27) % 1
        const fy = drop + h + u * u * 14
        if (fy < line) px(ctx, tx - 6 + k * 4, Math.round(fy), '#d8f6ff')
      }
    }
    ctx.drawImage(this.light.of(this.booms ??= boomSheet()), step * BOOM_W, 0, BOOM_W, BOOM_H, x - PIVOT_X, y - PIVOT_Y, BOOM_W, BOOM_H)
    ctx.drawImage(this.light.of(this.base ??= craneBase()), x - 11, line - BASE_H + 1)
    // La lámpara gira mientras trabaja.
    if (left > 0 && time % 1.2 < 0.5) fill(ctx, x + 2, line - BASE_H + 4, 3, 2, '#fff3b0')
  }

  /** Cada poco se escurre un pez y cae al agua. */
  private spill(ctx: CanvasRenderingContext2D, x: number, y: number, line: number, t: number): void {
    const n = Math.floor(t / 1.7)
    const u = t - n * 1.7
    const at = x - 7 + ((n * 7) % 15)
    const fall = Math.sqrt((2 * Math.max(1, line - y)) / 260)
    if (u < fall) ctx.drawImage(this.light.of(this.bite ??= snack()), at - 4, Math.round(y + 130 * u * u))
    else if (u < fall + 0.45) {
      const k = (u - fall) / 0.45
      const w = Math.round(2 + k * 7)
      ctx.globalAlpha = 1 - k
      fill(ctx, at - w, line, 3, 1, '#ffffff')
      fill(ctx, at + w - 2, line, 3, 1, '#ffffff')
      if (k < 0.6) {
        const r = Math.round(Math.sin((k / 0.6) * Math.PI) * 5)
        px(ctx, at - 3, line - r, '#e8fbff')
        px(ctx, at, line - r - 2, '#ffffff')
        px(ctx, at + 3, line - r, '#e8fbff')
      }
      ctx.globalAlpha = 1
    }
  }

  /** Baja del cielo con la carga corta, la posa entre los animales y espera en el aire hasta recogerla. */
  private delivery(ctx: CanvasRenderingContext2D, x: number, meat: boolean, t: number, left: number, time: number): void {
    const inn = MEAL.arrive
    const out = MEAL.leave
    const down = Math.min(ease(t / (inn * 0.6)), ease(left / (out * 0.55)))
    const hoist = Math.min(ease((t - inn * 0.5) / (inn * 0.5)), ease((left - out * 0.45) / (out * 0.55)))
    const bob = down < 1 ? 0 : Math.sin(time * 1.3) * 1.4
    const y = Math.round(HOVER - (1 - down) * 110 + bob)
    const drift = Math.round(Math.sin(time * 0.7) * 2)
    const f = this.ration(t)
    const key = (meat ? RATIONS : 0) + f
    const box = this.light.of(this.parcels[key] ??= parcel(meat, f))
    const ground = GROUND_Y + 5 - box.height
    const slung = y + DRONE_H + SLUNG
    const top = Math.round(slung + (ground - slung) * hoist)
    const hook = y + 20
    // Cable y eslingas a las cuatro esquinas; con la carga en el suelo, van flojas.
    const knot = Math.min(top - 4, hook + Math.round((top - hook) * 0.55))
    fill(ctx, x + drift, hook, 1, Math.max(0, knot - hook), CABLE)
    ctx.strokeStyle = CABLE
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let s = -1; s <= 1; s += 2) {
      ctx.moveTo(x + drift + 0.5, knot)
      ctx.lineTo(x + s * 25 + 0.5, top + LURE_H - 8)
    }
    ctx.stroke()
    ctx.drawImage(box, x - LURE_W / 2, top)
    const spin = Math.floor(time * 14) % 2
    ctx.drawImage(this.light.of(this.drones[spin] ??= cargoDrone(spin)), Math.round(x + drift - DRONE_W / 2), y)
    if (time % 1.4 < 0.3) fill(ctx, x + drift - 13, y + 12, 2, 2, '#ff5a4a')
    fill(ctx, x + drift + 11, y + 12, 2, 2, '#7dffb0')
  }

  /** La bandeja baja de la clave del arco hasta la altura del vuelo. */
  private tray(ctx: CanvasRenderingContext2D, x: number, t: number, left: number, time: number): void {
    const k = Math.min(ease(t / MEAL.arrive), ease(left / MEAL.leave))
    const f = this.ration(t)
    const img = this.light.of(this.trays[f] ??= tray(f))
    const sway = Math.round(Math.sin(time * 0.8) * 2 * k)
    const y = Math.round(-TRAY_H + 8 + (46 + TRAY_H - 8) * k)
    fill(ctx, x + Math.round(sway / 2), 8, 1, Math.max(0, y - 8), CABLE)
    ctx.drawImage(img, x + sway - TRAY_W / 2, y)
  }
}
