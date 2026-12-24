import { bayer, clamp, mix, Painter, ramp, rgb, tone, type RGB } from './art/Painter'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/** Láminas del clima: se hornean la primera vez que sale cada fenómeno y encajan en bucle por los lados. */
export const VEIL_W = 384

/** Lámina translúcida a partir de una función de opacidad (0–1) y color por píxel. */
export function sheet(w: number, h: number, fn: (x: number, y: number, p: Painter) => readonly [RGB, number] | null): HTMLCanvasElement {
  const c = createCanvas(w, h)
  const g = ctx2d(c)
  const p = new Painter(w, 1, true)
  const d = g.createImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = fn(x, y, p)
    if (!v) continue
    const i = (y * w + x) * 4
    d.data[i] = v[0][0]
    d.data[i + 1] = v[0][1]
    d.data[i + 2] = v[0][2]
    d.data[i + 3] = clamp(v[1], 0, 1) * 255
  }
  g.putImageData(d, 0, 0)
  return c
}

/** Opacidad en escalones tramados: el velo conserva el grano de píxel en vez de un degradado liso. */
export const step = (a: number, x: number, y: number, n = 6): number => Math.floor(clamp(a, 0, 1) * n + bayer(x, y)) / n

/** Banco de niebla: jirones con panza en sombra y borde superior deshilachado. */
export function fogSheet(seed: number, h: number): HTMLCanvasElement {
  const lit = rgb('#f6fafe')
  const low = rgb('#b6c6da')
  return sheet(VEIL_W, h, (x, y, p) => {
    const t = y / h
    const body = Math.sin(Math.min(1, t * 1.25) * Math.PI)
    const n = p.fbm(x, y * 2.6, 64, seed)
    const a = (n - 0.42) * 2.6 * body
    return a <= 0.02 ? null : [mix(lit, low, clamp(t * 1.1 - (n - 0.5), 0, 1)), step(a, x, y) * 0.5]
  })
}

/** Muralla de polvo: volutas que ruedan, con cresta iluminada y base densa. */
export function dustSheet(seed: number, h: number, deep: boolean): HTMLCanvasElement {
  const r = deep ? ramp('#b87a3e', 0.8, '#6a3a2c', '#f0c078') : ramp('#e8b468', 0.8, '#a86a3a', '#fff0c0')
  return sheet(VEIL_W, h, (x, y, p) => {
    const n = p.fbm(x, y * 1.5, 48, seed)
    const up = p.fbm(x + 3, y * 1.5 + 4, 48, seed)
    const t = y / h
    const a = (n - 0.46 + t * 0.16) * 3 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) * Math.min(1, (1 - t) * 4)
    return a <= 0.03 ? null : [tone(r, (n - up) * 7 + 0.1 - t * 0.4), step(a, x, y) * (deep ? 0.62 : 0.5)]
  })
}

/** Cinta de polvo mineral violeta con hebras. */
export function mineralSheet(seed: number, h: number): HTMLCanvasElement {
  const r = ramp(seed % 2 ? '#c48af0' : '#f0a0e8', 0.8, '#5a3a9a', '#fff0ff')
  return sheet(VEIL_W, h, (x, y, p) => {
    const cy = h * (0.5 + (p.noise(x, 3, 96, seed) - 0.5) * 0.7)
    const half = 4 + p.noise(x, 9, 48, seed) * h * 0.22
    const d = 1 - Math.abs(y - cy) / half
    if (d <= 0) return null
    const strand = p.noise(x * 0.4, y * 3, 12, seed + 4)
    return [tone(r, strand * 1.6 - 0.6), step(d * (0.35 + strand * 0.8), x, y) * 0.55]
  })
}

/** Cortina de aurora: rayos verticales que nacen de un pliegue y se apagan hacia arriba, verde abajo y violeta en la punta. */
export function auroraSheet(seed: number, h: number): HTMLCanvasElement {
  const low = rgb(seed % 2 ? '#5affb0' : '#8affc8')
  const mid = rgb(seed % 2 ? '#38d8c8' : '#4ab8f0')
  const top = rgb(seed % 2 ? '#a070ff' : '#f080d8')
  return sheet(VEIL_W, h, (x, y, p) => {
    const foot = h - 4 - p.noise(x, 5, 96, seed) * h * 0.42 - p.noise(x, 2, 32, seed) * 5
    const ray = 0.35 + p.noise(x, 8, 5, seed) * 0.75
    const len = foot * (0.55 + p.noise(x, 4, 16, seed) * 0.45)
    const t = (foot - y) / len
    if (t < -0.06 || t > 1) return null
    const a = t < 0 ? 0.5 : (1 - t) ** 1.5 * ray
    return [t < 0.4 ? mix(low, mid, clamp(t / 0.4, 0, 1)) : mix(mid, top, (t - 0.4) / 0.6), step(a, x, y, 9) * 0.62]
  })
}

