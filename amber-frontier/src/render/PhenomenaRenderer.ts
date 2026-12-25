import { GAME_HEIGHT, GROUND_Y } from '../game/config'
import type { PhenomenaSystem } from '../game/PhenomenaSystem'
import type { DayPhase } from '../game/world/DayNightSystem'
import { bayer } from './art/Painter'
import { hash } from './sprites/dino/Raster'
import { bakeHerd, type Mini } from './backgrounds/Fauna'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import type { SceneLight } from './SceneLight'

const clamp = (v: number): number => Math.max(0, Math.min(1, v))

/** Cometas: cuántos, cada cuánto sale uno (s), lo que tarda en cruzar y su tamaño. */
const COMETS = { n: 9, gap: 1.9, life: 13, w: 132, h: 44, vx: -13, vy: 3.6 } as const
/** Color de la cola y del halo de cada cometa. */
const COMET_INK = [[150, 226, 255], [255, 214, 150], [196, 255, 226], [255, 178, 214]] as const
/** Bandada: a qué velocidad cruza, y sus dos cuñas (tamaño, altura y ejemplares). */
const FLOCK = { v: 17, wedges: [{ k: 0.34, y: 42, n: 9, lag: 0, haze: 0.18 }, { k: 0.26, y: 26, n: 7, lag: 190, haze: 0.34 }] } as const
const BOW = { w: 620, h: 128 } as const
/** Colores del arcoíris, de fuera adentro. */
const BANDS = [[240, 92, 92], [246, 158, 74], [250, 226, 110], [122, 214, 120], [92, 190, 236], [96, 122, 226], [168, 110, 214]] as const

/**
 * (L5·5) Los cuatro fenómenos. Los del cielo se pintan entre el fondo y las montañas (`behind`); las conchas y vetas de la marea,
 * en el suelo de la isla (`ground`). Solo dibuja; cada lámina se hornea la primera vez que hace falta.
 */
export class PhenomenaRenderer {
  private comets: HTMLCanvasElement[] = []
  private bow: HTMLCanvasElement | null = null
  private flock: { readonly phase: DayPhase; readonly minis: (Mini | null)[] } | null = null
  private shells: HTMLCanvasElement | null = null
  private sys: PhenomenaSystem | null = null
  private phase: DayPhase = 'day'
  private time = 0
  private opacity = 1

  constructor(private readonly light: SceneLight) {}

  /** Lo que habrá que pintar este fotograma (sin objetos nuevos). */
  set(sys: PhenomenaSystem | null, phase: DayPhase, time: number, opacity: number): void {
    this.sys = sys
    this.phase = phase
    this.time = time
    this.opacity = opacity
  }

  /** Enganche de los fondos: detrás de las montañas y delante del cielo. */
  readonly behind = (ctx: CanvasRenderingContext2D, width: number): void => {
    const s = this.sys
    if (!s || s.active === null || s.active === 'lowTide') return
    const a = s.alpha * this.opacity
    if (a <= 0) return
    if (s.active === 'comets') this.drawComets(ctx, s.t, a, width)
    else if (s.active === 'rainbow') this.drawBow(ctx, a, width)
    else this.drawFlock(ctx, s.t, a, width)
    ctx.globalAlpha = 1
  }

