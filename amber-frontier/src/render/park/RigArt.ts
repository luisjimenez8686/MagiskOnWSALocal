import { AMBER, ball, bar, cable, DARK_STEEL, LIT, OAK, PINE, post, STEEL, WHITE } from '../art/build'
import { bayer, Painter, ramp, rgb, tone } from '../art/Painter'
import { hash } from '../sprites/dino/Raster'

/**
 * (L5·24) Arte de las herramientas de contención, a la escala del primer plano (35 px/m): la red de los voladores, la
 * boya de los nadadores, la barrera de los grandes terópodos y el cebo de los demás. Se hornea la primera vez que sale.
 */
const ROPE = ramp('#f1e3bd', 0.9, '#7a5f45', '#fffdf0')
const LEAD = ramp('#64748b')
const TEAL = ramp('#1fa39a', 1, '#0b3b4a', '#c9fff2')
const FERN = ramp('#5fae3c', 1, '#1f4a2c', '#d9f58a')
const FRUIT = ramp('#ef6a4a', 1, '#7a1f2c', '#ffd9a0')
const FISH = ramp('#7fa9c4', 1, '#2b4664', '#f2fbff')
const MEAT = ramp('#d8574f', 1, '#6b1a2c', '#ffc9b0')

// ---------------------------------------------------------------- red aérea

/** Lo que sobresalen las estacas a cada lado de la red. */
export const NET_SIDE = 20
/**
 * Red ya caída sobre un volador: malla en cúpula de `w` × `h`, plomos en el borde y, desde las esquinas, cuatro cabos
 * tirantes hasta estacas clavadas `drop` px más abajo (el suelo).
 */
export function netArt(w: number, h: number, drop: number): HTMLCanvasElement {
  const p = new Painter(w + NET_SIDE * 2, h + drop + 6)
  const cx = NET_SIDE + w / 2
  const half = w / 2
  const roof = h * 0.62
  const top = (u: number): number => 2 + roof * (1 - Math.sqrt(Math.max(0, 1 - u * u)))
  const hem = (u: number): number => h - 3 - Math.abs(Math.sin((u + 1) * Math.PI * 2.5)) * 5 - u * u * h * 0.1
  // Cabos y estacas, por detrás de la malla.
  for (const [a, b] of [[-0.97, -half - 13], [-0.6, -half * 0.55], [0.6, half * 0.55], [0.97, half + 13]] as const) {
    const x0 = cx + a * half
    const x1 = cx + b
    const y1 = h + drop
    cable(p, x0 + 1, hem(a) + 1, x1 + 1, y1 + 1, 0, rgb('#1f2937'), 0.45)
    cable(p, x0, hem(a), x1, y1, 0, tone(ROPE, 0.45))
    p.begin()
    p.rect(x1 - 1, y1 - 5, 3, 9, tone(LEAD, 0.5))
    p.rect(x1 - 2, y1 - 6, 5, 2, tone(LEAD, 0.9))
    p.end({ ink: 0.6, shadow: 0 })
  }
  const mesh = (dx: number, dy: number, dark: boolean): void => {
    for (let x = 0; x <= w; x++) {
      const u = (x - half) / half
      if (Math.abs(u) > 1) continue
      const y0 = top(u)
      const y1 = hem(u)
      // La malla se aprieta hacia los costados, como sobre un cuerpo.
      const s = Math.asin(u) * half * 0.72
      for (let y = Math.floor(y0); y <= y1; y++) {
        const edge = y - y0 < 1.2 || y1 - y < 1.2 || Math.abs(u) > 0.985
        const v = y - y0 * 0.55
        const a = Math.abs(((s + v) % 9 + 9) % 9)
        const b = Math.abs(((s - v) % 9 + 9) % 9)
        if (!edge && a >= 1 && b >= 1) continue
        const knot = a < 1 && b < 1
        if (dark) p.put(x + NET_SIDE + dx, y + dy, rgb('#111827'), 0.4)
        else p.put(x + NET_SIDE, y, tone(ROPE, (edge ? 0.7 : knot ? 1 : 0.35) - u * 0.35 - (y / h) * 0.25), edge ? 1 : 0.92)
      }
    }
  }
  mesh(1, 1, true)
  mesh(0, 0, false)
  for (let i = 0; i <= 10; i++) {
    const u = -1 + i / 5
    ball(p, cx + u * half, hem(u) + 1, 1.7, 1.7, LEAD, { end: { ink: 0.6, shadow: 0 } })
  }
  return p.canvas()
}

