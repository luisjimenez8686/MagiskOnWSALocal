import { SKY_FADE } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { AMBER, DARK_STEEL, OAK } from './art/build'
import { Painter, ramp, rgb, tone } from './art/Painter'
import type { SceneLight } from './SceneLight'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/** (L5·71) De qué cuelga el cartelito cuando no se ve el Laboratorio: de un dirigible o de dos cuerdas (la mina, bajo el agua). */
export type ClockMount = 'blimp' | 'rope'

/** Cifras de 5×7 (la hora) y de 4×5 (la cuenta atrás), con los dos puntos y la pausa. */
const BIG = [
  '01110 10001 10011 10101 11001 10001 01110', '00100 01100 00100 00100 00100 00100 01110', '01110 10001 00001 00110 01000 10000 11111',
  '01110 10001 00001 00110 00001 10001 01110', '00010 00110 01010 10010 11111 00010 00010', '11111 10000 11110 00001 00001 10001 01110',
  '00110 01000 10000 11110 10001 10001 01110', '11111 00001 00010 00100 01000 01000 01000', '01110 10001 10001 01110 10001 10001 01110',
  '01110 10001 10001 01111 00001 00010 01100', '00000 00000 00100 00000 00100 00000 00000',
] as const
const SMALL = [
  '0110 1001 1001 1001 0110', '0010 0110 0010 0010 0111', '1110 0001 0110 1000 1111', '1110 0001 0110 0001 1110', '1001 1001 1111 0001 0001',
  '1111 1000 1110 0001 1110', '0110 1000 1110 1001 0110', '1111 0001 0010 0100 0100', '0110 1001 0110 1001 0110', '0110 1001 0111 0001 0110',
  '0000 0010 0000 0010 0000', '0000 1010 1010 1010 0000',
] as const
const COLON = 10
const PAUSE = 11

/** Medidas del cartel, sin y con la cuenta atrás. */
const W = 42
const H = 13
const H_TALL = 21
/** El dirigible: globo y, debajo, la barquilla. */
const HULL_W = 72
const HULL_H = 27
const BLIMP_W = 82
const BLIMP_H = 33
/** Hélice, detrás de la barquilla. */
const PROP_X = 35

function glyphs(list: readonly string[], w: number, color: string): HTMLCanvasElement {
  const rows = list[0]?.split(' ').length ?? 0
  const c = createCanvas(list.length * w, rows)
  const g = ctx2d(c)
  g.fillStyle = color
  list.forEach((s, i) => s.split(' ').forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '1') g.fillRect(i * w + x, y, 1, 1)
  }))
  return c
}

const PANEL = ramp('#1f2c33', 0.8, '#0a1016', '#6f93a0')

/** El cartel: marco de roble con herrajes y un panel oscuro donde lucen las cifras. */
function board(h: number): HTMLCanvasElement {
  const p = new Painter(W + 2, h + 2)
  p.begin()
  p.area(1, 1, W + 1, h + 1, (x, y) => {
    const edge = Math.min(x - 1, y - 1, W - x, h - y)
    if (edge >= 2) return tone(PANEL, 0.1 - ((y - 1) / h) * 0.5 + ((x + y) % 9 === 0 ? 0.12 : 0))
    return tone(OAK, (edge === 0 ? 0.1 : -0.35) + (y < 3 ? 0.35 : y > h - 1 ? -0.35 : 0) + ((x * 5 + y * 3) % 11 === 0 ? -0.2 : 0))
  })
  for (const [x, y] of [[2, 2], [W, 2], [2, h], [W, h]] as const) p.put(x, y, tone(AMBER, 0.45))
  p.end({ ink: 0.7, shadow: 0.2 })
  return p.canvas()
}

/** Las dos patas de hierro con las que se sujeta al tejado. */
function legs(): HTMLCanvasElement {
  const p = new Painter(W - 6, 20)
  p.begin()
  for (const x of [4, W - 13]) {
    p.rect(x, 0, 3, 17, tone(DARK_STEEL, 0.15))
    p.rect(x - 2, 16, 7, 2, tone(DARK_STEEL, 0.35))
  }
  p.end({ ink: 0.6, shadow: 0.3 })
  return p.canvas()
}