  private drawComets(ctx: CanvasRenderingContext2D, t: number, a: number, width: number): void {
    if (this.comets.length < COMET_INK.length) {
      const ink = COMET_INK[this.comets.length]
      if (ink) this.comets.push(cometArt(ink, this.comets.length))
    }
    ctx.globalCompositeOperation = 'lighter'
    const loop = COMETS.n * COMETS.gap
    for (let i = 0; i < COMETS.n; i++) {
      const at = t - i * COMETS.gap
      if (at < 0) continue
      const turn = Math.floor(at / loop)
      const u = at - turn * loop
      const img = this.comets[(i + turn) % COMET_INK.length]
      if (u > COMETS.life || !img) continue
      const k = 0.5 + 0.5 * hash(i, turn + 3)
      const x = width * (0.08 + 1.02 * hash(i + 5, turn)) + u * COMETS.vx * (0.7 + k * 0.6)
      const y = 14 + hash(i, turn + 11) * 38 + u * COMETS.vy * (0.7 + k * 0.6)
      ctx.globalAlpha = a * Math.min(1, u / 2.5, (COMETS.life - u) / 3) * (0.55 + 0.45 * k) * (0.92 + 0.08 * Math.sin(this.time * 5 + i))
      const w = Math.round(COMETS.w * (0.55 + 0.45 * k))
      ctx.drawImage(img, Math.round(x), Math.round(y - COMETS.h * 0.8 * (w / COMETS.w)), w, Math.round((COMETS.h * w) / COMETS.w))
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  private drawBow(ctx: CanvasRenderingContext2D, a: number, width: number): void {
    this.bow ??= bowArt()
    // Respira muy despacio: la luz va y viene con las nubes que se apartan.
    ctx.globalAlpha = a * (0.62 + 0.08 * Math.sin(this.time * 0.35)) * (this.phase === 'dusk' ? 0.8 : 1)
    ctx.drawImage(this.bow, Math.round(width * 0.6 - BOW.w / 2), 0)
  }

  private drawFlock(ctx: CanvasRenderingContext2D, t: number, a: number, width: number): void {
    if (this.flock?.phase !== this.phase) this.flock = { phase: this.phase, minis: FLOCK.wedges.map(() => null) }
    const minis = this.flock.minis
    for (let j = 0; j < FLOCK.wedges.length; j++) {
      const g = FLOCK.wedges[j]
      if (!g) continue
      let m = minis[j]
      if (!m) {
        minis[j] = m = bakeHerd(j === 0 ? 'pteranodon' : 'quetzalcoatlus', g.k, this.phase, g.haze)
      }
      ctx.globalAlpha = a
      const head = -60 + t * FLOCK.v * (j === 0 ? 1 : 0.8) - g.lag
      for (let i = 0; i < g.n; i++) {
        // En cuña: quien va delante corta el aire y los demás se abren a los lados.
        const side = i === 0 ? 0 : i % 2 === 1 ? 1 : -1
        const rank = Math.ceil(i / 2)
        const x = head - rank * m.w * 0.86 + Math.sin(this.time * 0.5 + i * 2.1) * 2
        if (x < -m.w || x > width) continue
        const y = g.y + side * rank * 4.4 + Math.sin(this.time * 0.7 + i * 1.3) * 2 - m.h / 2 + 12
        const f = Math.floor(this.time * 3.4 + i * 1.7) % m.walk
        ctx.drawImage(m.img, f * m.w, 0, m.w, m.h, Math.round(x), Math.round(y), m.w, m.h)
      }
    }
  }

  /** Conchas, estrellas y vetas que ha dejado al aire la marea, en coordenadas del equipo. */
  ground(ctx: CanvasRenderingContext2D, distance: number, from: number, to: number): void {
    const s = this.sys
    if (!s || s.active !== 'lowTide') return
    this.shells ??= shellArt()
    const sheet = this.light.of(this.shells)
    for (const f of s.finds) {
      const x = Math.round(f.x - distance)
      if (f.at < 0 || x < from - 30 || x > to + 30) continue
      ctx.globalAlpha = s.alpha
      ctx.drawImage(sheet, f.kind * SHELL.w, 0, SHELL.w, SHELL.h, x - SHELL.w / 2, GROUND_Y - 4, SHELL.w, SHELL.h)
      // Un destello que pasa de una a otra.
      const tw = Math.sin(this.time * 1.6 + f.x) * 6 - 4.6
      if (tw > 0) {
        ctx.fillStyle = '#fffbe6'
        ctx.globalAlpha = s.alpha * Math.min(1, tw)
        ctx.fillRect(x - 1, GROUND_Y - 7, 1, 5)
        ctx.fillRect(x - 3, GROUND_Y - 5, 5, 1)
      }
      if (f.kind === 3) {
        ctx.globalAlpha = s.alpha * (0.22 + 0.12 * Math.sin(this.time * 1.4 + f.x))
        ctx.globalCompositeOperation = 'lighter'
        ctx.drawImage(this.shells, SHELL.w * 4, 0, SHELL.w, SHELL.h, x - SHELL.w / 2, GROUND_Y - 4, SHELL.w, SHELL.h)
        ctx.globalCompositeOperation = 'source-over'
      }
    }
    ctx.globalAlpha = 1
  }
}

/** Cometa: núcleo blanco abajo a la izquierda y cola que se abre y se deshace hacia arriba a la derecha. */
function cometArt(ink: readonly [number, number, number], seed: number): HTMLCanvasElement {
  const { w, h } = COMETS
  const c = createCanvas(w, h)
  const g = ctx2d(c)
  const img = g.createImageData(w, h)
  const d = img.data
  const hx = 9
  const hy = h - 9
  // Dirección de la cola: la contraria a la marcha.
  const L = Math.hypot(COMETS.vx, COMETS.vy)
  const ux = -COMETS.vx / L
  const uy = -COMETS.vy / L
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x - hx
    const dy = y - hy
    const along = dx * ux + dy * uy
    const across = Math.abs(dx * uy - dy * ux)
    const r = Math.hypot(dx, dy)
    let v = Math.max(0, 1 - r / 7) ** 1.6
    if (along > 0) {
      const k = along / (w * 0.92)
      const wide = 1.6 + along * 0.075
      const veil = Math.max(0, 1 - across / wide) * Math.max(0, 1 - k) ** 1.5
      // Hebras de polvo a lo largo de la cola.
      const thread = 0.72 + 0.28 * Math.sin(across * 2.4 + along * 0.05 + seed * 2 + hash(Math.floor(along / 9), seed) * 2)
      v = Math.max(v, veil * thread * 0.85)
    }
    if (v <= 0.02) continue
    const q = clamp(Math.floor(v * 7 + bayer(x, y) * 0.9) / 7)
    const i = (y * w + x) * 4
    const hot = clamp(1 - r / 5)
    d[i] = ink[0] + (255 - ink[0]) * hot
    d[i + 1] = ink[1] + (255 - ink[1]) * hot
    d[i + 2] = ink[2] + (255 - ink[2]) * hot
    d[i + 3] = 255 * q
  }
  g.putImageData(img, 0, 0)
  return c
}

/** Arcoíris doble: el arco principal, el cielo más claro por dentro y el segundo, más tenue y con los colores al revés. */
function bowArt(): HTMLCanvasElement {
  const { w, h } = BOW
  const c = createCanvas(w, h)
  const g = ctx2d(c)
  const img = g.createImageData(w, h)
  const d = img.data
  const cx = w / 2
  const cy = h + 128
  const R = 226
  const step = 2.6
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot(x - cx, y - cy)
    let ink: readonly [number, number, number] | undefined
    let a = 0
    const one = (R - r) / step
    const two = (r - (R + 24)) / (step * 1.25)
    if (one >= 0 && one < BANDS.length) {
      ink = BANDS[Math.floor(one)]
      a = 0.92 * Math.min(1, one + 0.45, BANDS.length - one + 0.2)
    } else if (two >= 0 && two < BANDS.length) {
      ink = BANDS[Math.floor(two)]
      a = 0.42 * Math.min(1, two + 0.3, BANDS.length - two + 0.1)
    } else if (r < R) {
      ink = [255, 255, 255]
      a = 0.13 * clamp(1 - (R - BANDS.length * step - r) / 70)
    }
    if (!ink || a <= 0) continue
    // Arriba se deshace en la franja libre del cielo; abajo, en la bruma del horizonte.
    a *= clamp((y - 6) / 26) * clamp((h + 6 - y) / 40)
    const i = (y * w + x) * 4
    d[i] = ink[0]
    d[i + 1] = ink[1]
    d[i + 2] = ink[2]
    d[i + 3] = 255 * clamp(Math.floor(a * 10 + bayer(x, y) * 0.95) / 10)
  }
  g.putImageData(img, 0, 0)
  return c
}

