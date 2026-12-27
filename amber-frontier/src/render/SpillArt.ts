import { GROUND_Y } from '../game/config'
import { type Spill, type SpillKind, spillAlpha } from '../game/Spill'
import { Painter, ramp, rgb, tone } from './art/Painter'

const CELL = 18
const TURNS = 8
const KINDS: readonly SpillKind[] = ['crate', 'vial', 'coin', 'amber', 'note', 'wood', 'stone']
const OAK = ramp('#a9743f', 1, '#3a1f1a', '#f0cf94')
const IRON = ramp('#7f8794', 1, '#262b38', '#e6edf5')
const GLASS = ramp('#9fd8e6', 0.8, '#2b5a78', '#ffffff')
const FLUID = ramp('#e0523c', 0.9, '#6a1a2a', '#ffb09a')
const GOLD = ramp('#f3bb3a', 1, '#8a4a14', '#fff3b8')
const RESIN = ramp('#f08a1c', 1, '#7a2f10', '#ffe08a')
const PAPER = ramp('#f0e6cc', 0.7, '#8a7a66', '#ffffff')
const ROCK = ramp('#8f949c', 0.9, '#3a3d4a', '#dfe5ea')
const INK = rgb('#4a4a63')

/** Media anchura, media altura y qué color lleva cada punto (en px desde el centro, sin girar). */
type Shape = readonly [number, number, (x: number, y: number, light: number) => ReturnType<typeof tone> | null]
const SHAPE: Readonly<Record<SpillKind, Shape>> = {
  crate: [6, 4.6, (x, y, l) => (Math.abs(x) > 4.6 || Math.abs(y) > 3.3 ? tone(IRON, l + 0.1) : Math.abs(x) < 1.2 && y < 0 && y > -2.4 ? tone(GOLD, 0.4) : tone(OAK, l + (Math.floor(y + 20) % 3 === 0 ? -0.5 : 0.1)))],
  vial: [1.9, 4.4, (x, y, l) => (y < -3 ? tone(OAK, l) : y < 0 ? tone(GLASS, 0.5 - x * 0.2) : tone(FLUID, l + (x < -0.6 ? 0.7 : 0)))],
  coin: [2.9, 2.9, (x, y, l) => (Math.hypot(x, y) > 3 ? null : Math.hypot(x, y) < 1.3 ? tone(GOLD, 0.9) : tone(GOLD, l))],
  amber: [3.1, 3.4, (x, y, l) => (Math.abs(x) * 0.62 + Math.abs(y) * 0.52 > 2 ? null : tone(RESIN, l + (x < 0 && y < 0 ? 0.6 : 0)))],
  note: [3.6, 4.4, (x, y, l) => (Math.floor(y + 20) % 2 === 0 && Math.abs(x) < 2.4 && y > -3 ? INK : tone(PAPER, l + 0.3))],
  wood: [6.4, 2.1, (x, y, l) => (x > 5 ? tone(PAPER, 0.1 - Math.abs(y) * 0.2) : tone(OAK, l + (Math.floor(x * 0.7 + 20) % 4 === 0 ? -0.35 : 0)))],
  stone: [3.8, 3, (x, y, l) => ((x / 3.9) ** 2 + (y / 3.1) ** 2 > 1 ? null : tone(ROCK, l + (x + y < -2 ? 0.4 : 0)))],
}

function bake(kind: SpillKind): HTMLCanvasElement {
  const p = new Painter(CELL * TURNS, CELL)
  const [w, h, paint] = SHAPE[kind]
  for (let i = 0; i < TURNS; i++) {
    const a = (i / TURNS) * Math.PI * 2
    const [cos, sin] = [Math.cos(a), Math.sin(a)]
    const ox = i * CELL + CELL / 2
    p.begin()
    for (let y = 1; y < CELL - 1; y++) for (let x = i * CELL + 1; x < (i + 1) * CELL - 1; x++) {
      const dx = x + 0.5 - ox
      const dy = y + 0.5 - CELL / 2
      const u = dx * cos + dy * sin
      const v = dy * cos - dx * sin
      if (Math.abs(u) > w || Math.abs(v) > h) continue
      const c = paint(u, v, -dx * 0.05 - dy * 0.12)
      if (c) p.put(x, y, c)
    }
    p.end({ ink: 0.6, shadow: 0.2 })
  }
  return p.canvas()
}

/** Lo que se le cae al equipo: siete objetos en ocho posturas, horneados la primera vez que algo sale volando. */
export class SpillRenderer {
  private art: Readonly<Record<SpillKind, HTMLCanvasElement>> | null = null

  constructor(private readonly tint: { of(c: HTMLCanvasElement): HTMLCanvasElement }) {}

  draw(ctx: CanvasRenderingContext2D, spill: Spill): void {
    if (!spill.busy) return
    this.art ??= Object.fromEntries(KINDS.map((k) => [k, bake(k)])) as Record<SpillKind, HTMLCanvasElement>
    for (const it of spill.items) {
      if (!it.on) continue
      const a = spillAlpha(it)
      if (a <= 0) continue
      const [w, h] = SHAPE[it.kind]
      const lying = it.y <= 0 && it.vy === 0
      // En el suelo, los frascos, las hojas y la leña quedan tumbados.
      const turn = lying ? (h > w ? TURNS / 4 : 0) : Math.floor(it.turn * TURNS) % TURNS
      const foot = lying ? Math.min(w, h) : Math.max(w, h)
      ctx.globalAlpha = a
      ctx.drawImage(this.tint.of(this.art[it.kind]), turn * CELL, 0, CELL, CELL, Math.round(it.x - CELL / 2), Math.round(GROUND_Y + 1 + it.z - it.y - foot - CELL / 2), CELL, CELL)
    }
    ctx.globalAlpha = 1
  }
}