// ---------------------------------------------------------------- boya sónica

export const SONIC_W = 34
export const SONIC_H = 40
/** Línea de flotación dentro del lienzo. */
export const SONIC_LINE = 30
/** La boya (1 m): flotador turquesa y blanco, panel solar, dos bocinas y su lámpara. */
export function sonicBuoy(lit: boolean): HTMLCanvasElement {
  const p = new Painter(SONIC_W, SONIC_H)
  bar(p, 11, 26, 14, 12, 2, STEEL)
  bar(p, 23, 26, 20, 12, 2, STEEL)
  for (const s of [-1, 1]) {
    p.begin()
    for (let i = 0; i < 6; i++) p.rect(17 + s * (4 + i) - (s < 0 ? 0 : 0), 17 - i * 0.6, 1, 4 + i * 1.3, tone(AMBER, 0.6 - i * 0.14))
    p.end({ ink: 0.6, shadow: 0 })
  }
  p.begin()
  p.area(10, 9, 25, 14, (x, y) => tone(ramp('#2563eb'), x % 5 === 0 || y === 11 ? 0.9 : 0.1 - (y - 9) * 0.1))
  p.end({ ink: 0.62, shadow: 0 })
  ball(p, 17, 5, 2.6, 3, lit ? ramp('#5eead4', 1, '#0f766e', '#ffffff') : TEAL, { gloss: 1, end: { ink: 0.6, shadow: 0 } })
  ball(p, 17, 30, 14, 7, TEAL, { color: (_x, y) => (y > 27 && y < 32 ? WHITE : null), end: { ink: 0.62, shadow: 0 } })
  for (const x of [7, 26]) p.rect(x, 29, 2, 2, tone(DARK_STEEL, -0.4))
  return p.canvas()
}

export const PROBE_W = 20
export const PROBE_H = 46
/** Centro del emisor dentro del lienzo. */
export const PROBE_Y = 36
/** Lo que cuelga bajo la boya: el cable y el emisor, con su anillo encendido cuando canta. */
export function sonicProbe(f: number): HTMLCanvasElement {
  const p = new Painter(PROBE_W, PROBE_H)
  cable(p, 10, 0, 10, 28, 0, tone(DARK_STEEL, 0.5))
  for (let y = 4; y < 26; y += 7) p.rect(9, y, 3, 2, tone(AMBER, 0.5))
  p.begin()
  p.rect(7, 27, 7, 3, tone(STEEL, 0.6))
  p.end({ ink: 0.6, shadow: 0 })
  ball(p, 10, PROBE_Y, 7, 7, DARK_STEEL, { gloss: 0.6, end: { ink: 0.62, shadow: 0 } })
  const c = ramp('#22d3ee', 1, '#0e7490', '#f0fdff')
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2
    const on = f > 0 && (f === 3 || (i + f * 9) % 26 < 13)
    p.put(10 + Math.cos(a) * 4.2, PROBE_Y + Math.sin(a) * 4.2, tone(c, on ? 0.95 : -0.5), 1)
  }
  p.rect(9, PROBE_Y - 1, 3, 3, tone(c, f > 0 ? 1 : -0.2))
  return p.canvas()
}

// ---------------------------------------------------------------- barrera cinética