/** Rayo ramificado (L4·45): tronco quebrado que se bifurca en ramas y ramitas, cada vez más finas. */
export const BOLT_W = 170
export const BOLT_H = 100
/** Capas de cada rayo: la guía tenue que baja, la descarga con todas sus ramas y el tronco que se apaga. */
export interface BoltArt {
  readonly leader: HTMLCanvasElement
  readonly stroke: HTMLCanvasElement
  readonly ember: HTMLCanvasElement
}
export function boltArt(k: number): BoltArt {
  const H = BOLT_H
  // Primero el trazado; luego se pinta tres veces, así las tres capas coinciden píxel a píxel.
  const seg: { x0: number; y0: number; x1: number; y1: number; w: number }[] = []
  const n = new Painter(BOLT_W, 1)
  const go = (x: number, y: number, to: number, w: number, lean: number, seed: number): void => {
    let cx = x
    let bend = 0
    for (let i = 0; y < to; i++) {
      // Zigzag con memoria: cada tramo compensa parte del anterior, como un rayo de verdad.
      const r = (n.noise(i * 1.7, seed, 1, k) - 0.5) * 2
      bend = r * (w > 1.5 ? 8 : 6) - bend * 0.35
      const nx = cx + lean * (w > 1.5 ? 1.2 : 4.4) + bend
      const ny = Math.min(to, y + 3 + n.noise(i, seed + 3, 1, k) * (w > 1.5 ? 6 : 4))
      seg.push({ x0: cx, y0: y, x1: nx, y1: ny, w })
      if (w > 0.8 && i > 0 && n.noise(i, seed + 7, 1, k) > (w > 1.5 ? 0.42 : 0.6)) {
        const side = n.noise(i, seed + 1, 1, k) > 0.5 ? 1 : -1
        go(nx, ny, Math.min(H - 6, ny + (w > 1.5 ? 20 + n.noise(i, 5, 1, k) * 26 : 9)), w > 1.5 ? 1 : 0.6, side, seed + i * 3 + 11)
      }
      cx = nx
      y = ny
    }
  }
  go(BOLT_W / 2, 0, H, 2, (n.noise(k, 9, 1, k) - 0.5) * 2, 5)
  const paint = (fn: (p: Painter) => void): HTMLCanvasElement => {
    const p = new Painter(BOLT_W, H)
    fn(p)
    return p.canvas()
  }
  const halo = rgb('#7f74ff')
  const cool = rgb('#c3caff')
  const core = rgb('#ffffff')
  return {
    leader: paint((p) => {
      for (const s of seg) p.line(s.x0, s.y0, s.x1, s.y1, 1, cool, s.w > 1.5 ? 0.62 : 0.36)
    }),
    stroke: paint((p) => {
      for (const s of seg) p.line(s.x0, s.y0, s.x1, s.y1, s.w * 2 + 5, halo, 0.1 + s.w * 0.05)
      for (const s of seg) p.line(s.x0, s.y0, s.x1, s.y1, s.w + 2, cool, 0.32 + s.w * 0.14)
      for (const s of seg) p.line(s.x0, s.y0, s.x1, s.y1, s.w > 1.5 ? 2 : 1, core, s.w >= 1 ? 1 : 0.7)
      // Donde toca tierra, una flor de luz.
      const e = seg.reduce((a, b) => (b.y1 >= a.y1 && b.w > 1.5 ? b : a))
      p.glow(e.x1, H - 3, 24, 10, cool, 0.7, true)
      p.glow(e.x1, H - 2, 9, 5, core, 0.9, true)
    }),
    ember: paint((p) => {
      for (const s of seg) if (s.w > 1.5) {
        p.line(s.x0, s.y0, s.x1, s.y1, 3, halo, 0.26)
        p.line(s.x0, s.y0, s.x1, s.y1, 1, rgb('#b9a8ff'), 0.75)
      }
    }),
  }
}

/** Resplandor de un relámpago en la panza de las nubes: óvalo tramado, en px de pantalla ya fundidos con el cielo. */
export const GLOW_W = 260
export const GLOW_H = 96
export function cloudGlow(): HTMLCanvasElement {
  const c = rgb('#d8dcff')
  const hot = rgb('#ffffff')
  return sheet(GLOW_W, GLOW_H, (x, y, p) => {
    const d = Math.hypot((x - GLOW_W / 2) / (GLOW_W / 2), (y - 22) / (y < 22 ? 26 : 70))
    if (d >= 1) return null
    // Las volutas lo recortan: brilla por dentro de la nube.
    const puff = 0.55 + p.fbm(x, y * 1.8, 26, 6) * 0.9
    return [d < 0.3 ? hot : c, step((1 - d) ** 1.5 * puff, x, y, 9) * 0.62]
  })
}

