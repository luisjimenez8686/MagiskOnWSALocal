import { SPECIES, type Diet, type SpeciesId } from '../../game/speciesCatalog'
import { createCanvas, ctx2d } from './pixelArt'
import type { BakedSheet } from './sheet'

/**
 * Animales dándose la vuelta. De la celda de perfil se levanta un cuerpo con volumen (cada parte es tan gruesa como
 * alta o larga, lo que sea menos; las patas alternan lado y las alas se abren hacia afuera) y se gira hacia quien mira.
 * Se hornea una vez por lámina: cuatro ángulos hasta el tres cuartos cerrado; la otra mitad de la vuelta es su reflejo.
 * La vista del todo frontal no se dibuja nunca: de perfil no se sabe cómo es, y saldría un poste.
 */
export const DINO_ANGLES = 4
/** Pasos de una vuelta entera: 0 mira como antes, 1–4 y su reflejo 5–8, y 9 mira ya al otro lado. */
export const DINO_STEPS = DINO_ANGLES * 2 + 1
/** Grados de cada ángulo. */
const DEGREES = [20, 39, 56, 71] as const
const SOLID = 100
/** Grueso respecto de la media altura de cada parte, y el tope según el largo. */
const FAT = 0.86
const FAT_MAX = 0.17
/** Las filas de patas son las de abajo mientras ningún tramo pase de esta parte del largo. */
const LEG_RUN = 0.24
/** Apertura de las alas hacia los lados por cada px que se alejan del cuerpo. */
const WING = 1.25
/**
 * Velas y placas del lomo: son láminas. A qué parte de la altura de la celda empieza el lomo, desde qué parte del largo
 * (detrás de la cabeza, si la lleva alta) y cuánto se separan sus dos filas (0 = una sola).
 */
const SAIL: Readonly<Partial<Record<SpeciesId, readonly [number, number, number]>>> = {
  spinosaurus: [0.5, 0.3, 0], ouranosaurus: [0.42, 0.3, 0], amargasaurus: [0.4, 0.14, 2.6], suchomimus: [0.36, 0.3, 0],
  stegosaurus: [0.46, 0, 4], kentrosaurus: [0.46, 0, 3.4], dimetrodon: [0.62, 0, 0], edaphosaurus: [0.62, 0, 0],
}

export class DinoTurn {
  private readonly frames: (HTMLCanvasElement | null)[] = [null, null, null, null]
  private readonly w: number
  private readonly h: number
  private readonly data: Uint8ClampedArray
  /** Media anchura de cada px y a qué distancia del plano central está (−1 = fuera). */
  private half: Float32Array | null = null
  private away: Float32Array | null = null
  /** 1 = está repetido a los dos lados (alas, o unas patas que de perfil se tapan). */
  private readonly twin: Uint8Array
  private deep = 0
  private readonly diet: Diet
  private readonly sail: number
  private readonly sailX: number
  private readonly rows: number

  constructor(sheet: BakedSheet, id: SpeciesId) {
    const { diet } = SPECIES[id]
    this.diet = diet
    this.sail = Math.round((SAIL[id]?.[0] ?? 0) * sheet.frameHeight)
    this.rows = SAIL[id]?.[2] ?? 0
    this.sailX = Math.round((SAIL[id]?.[1] ?? 0) * sheet.frameWidth)
    this.w = sheet.frameWidth
    this.h = sheet.frameHeight
    this.twin = new Uint8Array(this.w * this.h)
    const row = sheet.rows[diet === 'flyer' || diet === 'swimmer' ? 'walk' : 'idle'] ?? 0
    this.data = ctx2d(sheet.canvas).getImageData(0, row * this.h, this.w, this.h).data
    this.peel()
  }

  get ready(): boolean {
    return this.frames[DINO_ANGLES - 1] !== null && !this.frames.includes(null)
  }

  /** Hornea un ángulo de los que falten. */
  warm(): void {
    const i = this.frames.indexOf(null)
    if (i >= 0) this.frame(i + 1)
  }

  /** Lámina girada hasta el ángulo `k` (1–4), del mismo tamaño que la celda. */
  frame(k: number): HTMLCanvasElement {
    return (this.frames[k - 1] ??= this.project(((DEGREES[k - 1] ?? 71) * Math.PI) / 180))
  }