export const WALL_W = 46
export const WALL_H = 92
/** Frente (hacia el animal) del poste cercano dentro del lienzo. */
export const WALL_X = 31
/** Fotogramas: 0–3 la malla de luz, 4–6 el golpe que la recorre, 7 apagada. */
export const WALL_OFF = 7
/**
 * Dos postes a los dos bordes del paseo y, entre ellos, una pared de luz ámbar en hexágonos: se ve casi de canto, así
 * que el poste del fondo queda más arriba y a la izquierda.
 */
export function wallArt(f: number): HTMLCanvasElement {
  const p = new Painter(WALL_W, WALL_H)
  const near = { x: 31, y0: 8, y1: 90 }
  const far = { x: 11, y0: 5, y1: 78 }
  const pole = (x: number, y0: number, y1: number, w: number): void => {
    post(p, x, y0 + 5, y1, w, DARK_STEEL, { bands: 14, cap: true })
    for (let y = y0 + 14; y < y1 - 10; y += 14) p.rect(x - 1, y, 2, 6, tone(AMBER, f === WALL_OFF ? -0.6 : 0.9))
    ball(p, x, y0 + 3, w * 0.55, 3, f === WALL_OFF ? ramp('#ef4444') : ramp('#fbbf24', 1, '#9a4a12', '#ffffff'), { gloss: 1, end: { ink: 0.6, shadow: 0 } })
    p.begin()
    p.rect(x - w, y1 - 4, w * 2 + 1, 4, tone(STEEL, 0.1))
    p.rect(x - w, y1 - 4, w * 2 + 1, 1, tone(STEEL, 0.8))
    p.end({ ink: 0.62, shadow: 0 })
  }
  pole(far.x, far.y0, far.y1, 5)
  if (f !== WALL_OFF) {
    const c = ramp('#fbbf24', 1, '#c2570c', '#fffdf0')
    const hit = f >= 4 ? f - 3 : 0
    for (let x = far.x + 3; x < near.x - 2; x++) {
      const k = (x - far.x) / (near.x - far.x)
      const y0 = far.y0 + 8 + (near.y0 - far.y0) * k
      const y1 = far.y1 - 6 + (near.y1 - far.y1) * k
      for (let y = Math.round(y0); y < y1; y++) {
        const v = (y - y0) / (y1 - y0)
        // Celdas más estrechas que altas, como hexágonos vistos de lado.
        const col = Math.floor((x - far.x) / 5)
        const cy = (y - y0 + (col % 2) * 4.5) % 9
        const line = (x - far.x) % 5 === 0 || cy < 1
        const edge = y - y0 < 1 || y1 - y < 1.5
        const wave = Math.max(0, 1 - Math.abs(((v * 3 + f * 0.25) % 1) - 0.5) * 5)
        const d = hit > 0 ? Math.abs(Math.hypot((x - 21) * 1.9, y - 44) - hit * 12) : 99
        const ring = Math.max(0, 1 - d / 5)
        const a = edge ? 0.95 : (line ? 0.8 : 0.42) + wave * 0.16 + ring * 0.6
        if (!line && !edge && ring < 0.2 && a < 0.46 + bayer(x, y) * 0.1) p.put(x, y, tone(c, -0.1), 0.42)
        else p.put(x, y, tone(c, edge ? 1 : line ? 0.55 + wave * 0.4 + ring : 0.1 + wave * 0.5 + ring), Math.min(1, a))
      }
    }
  }
  pole(near.x, near.y0, near.y1, 6)
  return p.canvas()
}

// ---------------------------------------------------------------- cebo de calma