/** Techo de nubarrones: vientre abultado y oscuro con el filo inferior deshilachado. */
export function stormDeck(seed: number, h: number): HTMLCanvasElement {
  const r = ramp('#59657c', 0.9, '#262b42', '#9fb0c8')
  return sheet(VEIL_W, h, (x, y, p) => {
    const belly = h * (0.42 + p.fbm(x, 3, 96, seed) * 0.62) + (p.noise(x, 7, 14, seed) - 0.5) * 7
    const t = y / belly
    if (t > 1) return null
    const n = p.fbm(x, y * 1.7, 40, seed + 2)
    const up = p.fbm(x + 3, y * 1.7 + 5, 40, seed + 2)
    return [tone(r, (n - up) * 6 - t * 0.55 + 0.12), step(Math.min(1, (1 - t) * 3.2) * (0.6 + n * 0.5), x, y) * 0.66]
  })
}

/** Arena que corre a ras de suelo en culebras: hebras largas y finas que se juntan y se separan. */
export function sandStream(seed: number, h: number): HTMLCanvasElement {
  const r = ramp('#ffe6b4', 0.7, '#c98a4c', '#fffaf0')
  return sheet(VEIL_W, h, (x, y, p) => {
    const w = p.noise(x, 5, 64, seed) * 7
    const strand = p.noise(x * 0.5, (y + w) * 9, 24, seed)
    const near = 1 - Math.abs(y / h - 0.6) * 1.5
    const a = (strand - 0.44) * 5 * near * (0.3 + p.noise(x, 2, 48, seed + 5) * 1.2)
    return a <= 0.05 ? null : [tone(r, strand * 1.8 - 0.8), step(a, x, y, 5) * 0.92]
  })
}

/** Mota de polvo dorado al trasluz, en tres tamaños (celdas de 15 px). */
export const MOTE = 15
export function goldMotes(): HTMLCanvasElement {
  const p = new Painter(MOTE * 3, MOTE)
  const c = MOTE >> 1
  for (let i = 0; i < 3; i++) {
    const x = i * MOTE + c
    p.glow(x, c, 3 + i * 2, 3 + i * 2, rgb('#ffb648'), 0.55 + i * 0.05, true)
    if (i > 0) p.rect(x - 1, c, 3, 1, rgb('#ffe29a'), 0.8)
    if (i > 0) p.rect(x, c - 1, 1, 3, rgb('#ffe29a'), 0.8)
    if (i > 1) p.rect(x - 1, c - 1, 3, 3, rgb('#ffeebc'), 0.6)
    p.rect(x, c, 1, 1, rgb('#fffbe8'))
  }
  return p.canvas()
}

/** Disco del eclipse con su corona de hebras; de noche, luna cobriza con mares. */
export const ECLIPSE = 78
export function eclipseArt(night: boolean): HTMLCanvasElement {
  const c = ECLIPSE / 2
  const R = 13
  const moon = ramp('#c2512c', 1, '#4a1424', '#ffb070')
  const gold = ramp('#ffe08a', 0.7, '#ff9a4a', '#ffffff')
  return sheet(ECLIPSE, ECLIPSE, (x, y, p) => {
    const dx = x - c + 0.5
    const dy = y - c + 0.5
    const d = Math.hypot(dx, dy)
    if (d < R) {
      if (!night) return [d > R - 1.6 && dx + dy < -9 ? rgb('#3a2a5a') : rgb('#0b0a1c'), 1]
      const crater = p.fbm(x + 9, y * 2 + 5, 9, 3)
      return [tone(moon, -(dx + dy) / R * 0.5 + (crater - 0.5) * 2.2 + 0.1), 1]
    }
    // Hebras de la corona: largas en el ecuador, cortas en los polos.
    const a = Math.atan2(dy, dx)
    const ray = Math.abs(Math.sin(a * 9 + Math.sin(a * 4) * 1.6)) * 0.55 + Math.abs(Math.sin(a * 23)) * 0.25
    const reach = R + 5 + (night ? 6 : 17) * (0.35 + Math.abs(Math.cos(a)) * 0.65) * (0.45 + ray)
    const t = (d - R) / (reach - R)
    if (t > 1) return d < c ? [rgb(night ? '#f0704a' : '#ffd890'), step(1 - d / c, x, y, 8) * 0.22] : null
    return [night ? mix(rgb('#ff9a5a'), rgb('#a03a3a'), t) : tone(gold, 0.9 - t * 1.6), step((1 - t) ** 1.3, x, y, 8) * (night ? 0.55 : 0.95)]
  })
}

/** Haz de linterna: cono de luz tramado que se abre y se apaga. */
export function torchBeam(c: string): HTMLCanvasElement {
  const col = rgb(c)
  return sheet(96, 44, (x, y) => {
    const t = x / 96
    const half = 3 + t * 19
    const d = Math.abs(y - 18 - t * 5) / half
    return d > 1 ? null : [col, step((1 - t) ** 1.4 * (1 - d * d), x, y, 8) * 0.42]
  })
}