  /** La tinta del borde toma el color de lo que tiene al lado hacia dentro: al girar no debe verse como una franja. */
  private peel(): void {
    const { w, h, data } = this
    for (let pass = 0; pass < 3; pass++) {
      const src = data.slice()
      const lum = (i: number): number => (src[i] ?? 0) + (src[i + 1] ?? 0) + (src[i + 2] ?? 0)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        if ((src[i + 3] ?? 0) < SOLID) continue
        // Solo la tinta: lo oscuro que toca el aire o a lo que ya se ha pelado.
        let edge = false
        let best = -1
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const n = ((y + dy) * w + x + dx) * 4
          if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h || (src[n + 3] ?? 0) < SOLID) edge = true
          else if (best < 0 || lum(n) > lum(best)) best = n
        }
        if (!edge || best < 0 || lum(best) < lum(i) * 1.35) continue
        for (let q = 0; q < 3; q++) data[i + q] = (src[best + q] ?? 0) * 0.94
      }
    }
  }

  private on(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && (this.data[(y * this.w + x) * 4 + 3] ?? 0) >= SOLID
  }

  private shape(): void {
    const { w, h } = this
    const half = new Float32Array(w * h).fill(-1)
    const away = new Float32Array(w * h)
    const cap = w * FAT_MAX
    const longest = new Float32Array(h)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = x
      while (this.on(x, y)) x++
      longest[y] = Math.max(longest[y] ?? 0, x - x0)
    }
    // Primera fila de patas.
    let top = h
    if (this.diet !== 'flyer' && this.diet !== 'swimmer') while (top > h * 0.45 && (longest[top - 1] ?? 0) < w * LEG_RUN) top--
    // Tramos verticales y horizontales de cada px: manda el más corto.
    const vm = new Float32Array(w * h)
    const vh = new Float32Array(w * h)
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
      if (!this.on(x, y)) continue
      const y0 = y
      // El lomo se redondea por debajo de la vela, y la panza, por encima de las patas.
      while (this.on(x, y + 1) && y + 1 !== top && !(x >= this.sailX && y + 1 === this.sail)) y++
      for (let j = y0; j <= y; j++) {
        vm[j * w + x] = (y0 + y) / 2
        vh[j * w + x] = (y - y0 + 1) / 2
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!this.on(x, y)) continue
      const x0 = x
      while (this.on(x + 1, y)) x++
      const hh = (x - x0 + 1) / 2
      for (let i = x0; i <= x; i++) {
        const n = y * w + i
        const tall = vh[n] ?? 0
        const r = Math.min(hh, tall)
        const o = hh < tall ? i - (x0 + x) / 2 : y - (vm[n] ?? 0)
        half[n] = Math.max(0.8, Math.min(cap, r * FAT) * Math.sqrt(Math.max(0, 1 - (o / (r + 0.5)) * (o / (r + 0.5)))))
      }
    }
    this.smooth(half)
    for (let y = 0; y < this.sail; y++) for (let x = this.sailX; x < w; x++) {
      const i = y * w + x
      if ((half[i] ?? -1) < 0) continue
      half[i] = Math.min(half[i] ?? 0, 1.6)
      away[i] = this.rows
      if (this.rows > 0) this.twin[i] = 1
    }
    if (this.diet === 'flyer') this.wings(half, away)
    else if (top < h) this.legs(half, away, top, cap)
    let deep = 0
    for (let n = 0; n < w * h; n++) if ((half[n] ?? -1) >= 0) deep = Math.max(deep, (half[n] ?? 0) + Math.abs(away[n] ?? 0))
    this.deep = deep
    this.half = half
    this.away = away
  }

  /** Sin escalones donde un tramo pasa de medirse a lo alto a medirse a lo largo. */
  private smooth(half: Float32Array): void {
    const { w, h } = this
    for (let pass = 0; pass < 2; pass++) for (const step of [1, w]) {
      const src = half.slice()
      for (let i = 0; i < w * h; i++) {
        if ((src[i] ?? -1) < 0) continue
        let sum = 0
        let n = 0
        for (let k = -4; k <= 4; k++) {
          const v = src[i + k * step] ?? -1
          if (v < 0) continue
          sum += v
          n++
        }
        half[i] = sum / n
      }
    }
  }

  /** Cada pata a su lado del cuerpo, alternadas de delante atrás. */
  private legs(half: Float32Array, away: Float32Array, top: number, cap: number): void {
    const { w, h } = this
    const seen = new Uint8Array(w * h)
    const found: { x: number; px: number[] }[] = []
    for (let s = top * w; s < w * h; s++) {
      if ((half[s] ?? -1) < 0 || seen[s] === 1) continue
      const px = [s]
      seen[s] = 1
      let sum = 0
      for (let q = 0; q < px.length; q++) {
        const n = px[q] ?? 0
        sum += n % w
        for (const m of [n - 1, n + 1, n - w, n + w]) {
          if (m < top * w || m >= w * h || seen[m] === 1 || (half[m] ?? -1) < 0) continue
          seen[m] = 1
          px.push(m)
        }
      }
      if (px.length > 12) found.push({ x: sum / px.length, px })
    }
    found.sort((a, b) => a.x - b.x)
    found.forEach((leg, i) => {
      let body = 0
      for (let y = Math.max(0, top - Math.round(h * 0.2)); y < top; y++) body = Math.max(body, half[y * w + Math.round(leg.x)] ?? 0)
      // Por fuera quedan a ras del costado, sin asomar.
      const side = Math.max(4, Math.min(cap, body) * 0.88)
      for (const n of leg.px) {
        half[n] = Math.min(half[n] ?? 0, side * 0.48)
        away[n] = Math.max(1.5, side - (half[n] ?? 0) - 0.5) * (i % 2 ? -1 : 1)
        if (found.length === 1) this.twin[n] = 1
      }
    })
  }

  /** Las alas se abren a los dos lados según se alejan del cuerpo. */
  private wings(half: Float32Array, away: Float32Array): void {
    const { w, h } = this
    // El cuerpo va a la altura del cuello: el centro del cuarto delantero.
    let sum = 0
    let n = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w * 0.42; x++) if ((half[y * w + x] ?? -1) >= 0) {
      sum += y
      n++
    }
    const axis = n > 0 ? sum / n : h / 2
    // Se abre lo que asoma por arriba o por abajo: lo que ocupe más es el ala, y lo otro, las patas.
    let up = 0
    for (let y = 0; y < h; y++) for (let x = Math.round(w * 0.3); x < w; x++) if ((half[y * w + x] ?? -1) >= 0) up += y < axis - 5 ? 1 : y > axis + 5 ? -1 : 0
    for (let y = 0; y < h; y++) for (let x = Math.round(w * 0.3); x < w; x++) {
      const i = y * w + x
      const o = (up > 0 ? axis - y : y - axis) - 5
      if ((half[i] ?? -1) < 0 || o <= 0) continue
      half[i] = 2.4
      this.twin[i] = 1
      away[i] = o * WING
    }
  }

  private project(phi: number): HTMLCanvasElement {
    if (!this.half) this.shape()
    const { w, h, data, deep } = this
    const half = this.half ?? new Float32Array(0)
    const away = this.away ?? half
    const c = Math.cos(phi)
    const n = Math.sin(phi)
    const mid = w / 2
    const reach = mid * n + deep * c + 1
    // Primera y última columna con dibujo de cada fila: fuera de ahí no hay nada que buscar.
    const from = new Int16Array(h).fill(w)
    const to = new Int16Array(h).fill(-1)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((half[y * w + x] ?? -1) >= 0) {
      from[y] = Math.min(from[y] ?? w, x)
      to[y] = x
    }
    const out = createCanvas(w, h)
    const g = ctx2d(out)
    const img = g.createImageData(w, h)
    const d = img.data
    for (let y = 0; y < h; y++) for (let sx = 0; sx < w; sx++) {
      const X = sx + 0.5 - mid
      const x0 = from[y] ?? w
      const x1 = to[y] ?? -1
      if (x1 < x0) continue
      let near = Math.min(reach, (X * c + mid - x0) / n)
      let far = Math.max(-reach, (X * c + mid - x1 - 1) / n)
      if (c > 0.01) {
        near = Math.min(near, (deep - X * n) / c)
        far = Math.max(far, (-deep - X * n) / c)
      }
      for (let D = near; D >= far; D -= 0.8) {
        const z = X * n + D * c
        const x = Math.floor(X * c - D * n + mid)
        if (x < x0 || x > x1) continue
        const m = y * w + x
        const t = half[m] ?? -1
        if (t < 0) continue
        const a = away[m] ?? 0
        if (Math.abs((this.twin[m] === 1 ? Math.abs(z) : z) - a) > t) continue
        const o = (y * w + sx) * 4
        const s = m * 4
        // El costado de atrás queda un poco en sombra.
        const l = 1 - 0.18 * n * Math.max(0, Math.min(1, -z / (t + Math.abs(a) + 1)))
        d[o] = (data[s] ?? 0) * l
        d[o + 1] = (data[s + 1] ?? 0) * l
        d[o + 2] = (data[s + 2] ?? 0) * l
        d[o + 3] = 255
        break
      }
    }
    this.outline(d)
    g.putImageData(img, 0, 0)
    return out
  }

  /** Contorno por dentro del borde, como el del dibujo de perfil. */
  private outline(d: Uint8ClampedArray): void {
    const { w, h } = this
    const edge: number[] = []
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if ((d[i + 3] ?? 0) === 0) continue
      if (x === 0 || x === w - 1 || y === 0 || (d[i - 1] ?? 0) === 0 || (d[i + 7] ?? 0) === 0 || (d[i - w * 4 + 3] ?? 0) === 0 || (y < h - 1 && (d[i + w * 4 + 3] ?? 0) === 0)) edge.push(i)
    }
    for (const i of edge) {
      d[i] = (d[i] ?? 0) * 0.34 + 10
      d[i + 1] = (d[i + 1] ?? 0) * 0.34 + 9
      d[i + 2] = (d[i + 2] ?? 0) * 0.4 + 14
    }
  }
}