export const LURE_W = 62
export const LURE_H = 34
/** El cebo (1,6 m) en tres raciones, de lleno (0) a casi vacío (2): helecho y fruta en su cesta, o pescado y carne en bandeja. */
export function lureArt(meat: boolean, f: number): HTMLCanvasElement {
  const p = new Painter(LURE_W, LURE_H)
  const left = f === 0 ? 1 : f === 1 ? 0.62 : 0.24
  const base = LURE_H - 4
  if (meat) {
    for (let i = 0; i < Math.round(6 * left); i++) {
      const x = 13 + ((i * 17) % 38)
      const y = base - 9 - (i % 3) * 3 * left
      if (i % 3 === 1) {
        // Un jamón con su hueso.
        bar(p, x + 6, y - 1, x + 12, y - 5, 2.4, WHITE)
        ball(p, x + 12.5, y - 5.5, 1.8, 1.8, WHITE, { end: { ink: 0.55, shadow: 0 } })
        ball(p, x, y, 7, 5, MEAT, { gloss: 0.7, end: { ink: 0.6, shadow: 0.15 } })
        continue
      }
      const s = i % 2 ? 1 : -1
      ball(p, x, y, 8, 3.4, FISH, { gloss: 1, end: { ink: 0.6, shadow: 0.15 } })
      p.begin()
      for (let k = 0; k < 4; k++) p.rect(x + s * (8 + k) - (s < 0 ? 0 : 0), y - k, 1, 1 + k * 2, tone(FISH, 0.2 - k * 0.1))
      p.end({ ink: 0.55, shadow: 0 })
      p.rect(x - s * 6, y - 1, 1, 1, rgb('#0b1220'))
    }
    p.begin()
    p.area(5, base - 6, LURE_W - 5, base + 1, (x, y) => {
      const slope = (y - (base - 6)) * 0.7
      if (x < 5 + slope || x > LURE_W - 6 - slope) return null
      return tone(STEEL, 0.75 - (y - base + 6) * 0.2 - (x > LURE_W - 16 ? 0.3 : 0))
    })
    p.end({ ink: 0.62, shadow: 0.2 })
    p.rect(26, base - 4, 10, 2, tone(AMBER, 0.7))
    return p.canvas()
  }
  // Un montón de frondes que cae por los lados.
  const n = Math.round(26 * left)
  for (let i = 0; i < n; i++) {
    const u = hash(i, 1, 5) * 2 - 1
    const x = LURE_W / 2 + u * 21
    const h = (7 + hash(i, 2, 5) * 10) * (0.45 + left * 0.55) * (1 - Math.abs(u) * 0.35)
    const lean = u * 9 + (hash(i, 3, 5) - 0.5) * 7
    p.begin()
    for (let k = 0; k < h; k++) {
      const v = k / h
      const px = x + lean * v * v
      const py = base - 9 - k + v * v * 5
      const wide = Math.sin(v * Math.PI) * 3
      p.rect(px - wide, py, wide * 2 + 1, 1, tone(FERN, 0.7 - v * 0.2 - Math.abs(u) * 0.5 - (k % 2) * 0.5))
    }
    p.end({ ink: 0.5, shadow: 0 })
  }
  for (let i = 0; i < Math.round(7 * left); i++) ball(p, 14 + ((i * 13) % 35), base - 10 - (i % 3) * 2, 2.8, 2.8, i % 3 === 0 ? ramp('#f4b43a') : FRUIT, { gloss: 1, end: { ink: 0.6, shadow: 0 } })
  // Cesta de listones con dos asas.
  p.begin()
  p.area(6, base - 10, LURE_W - 6, base + 1, (x, y) => {
    const slope = (y - (base - 10)) * 0.5
    if (x < 6 + slope || x > LURE_W - 7 - slope) return null
    const row = Math.floor((y - base + 10) / 4)
    const weave = (x + row * 4) % 8 < 4
    return tone(weave ? PINE : OAK, 0.6 - ((y - base + 10) % 4) * 0.28 - (x > LURE_W - 18 ? 0.35 : 0))
  })
  p.end({ ink: 0.62, shadow: 0.2 })
  p.rect(6, base - 10, LURE_W - 12, 1, tone(LIT, 0.2))
  return p.canvas()
}