const SILK = ramp('#f0e2c4', 0.9, '#7d6272', '#ffffff')
const SILK_B = ramp('#e2913a', 0.95, '#7a2c2a', '#ffe9a8')

/**
 * El dirigible: globo alargado de lona crema con el morro, la cola y una franja ámbar, timones y una barquilla pequeña. Lleva
 * el cartel en el costado, así que ocupa poco alto y vuela por encima de las cabezas.
 */
function blimp(): HTMLCanvasElement {
  const p = new Painter(BLIMP_W, BLIMP_H)
  const cx = BLIMP_W / 2 + 3
  const cy = HULL_H / 2 + 0.5
  p.begin()
  // Timones: uno arriba, otro abajo y el de costado, por delante del globo.
  p.area(0, 0, 16, HULL_H + 2, (x, y) => {
    const up = y < cy ? cy - y : y - cy
    return up > 4 && up < 13 && x > 1 + (13 - up) * 0.5 - (up > 10 ? 1 : 0) && x < 15 - (up - 4) * 0.35 ? tone(SILK_B, (y < cy ? 0.25 : -0.3) - (15 - x) * 0.02) : null
  })
  p.area(4, 0, BLIMP_W, HULL_H + 1, (x, y) => {
    const u = (x + 0.5 - cx) / (HULL_W / 2)
    // La cola se afina más que el morro.
    const r = (HULL_H / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u < 0 ? 2 : 2.6)), 0.5)
    const v = (y + 0.5 - cy) / Math.max(0.5, r)
    if (Math.abs(u) > 1 || Math.abs(v) > 1) return null
    const band = u > 0.86 || u < -0.8 || Math.abs((y + 0.5 - cy) / (HULL_H / 2)) < 0.09
    // Costuras de los gajos, que siguen la curva.
    const seam = Math.abs(((v * 2.5 + 10) % 1) - 0.5) > 0.44 ? -0.12 : 0
    return tone(band ? SILK_B : SILK, 0.4 - (v + 0.35) * 0.62 + seam - Math.max(0, -u - 0.6) * 0.4)
  })
  p.area(3, cy - 2, 17, cy + 3, (x, y) => (x > 4 + Math.abs(y - cy) ? tone(SILK_B, 0.05 - (y - cy) * 0.12) : null))
  // Barquilla con sus ventanillas.
  p.rect(cx - 9, HULL_H, 19, 1, tone(DARK_STEEL, 0.1))
  p.area(cx - 8, HULL_H + 1, cx + 9, BLIMP_H - 1, (x, y) => (y - HULL_H > 3 && (x < cx - 6 || x > cx + 7) ? null : tone(OAK, 0.25 - (y - HULL_H) * 0.16)))
  for (let k = 0; k < 4; k++) p.rect(cx - 5 + k * 4, HULL_H + 2, 2, 1, tone(AMBER, 0.75))
  p.end({ ink: 0.65, shadow: 0.25 })
  return p.canvas()
}

/** Dibuja `n` con dos cifras. */
function pair(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, w: number, h: number, n: number, x: number, y: number, lead: boolean): void {
  const a = Math.floor(n / 10) % 10
  if (a > 0 || lead) ctx.drawImage(img, a * w, 0, w, h, x, y, w, h)
  ctx.drawImage(img, (n % 10) * w, 0, w, h, x + w + 1, y, w, h)
}

/**
 * (L5·71) Reloj discreto dentro de la escena: la hora de la computadora y, con un Pomodoro en marcha, lo que le queda. Las
 * cifras están horneadas; por fotograma solo se colocan.
 */
export class SceneClock {
  private readonly small = board(H)
  private readonly tall = board(H_TALL)
  private readonly ship = blimp()
  private readonly legs = legs()
  private readonly digits = glyphs(BIG, 5, '#ffd98a')
  private readonly left = glyphs(SMALL, 4, '#7fe6d6')
  /** Horas de 1 a 12, si así las escribe el sistema. */
  private readonly h12 = ((c) => c === 'h12' || c === 'h11')(new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle)
  private readonly rope = `rgb(${rgb('#d9c49a').join(',')})`
  private a = 0
  private seen = -1