/** Láminas de lo que descubre la marea: nautilo, almeja, estrella, veta de ADN y el resplandor de la veta. A escala: 35 px = 1 m. */
const SHELL = { w: 30, h: GAME_HEIGHT - GROUND_Y } as const
const SHELL_ROWS: readonly (readonly string[])[] = [
  ['...ooo....', '..oabbo...', '.oabbcbo..', 'oabcoobco.', 'obbocaoco.', 'obboocabo.', '.obbccabdo', '..oobbddo.', '....ooo...'],
  ['...ooo...', '.ooabaoo.', 'oabcacbao', 'obacbcabo', '.obbabbo.', '..ooooo..'],
  ['....o....', '...oao...', 'ooobaoooo', '.obacabo.', '..oacao..', '.oabobao.', '.oo...oo.'],
  ['...o........o...', '..ovo..o...ovo..', '.ovwvoovo.ovwvo.', 'ovwvrovwvovrvwvo', '.orrvwvrvwvrrro.', '..ooorrrrrooo...'],
]
const SHELL_INK: readonly Readonly<Record<string, string>>[] = [
  { o: '#5b3a2e', a: '#fff1d8', b: '#e9b98a', c: '#b5653f', d: '#f6d9b2' },
  { o: '#6a4a58', a: '#fff4f0', b: '#f2c4c4', c: '#c98793' },
  { o: '#7c2d12', a: '#fdba74', b: '#ea7a3c', c: '#fed7aa' },
  { o: '#134e4a', v: '#2dd4bf', w: '#ccfbf1', r: '#57534e' },
]
function shellArt(): HTMLCanvasElement {
  const c = createCanvas(SHELL.w * 5, SHELL.h)
  const g = ctx2d(c)
  const put = (rows: readonly string[], ink: Readonly<Record<string, string>>, x0: number, y0: number): void => {
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const col = ink[ch]
      if (!col) return
      g.fillStyle = col
      g.fillRect(x0 + x, y0 + y, 1, 1)
    }))
  }
  SHELL_ROWS.forEach((rows, i) => {
    const x = SHELL.w * i + Math.round((SHELL.w - (rows[0]?.length ?? 0)) / 2)
    const y = 13 - rows.length
    // Charquito de arena mojada debajo.
    g.fillStyle = 'rgba(30,60,80,0.28)'
    g.fillRect(SHELL.w * i + 4, 11, SHELL.w - 8, 3)
    g.fillRect(SHELL.w * i + 7, 14, SHELL.w - 14, 1)
    g.fillStyle = 'rgba(210,240,250,0.4)'
    g.fillRect(SHELL.w * i + 6, 13, 7, 1)
    put(rows, SHELL_INK[i] ?? {}, x, y)
  })
  const veil = g.createRadialGradient(SHELL.w * 4.5, 9, 1, SHELL.w * 4.5, 9, 14)
  veil.addColorStop(0, 'rgba(94,234,212,0.9)')
  veil.addColorStop(1, 'rgba(94,234,212,0)')
  g.fillStyle = veil
  g.fillRect(SHELL.w * 4, 0, SHELL.w, SHELL.h)
  return c
}