  /** Aparece y se retira poco a poco: `show` = tiene sitio ahora mismo. */
  step(time: number, show: boolean): void {
    const dt = this.seen < 0 || time < this.seen ? 1 : Math.min(1, time - this.seen)
    this.seen = time
    this.a = Math.min(1, Math.max(0, this.a + (show ? dt : -dt) * 2.5))
  }

  /** ¿Se ve algo del que cuelga del cielo? */
  get shown(): boolean {
    return this.a > 0
  }

  /** Atornillado al tejado del Laboratorio: siempre está ahí. */
  wall(ctx: CanvasRenderingContext2D, w: GameWorld, light: SceneLight, x: number, y: number): void {
    ctx.drawImage(light.of(this.legs), Math.round(x - W / 2) + 4, y + 8)
    this.panel(ctx, w, light, x, y)
  }

  /** `x` = centro del cartel, `y` = borde de arriba de lo que se dibuja (dirigible, cuerdas o cartel). */
  draw(ctx: CanvasRenderingContext2D, w: GameWorld, light: SceneLight, mount: ClockMount, x: number, y: number): void {
    if (this.a <= 0) return
    ctx.globalAlpha = this.a
    if (mount === 'blimp') {
      // Se mece despacio, sin salirse de su sitio.
      x += Math.round(Math.sin(w.time * 0.32) * 4)
      y += Math.round(Math.sin(w.time * 0.55) * 1.6)
      const left = x - BLIMP_W / 2 - 3
      ctx.drawImage(light.of(this.ship), left, y)
      // La hélice de la barquilla.
      const spin = (w.time * 9) % 2 < 1
      ctx.fillStyle = 'rgba(214, 222, 232, 0.75)'
      ctx.fillRect(left + PROP_X, y + BLIMP_H - (spin ? 7 : 5), 1, spin ? 6 : 2)
      y += Math.round((HULL_H - (w.pomodoro.state === 'idle' ? H : H_TALL)) / 2) - 1
    } else if (mount === 'rope') {
      ctx.fillStyle = this.rope
      ctx.fillRect(x - W / 2 + 6, SKY_FADE, 1, y + 1 - SKY_FADE)
      ctx.fillRect(x + W / 2 - 7, SKY_FADE, 1, y + 1 - SKY_FADE)
    }
    this.panel(ctx, w, light, x, y)
    ctx.globalAlpha = 1
  }

  private panel(ctx: CanvasRenderingContext2D, w: GameWorld, light: SceneLight, cx: number, y: number): void {
    const p = w.pomodoro
    const counting = p.state !== 'idle'
    const x = Math.round(cx - W / 2 - 1)
    ctx.drawImage(light.of(counting ? this.tall : this.small), x, y)
    const m = w.localMinute
    const h = Math.floor(m / 60)
    const at = x + 8
    pair(ctx, this.digits, 5, 7, this.h12 ? h % 12 || 12 : h, at, y + 4, !this.h12)
    // Los dos puntos laten una vez por segundo.
    if (w.time % 2 < 1.4) ctx.drawImage(this.digits, COLON * 5, 0, 5, 7, at + 11, y + 4, 5, 7)
    pair(ctx, this.digits, 5, 7, m % 60, at + 17, y + 4, true)
    if (counting) {
      const s = Math.ceil(p.remaining(Date.now()))
      const by = y + 14
      if (p.paused) ctx.drawImage(this.left, PAUSE * 4, 0, 4, 5, x + 4, by, 4, 5)
      pair(ctx, this.left, 4, 5, Math.min(99, Math.floor(s / 60)), at + 2, by, true)
      ctx.drawImage(this.left, COLON * 4, 0, 4, 5, at + 11, by, 4, 5)
      pair(ctx, this.left, 4, 5, s % 60, at + 16, by, true)
    }
  }
}

/** Ancho del cartel. */
export const CLOCK_W = W + 2
