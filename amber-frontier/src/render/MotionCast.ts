import type { Motion } from './Motion'
import { Painter, ramp, rgb, tone, type Ramp } from './art/Painter'
import { ball } from './art/build'
import { hash } from './sprites/dino/Raster'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * Elenco menudo del paisaje: bichos (mariposas, libélulas, medusas, amonites, cangrejos), rodadoras y los
 * aparatos en marcha (ventilador, anemómetro, veleta, baliza, monitores, doble hélice, rotor) y las crías. Igual que el
 * resto de `Motion`: salen de fórmulas del tiempo y no reservan memoria por fotograma.
 */
export type CastKind =
  | 'flit' | 'moth' | 'dragonfly' | 'jelly' | 'ammonite' | 'crab' | 'tumble' | 'eyes' | 'hatch' | 'fan' | 'cups' | 'vane' | 'beacon' | 'zap'
  | 'helix' | 'scope' | 'chick' | 'rotor' | 'ride' | 'drone' | 'ship' | 'sheave'

const TAU = Math.PI * 2
const INK = '#1f1a2b'

const baked = new WeakMap<Motion, HTMLCanvasElement>()
/** Tira de fotogramas de una pieza: se pinta la primera vez que sale. */
function strip(m: Motion, w: number, h: number, n: number, paint: (p: Painter, i: number) => void): HTMLCanvasElement {
  let c = baked.get(m)
  if (!c) {
    c = createCanvas(w * n, h)
    const g = ctx2d(c)
    for (let i = 0; i < n; i++) {
      const p = new Painter(w, h)
      paint(p, i)
      p.stamp(g, i * w, 0)
    }
    baked.set(m, c)
  }
  return c
}

/** Rampa que nunca brilla más que la hora del día: el color de la pieza ya viene teñido por la fase. */
function dim(c: string, cool: string): Ramp {
  const [r, g, b] = rgb(c)
  return ramp(c, 1, cool, [Math.min(255, r * 1.8 + 12), Math.min(255, g * 1.8 + 12), Math.min(255, b * 1.7 + 14)])
}

const AMMONITE = 24
/** Amonites de unos 60 cm de concha: concha en espiral con costillas y brazos recogidos detrás. */
function ammonite(m: Motion): HTMLCanvasElement {
  return strip(m, AMMONITE + 8, AMMONITE, 4, (p, i) => {
    const shell = dim(m.c, '#3a1f3e')
    const flesh = dim(m.c2, '#3a1a3a')
    p.begin()
    for (let k = 0; k < 6; k++) for (let j = 0; j < 9; j++) p.put(19 + j, 12 + k * 1.3 - 1 + Math.sin(j * 0.6 + (i / 4) * TAU + k) * 1.3 + j * 0.15, tone(flesh, 0.5 - j * 0.09))
    p.end({ ink: 0.35, shadow: 0 })
    ball(p, 11, 11, 9.5, 9.5, shell, {
      gloss: 0.5,
      tex: (x, y) => {
        const d = Math.hypot(x - 11, y - 11)
        const a = Math.atan2(y - 11, x - 11)
        const turn = (((d - (a / TAU) * 3.6) % 3.6) + 3.6) % 3.6
        return (turn < 0.9 ? -1 : 0.1) + (Math.floor(((a + Math.PI) / TAU) * 18) % 2 ? -0.25 : 0.15)
      },
    })
    p.rect(19, 13, 2, 2, flesh[6])
    p.put(20, 13, rgb(INK))
  })
}

const WEED = 17
/** Rodadora: maraña de ramas secas, en ocho giros. */
function tumbleweed(m: Motion): HTMLCanvasElement {
  return strip(m, WEED, WEED, 8, (p, i) => {
    const r = dim(m.c, m.c2)
    p.begin()
    for (let k = 0; k < 15; k++) {
      const a0 = hash(k, 3) * TAU + (i / 8) * TAU
      const rad = 3 + hash(k, 5) * 4.6
      for (let q = 0; q < 1; q += 0.07) {
        const a = a0 + q * (1.6 + hash(k, 7) * 1.4)
        const d = rad + Math.sin(q * 6 + k) * 1.1
        p.put(8 + Math.cos(a) * d, 8 + Math.sin(a) * d, tone(r, 0.2 - Math.sin(a) * 0.8 + (hash(k, 9) - 0.5) * 0.7))
      }
    }
    p.end({ ink: 0.4, shadow: 0 })
  })
}

const CRAB_W = 17
const CRAB = [
  ['.kk...........kk.', 'kok...........kok', '.kk..o.....o..kk.', '..ko.k.....k.ok..', '...kkoooooookk...', '...koohhhhhook...', '..koooooooooook..', '..k.kdddddddk.k..', '.k..k..k.k..k..k.', '.k.k...k.k...k.k.'],
  ['kk.............kk', 'kok...........kok', '.kk..o.....o..kk.', '..ko.k.....k.ok..', '...kkoooooookk...', '...koohhhhhook...', '..koooooooooook..', '..k.kdddddddk.k..', '..k.k.k...k.k.k..', '...k.k.....k.k...'],
] as const
function crab(m: Motion): HTMLCanvasElement {
  return strip(m, CRAB_W, 10, 2, (p, i) => {
    const r = dim(m.c, '#5a1424')
    ;(CRAB[i] ?? CRAB[0]).forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x]
        if (ch && ch !== '.') p.put(x, y, ch === 'k' ? tone(r, -1) : ch === 'h' ? tone(r, 0.8) : ch === 'd' ? tone(r, -0.5) : tone(r, 0.1))
      }
    })
  })
}

const CHICK = 22
/** Cría de medio metro, recién salida del cascarón: quieta, dos pasos y picoteando; luego, lo mismo hacia el otro lado. */
function chick(m: Motion): HTMLCanvasElement {
  return strip(m, CHICK, CHICK, 8, (p, i) => {
    const d = i < 4 ? 1 : -1
    const f = i % 4
    const r = dim(m.c, '#2a2a4a')
    const belly = dim(m.c2, '#6a4a5a')
    const X = (x: number): number => 10.5 + d * (x - 10)
    const peck = f === 3
    const by = f === 1 ? 12 : 13
    // Patas.
    p.begin()
    for (const [a, b] of (f === 1 ? [[8, 5], [11, 14]] : f === 2 ? [[8, 11], [11, 8]] : [[8, 8], [12, 12]]) as [number, number][]) {
      p.line(X(a), by + 3, X(b), 20, 2, tone(r, -0.4))
      p.rect(X(b) - (d > 0 ? 0 : 2), 20, 3, 1, tone(r, -0.5))
    }
    // Cola, cuerpo y cabeza grande.
    for (let k = 0; k < 7; k++) p.rect(X(5 - k * 0.8) - 1, by - 1 - k * (peck ? 0.9 : 0.5), 2, k < 4 ? 3 : 2, tone(r, 0.1 - k * 0.06))
    ball(p, X(9.5), by, 5.2, 4.4, r, { bare: true, color: (_x, y) => (y > by + 1 ? belly : null) })
    const hx = X(peck ? 16 : 14)
    const hy = peck ? 15 : by - 6
    p.line(X(12), by - 1, hx, hy + 1, 4, tone(r, 0.1))
    ball(p, hx, hy, 4.1, 3.9, r, { bare: true })
    ball(p, hx + d * 3.4, hy + 1.2, 2.7, 1.9, belly, { bare: true })
    p.end({ ink: 0.62, shadow: 0.1 })
    p.rect(hx + (d > 0 ? 0 : -1), hy - 2, 2, 3, rgb('#1d1016'))
    p.put(hx + (d > 0 ? 0 : -1), hy - 2, rgb('#ffffff'))
    p.put(X(9), by - 3, tone(r, -0.6))
    p.put(X(7), by - 2, tone(r, -0.6))
  })
}

const MOUNT_W = 13
const MOUNTS = [
  // Triceratops, cuello largo, tiranosaurio y estegosaurio, de perfil.
  ['.............', '.........k.k.', '........ka.a.', '...kkkkkkaak.', '..kaaaaaaaaak', '.kaaaaaaahaak', 'kaaaaaaaakkk.', '.kdaakdaak...', '..kak.kak....'],
  ['.........kkk.', '.........kaak', '.........kak.', '........kak..', '..kkkkkkaak..', '.kaaaaaaaak..', 'kaaahhhaak...', '.kdakkdak....', '..kk..kk.....'],
  ['........kkkk.', '.......kaaaak', '.......kaahkk', '..kkkkkaaak..', '.kaaaaaaak...', 'kkaaahhak....', '..kkdakk.....', '...kdak......', '...kakk......'],
  ['....k.k.k....', '...kykykyk...', '..kaaaaaaak..', '.kaaaaaaaaak.', 'kaaahhhhaaaak', '.kaaaaaaaakkk', '..kdakkdak...', '..kak.kak....', '.............'],
] as const
/** Monturas del tiovivo, en cuatro especies y dos sentidos. */
function mounts(m: Motion): HTMLCanvasElement {
  return strip(m, MOUNT_W, 9, 8, (p, i) => {
    const r = dim(['#5fae5a', '#4f8fd0', '#e0673c', '#e8a83a'][i % 4] ?? m.c, '#2a1a3e')
    ;(MOUNTS[i % 4] ?? MOUNTS[0]).forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x]
        if (!ch || ch === '.') continue
        p.put(i < 4 ? x : MOUNT_W - 1 - x, y, ch === 'k' ? tone(r, -1) : ch === 'h' ? tone(r, 0.8) : ch === 'd' ? tone(r, -0.5) : ch === 'y' ? rgb('#ffe08a') : tone(r, 0.1))
      }
    })
  })
}

const DRONE = [21, 17] as const
/** Dron de carga de 1,6 m con las palas en dos posiciones; `h` ≥ 0 = lleva la caja colgada. */
function drone(m: Motion): HTMLCanvasElement {
  return strip(m, DRONE[0], DRONE[1], 2, (p, i) => {
    const r = dim(m.c, '#1a2a4a')
    p.begin()
    p.rect(2, 4, 17, 1, tone(r, -0.5))
    p.area(6, 3, 15, 8, (x, y) => (Math.hypot((x - 10) / 4.6, (y - 5) / 2.6) < 1 ? tone(r, 0.55 - (y - 3) * 0.25 - (x - 10) * 0.05) : null))
    for (const x of [3, 17]) p.rect(x, 2, 1, 3, tone(r, 0.3))
    p.rect(9, 5, 3, 1, rgb('#8af0ff'))
    p.end({ ink: 0.62, shadow: 0 })
    for (const x of [3, 17]) {
      const w = i ? 2 : 3
      p.rect(x - w, 1, w * 2 + 1, 1, rgb('#eaf4fb'), i ? 0.55 : 0.85)
    }
    p.rect(10, 8, 1, 2, rgb('#3a3444'))
    p.begin()
    p.area(7, 10, 14, 16, (x, y) => tone(dim(m.c2, '#2a1a3e'), (y === 10 ? 0.7 : 0.15) - (x - 7) * 0.08 - ((x - 7) % 3 === 2 ? 0.45 : 0)))
    p.end({ ink: 0.6, shadow: 0.15 })
  })
}

const SHIP = [46, 18] as const
/** Barco de suministros visto de lejos: casco, puente y contenedores. */
function farShip(m: Motion): HTMLCanvasElement {
  return strip(m, SHIP[0], SHIP[1], 2, (p, i) => {
    const X = (x: number): number => (i ? SHIP[0] - 1 - x : x)
    const hull = dim(m.c, '#1a2a4a')
    p.begin()
    for (let y = 10; y < 16; y++) for (let x = 1 + (y - 10) * 0.5; x < 45 - (y - 10) * 1.1; x++) p.put(X(Math.floor(x)), y, tone(hull, y < 12 ? 0.7 : y > 13 ? -0.7 : 0.05))
    for (let y = 3; y < 10; y++) for (let x = 4; x < 13; x++) p.put(X(x), y, y === 5 && x % 2 ? rgb('#4a7a9a') : tone(dim('#f0ece0', '#5a6a90'), 0.4 - (y - 3) * 0.06))
    for (let k = 0; k < 5; k++) for (let y = k % 2 ? 4 : 7; y < 10; y++) for (let x = 0; x < 5; x++) p.put(X(16 + k * 5 + x), y, tone(dim([m.c2, '#e0673c', '#3f9fb8', '#e8b23a'][(k + y) % 4] ?? m.c2, '#2a1a3e'), x === 4 ? -0.4 : 0.25))
    for (let y = 0; y < 4; y++) p.put(X(8), y, tone(hull, 0))
    p.end({ ink: 0.55, shadow: 0 })
  })
}

/** Insecto volador: revolotea por la zona `w × h`. Escribe en `at` para no crear objetos. */
const at = { x: 0, y: 0, dir: 1 }
function wander(m: Motion, x: number, time: number, speed: number): void {
  const { w, h, s } = m
  const a = time * 0.31 * speed + s
  at.x = Math.round(x + w / 2 + Math.sin(a) * w * 0.44 + Math.sin(time * 0.9 * speed + s * 2) * 6)
  at.y = Math.round(m.y + h / 2 + Math.sin(time * 0.47 * speed + s * 1.7) * h * 0.4 + Math.sin(time * 4.7 + s) * 1.6)
  at.dir = Math.cos(a) >= 0 ? 1 : -1
}

/** Dibuja una pieza del elenco; `A` es la opacidad del escenario y `halo` el resplandor horneado de su color. */
export function drawCast(ctx: CanvasRenderingContext2D, m: Motion, x: number, time: number, A: number, halo: (c: string) => HTMLCanvasElement): void {
  const { y, w, h, s } = m
  switch (m.k) {
    case 'flit': {
      wander(m, x, time, 1)
      // Aletea a rachas y a ratos planea con las alas abiertas.
      const open = Math.sin(time * 0.8 + s * 3) > 0.7 || Math.floor(time * 10 + s) % 2 === 0
      const { x: px, y: py, dir } = at
      ctx.globalAlpha = A
      if (open) {
        for (let d = -1; d <= 1; d += 2) {
          ctx.fillStyle = INK
          ctx.fillRect(d < 0 ? px - 4 : px + 1, py - 3, 4, 4)
          ctx.fillRect(d < 0 ? px - 3 : px + 1, py + 1, 3, 2)
          ctx.fillStyle = m.c
          ctx.fillRect(d < 0 ? px - 3 : px + 1, py - 2, 3, 3)
          ctx.fillStyle = m.c2
          ctx.fillRect(d < 0 ? px - 2 : px + 1, py + 1, 2, 1)
          ctx.fillRect(px + d * 3, py - 2, 1, 1)
        }
      } else {
        ctx.fillStyle = INK
        ctx.fillRect(px - 1 - dir, py - 5, 3, 6)
        ctx.fillStyle = m.c
        ctx.fillRect(px - (dir > 0 ? 1 : 0), py - 4, 2, 4)
        ctx.fillStyle = m.c2
        ctx.fillRect(px - (dir > 0 ? 1 : 0), py - 4, 1, 1)
      }
      ctx.fillStyle = INK
      ctx.fillRect(px, py - 2, 1, 5)
      break
    }
    case 'moth': {
      // Polilla luminosa de las cuevas: el halo late con las alas.
      wander(m, x, time, 0.8)
      const up = Math.floor(time * 8 + s) % 2
      ctx.globalAlpha = A * (0.42 + 0.14 * Math.sin(time * 2.3 + s))
      ctx.drawImage(halo(m.c), at.x - 9, at.y - 9, 19, 19)
      ctx.globalAlpha = A
      ctx.fillStyle = m.c
      ctx.fillRect(at.x - 2, at.y - 1 - up, 2, 2)
      ctx.fillRect(at.x + 1, at.y - 1 - up, 2, 2)
      ctx.fillStyle = m.c2
      ctx.fillRect(at.x, at.y - 1, 1, 3)
      break
    }
    case 'dragonfly': {
      // `path[0]` = envergadura (px): las del Pérmico miden 70 cm.
      const L = m.path?.[0] ?? 12
      // Avanza a tirones: se queda suspendida y sale disparada.
      const t = time * 0.35 + s
      const hop = Math.floor(t) + Math.min(1, (t % 1) * 3.4)
      const px = Math.round(x + w / 2 + Math.sin(hop * 2.1 + s) * w * 0.45)
      const py = Math.round(y + h / 2 + Math.cos(hop * 1.7 + s * 2) * h * 0.42 + Math.sin(time * 3 + s) * 1.5)
      const dir = Math.sin(Math.ceil(t) * 2.1 + s) >= Math.sin(Math.floor(t) * 2.1 + s) ? 1 : -1
      const thick = L >= 20 ? 2 : 1
      const tail = Math.round(L * 0.62)
      const wing = Math.round(L * 0.48)
      const beat = Math.floor(time * 26 + s) % 2
      ctx.globalAlpha = A * 0.55
      ctx.fillStyle = m.c2
      for (let p = 0; p < 2; p++) for (let i = 0; i < wing; i++) {
        const lean = Math.round(i * (p ? 0.55 : -0.15)) * -dir
        ctx.fillRect(px + (p ? -dir * thick * 2 : 0) + lean, py - 1 - Math.round(i * (beat ? 1 : 0.45)), thick + 1, 1)
      }
      ctx.globalAlpha = A
      for (let i = 0; i < tail; i++) {
        ctx.fillStyle = Math.floor(i / (thick + 1)) % 2 ? m.c2 : m.c
        ctx.fillRect(px - dir * (i + 2), py + Math.round(i * 0.08), 1, thick)
      }
      ctx.fillStyle = INK
      ctx.fillRect(px - thick, py - thick, thick * 2 + 1, thick * 2)
      ctx.fillStyle = m.c
      ctx.fillRect(px - thick + 1, py - thick, thick * 2 - 1, thick)
      ctx.fillStyle = m.c2
      ctx.fillRect(dir > 0 ? px + thick + 1 : px - thick - 1 - (thick - 1), py - thick, thick, thick)
      break
    }
    case 'jelly': {
      const r = 6 + (s % 4)
      const pulse = Math.sin(((time * 0.55 + s * 0.37) % 1) * Math.PI)
      const span = h + 40
      const p = (time * 3.2 + s * 31) % span
      const px = Math.round(x + w / 2 + Math.sin(time * 0.17 + s) * w * 0.4)
      const py = Math.round(y + h + 10 - p - pulse * 3)
      const f = Math.min(1, p / 20, (span - p) / 20)
      const rx = Math.round(r * (1.05 - pulse * 0.24))
      const ry = Math.round(r * (0.72 + pulse * 0.24))
      ctx.globalAlpha = A * f * 0.34
      ctx.drawImage(halo(m.c2), px - r * 3, py - r * 3, r * 6, r * 6)
      // Tentáculos: hilos que siguen al cuerpo con retraso.
      ctx.fillStyle = m.c2
      for (let i = 0; i < 5; i++) {
        const l = r + 5 + ((i * 5) % 7)
        for (let q = 0; q < l; q++) {
          ctx.globalAlpha = A * f * 0.75 * (1 - q / l)
          ctx.fillRect(Math.round(px + (i - 2) * rx * 0.36 + Math.sin(time * 1.6 - q * 0.45 + i + s) * (q / l) * 2.6), py + q, 1, 1)
        }
      }
      for (let j = 0; j <= ry; j++) {
        const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / (ry + 0.5)) ** 2)))
        ctx.globalAlpha = A * f * 0.82
        ctx.fillStyle = j === 0 || j === ry ? m.c2 : m.c
        ctx.fillRect(px - hw, py - j, hw * 2 + 1, 1)
      }
      ctx.globalAlpha = A * f
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(px - Math.round(rx * 0.5), py - ry + 2, 2, 1)
      ctx.fillStyle = m.c2
      ctx.fillRect(px - 1, py - Math.round(ry * 0.45), 3, 1)
      break
    }
    case 'ammonite': {
      // Nada a chorro, de espaldas: la concha va delante.
      const p = (time * (5 + (s % 3)) + s * 61) % w
      ctx.globalAlpha = A * Math.min(1, p / 30, (w - p) / 30)
      const i = Math.floor(time * 5 + s) % 4
      ctx.drawImage(ammonite(m), i * (AMMONITE + 8), 0, AMMONITE + 8, AMMONITE, Math.round(x + w - p + Math.sin(time * 2.6 + s) * 2), Math.round(y + Math.sin(time * 0.6 + s) * h), AMMONITE + 8, AMMONITE)
      break
    }
    case 'crab': {
      // Carreras cortas de lado, con paradas para agitar las pinzas.
      const t = time * 0.22 + s
      const run = Math.floor(t) + Math.min(1, (t % 1) * 2.2)
      const moving = (t % 1) * 2.2 < 1
      const i = Math.floor(time * (moving ? 10 : 2)) % 2
      ctx.globalAlpha = A
      ctx.drawImage(crab(m), i * CRAB_W, 0, CRAB_W, 10, Math.round(x + w / 2 + Math.sin(run * 1.9 + s) * w * 0.5), y - 9, CRAB_W, 10)
      break
    }
    case 'tumble': {
      const p = (time * (24 + (s % 3) * 6) + s * 73) % w
      const hop = Math.abs(Math.sin(p * 0.055 + s))
      ctx.globalAlpha = A * Math.min(1, p / 24, (w - p) / 24)
      ctx.drawImage(tumbleweed(m), (Math.floor(p / 5.4) % 8) * WEED, 0, WEED, WEED, Math.round(x + p), Math.round(y - WEED + 1 - hop * h), WEED, WEED)
      break
    }
    case 'eyes': {
      // Dos ojos en la oscuridad: respiran, miran alrededor y parpadean (a veces dos veces seguidas).
      const c = time % 6.1
      if (c < 0.14 || (c > 0.34 && c < 0.46 && Math.floor(time / 6.1) % 2 === 0)) break
      const big = h > 1
      const by = Math.round(y + Math.sin(time * 0.9) * (big ? 1.4 : 0.6))
      const bx = Math.round(x + Math.sin(time * 0.31) * (big ? 3 : 1.5))
      const look = Math.round(Math.sin(time * 0.7 + 1) * 1.4 - 0.6)
      for (let d = -1; d <= 1; d += 2) {
        const ex = bx + Math.round((d * w) / 2)
        ctx.globalAlpha = A * 0.6
        const r = big ? 13 : 5
        ctx.drawImage(halo(m.c2), ex - r, by - r, r * 2 + 1, r * 2 + 1)
        ctx.globalAlpha = A
        ctx.fillStyle = m.c
        if (!big) {
          ctx.fillRect(ex, by, 2, 2)
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(ex, by, 1, 1)
          continue
        }
        ctx.fillRect(ex - 3, by, 7, 1)
        ctx.fillRect(ex - 2, by + 1, 5, 1)
        // El párpado cae hacia el hocico: mirada de pocos amigos.
        ctx.fillRect(d < 0 ? ex - 3 : ex - 1, by - 1, 5, 1)
        ctx.fillRect(d < 0 ? ex - 3 : ex + 1, by - 2, 3, 1)
        ctx.fillStyle = '#1a0a08'
        ctx.fillRect(ex + look, by - 1, 1, 3)
        ctx.fillStyle = '#fffbe0'
        ctx.fillRect(ex + look - 1, by - 1, 1, 1)
      }
      break
    }
    case 'hatch': {
      // El polluelo empuja desde dentro: asoma el pico y salta algún trozo de cáscara.
      const c = (time * 0.9 + s) % 7
      if (c < 3.4) break
      const push = Math.max(0, Math.sin((c - 3.4) * 5.2)) * Math.min(1, (7 - c) * 2)
      const o = Math.round(push * 2)
      ctx.globalAlpha = A
      ctx.fillStyle = INK
      ctx.fillRect(x - 2, y - 2, 5, 5)
      if (o > 0) {
        ctx.fillStyle = m.c2
        ctx.fillRect(x - 1, y - o, 3, 2 + o)
        ctx.fillStyle = m.c
        ctx.fillRect(x - 1, y - o - 1, 2, 2)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x - 1, y - o - 1, 1, 1)
      }
      for (let i = 0; i < 3; i++) {
        const q = (c * 1.3 + i * 0.3) % 1
        ctx.globalAlpha = A * (1 - q)
        ctx.fillStyle = '#f4ead0'
        ctx.fillRect(Math.round(x + (i - 1) * 2 + (i - 1) * q * 9), Math.round(y - 2 - Math.sin(q * Math.PI) * 9 + q * 6), 2, 1)
      }
      break
    }
    case 'fan': {
      // Aspas del extractor: aún giran, a tirones, con la batería de emergencia.
      const big = w > 12
      const a = big ? time * 1.7 + Math.sin(time * 0.4 + s) * 0.8 : time * 5 + Math.sin(time * 1.3 + s) * 1.4
      ctx.globalAlpha = A
      if (big) {
        // Aerogenerador: tres palas que se afinan hacia la punta.
        for (let b = 0; b < 3; b++) {
          const ca = Math.cos(a + (b * TAU) / 3)
          const sa = Math.sin(a + (b * TAU) / 3)
          for (let pass = 0; pass < 2; pass++) {
            ctx.fillStyle = pass ? (sa < 0 ? m.c : m.c2) : INK
            for (let i = 3; i <= w; i++) {
              const t = pass ? (i > w * 0.6 ? 2 : 3) : i > w * 0.6 ? 4 : 5
              ctx.fillRect(Math.round(x + ca * i - t / 2), Math.round(y + sa * i - t / 2), t, t)
            }
          }
        }
        ctx.fillStyle = INK
        ctx.fillRect(x - 4, y - 4, 8, 8)
        ctx.fillStyle = m.c
        ctx.fillRect(x - 3, y - 3, 6, 6)
        break
      }
      for (let b = 0; b < 4; b++) {
        const ca = Math.cos(a + (b * TAU) / 4)
        const sa = Math.sin(a + (b * TAU) / 4)
        ctx.fillStyle = sa < 0 ? m.c : m.c2
        for (let i = 1; i <= w; i++) ctx.fillRect(Math.round(x + ca * i - sa * 0.7), Math.round(y + sa * i + ca * 0.7), 2, 1)
      }
      ctx.fillStyle = INK
      ctx.fillRect(x, y, 1, 1)
      break
    }
    case 'sheave': {
      // Polea de castillete: llanta, garganta para el cable y seis radios que giran despacio en los dos sentidos.
      const a = Math.sin(time * 0.35 + s) * 5
      ctx.globalAlpha = A
      for (let j = -w; j <= w; j++) {
        const o = Math.floor(Math.sqrt(w * w - j * j))
        const q = w - 3
        const n = Math.abs(j) < q ? Math.floor(Math.sqrt(q * q - j * j)) : 0
        ctx.fillStyle = INK
        ctx.fillRect(x - o - 1, y + j, o - n + 2, 1)
        ctx.fillRect(x + n, y + j, o - n + 2, 1)
        if (o - n < 2) continue
        ctx.fillStyle = j < 0 ? m.c : m.c2
        ctx.fillRect(x - o, y + j, o - n - 1, 1)
        ctx.fillRect(x + n + 1, y + j, o - n - 1, 1)
      }
      for (let b = 0; b < 6; b++) {
        const ca = Math.cos(a + (b * TAU) / 6)
        const sa = Math.sin(a + (b * TAU) / 6)
        ctx.fillStyle = sa < 0 ? m.c : m.c2
        for (let i = 2; i < w - 2; i++) ctx.fillRect(Math.round(x + ca * i), Math.round(y + sa * i), 1, 1)
      }
      ctx.fillStyle = INK
      ctx.fillRect(x - 2, y - 2, 5, 5)
      ctx.fillStyle = m.c
      ctx.fillRect(x - 1, y - 1, 3, 3)
      break
    }
    case 'cups': {
      // Anemómetro de cazoletas visto de lado: tres brazos que giran alrededor del eje.
      const a = time * 4.4 + Math.sin(time * 0.6) * 2 + s
      ctx.globalAlpha = A
      for (let pass = 0; pass < 2; pass++) for (let b = 0; b < 3; b++) {
        const t = a + (b * TAU) / 3
        const front = Math.sin(t) >= 0
        if (front !== (pass === 1)) continue
        const cx = Math.round(x + Math.cos(t) * w)
        ctx.fillStyle = INK
        ctx.fillRect(Math.min(x, cx), y, Math.abs(cx - x) + 1, 1)
        ctx.fillRect(cx - 2, y - 2, 5, 5)
        ctx.fillStyle = front ? m.c : m.c2
        ctx.fillRect(cx - 1, y - 1, 3, 3)
      }
      break
    }
    case 'vane': {
      // Veleta: la flecha se acorta al girar hacia el fondo.
      const k = Math.cos(Math.sin(time * 0.21 + s) * 1.3 + Math.sin(time * 1.1 + s) * 0.22)
      const l = Math.max(3, Math.round(w * Math.abs(k)))
      const d = k >= 0 ? 1 : -1
      ctx.globalAlpha = A
      ctx.fillStyle = INK
      ctx.fillRect(x - l - 1, y - 1, l * 2 + 3, 4)
      ctx.fillStyle = m.c
      ctx.fillRect(x - l, y, l * 2 + 1, 1)
      ctx.fillStyle = m.c2
      ctx.fillRect(x - l, y + 1, l * 2 + 1, 1)
      for (let i = 0; i < 5; i++) {
        const hh = 4 - i
        ctx.fillStyle = INK
        ctx.fillRect(x + d * (l + i), y - hh, 1, hh * 2 + 2)
        ctx.fillStyle = i < 2 ? m.c2 : m.c
        if (hh > 0) ctx.fillRect(x + d * (l + i), y - hh + 1, 1, hh * 2)
      }
      ctx.fillStyle = INK
      ctx.fillRect(x - d * l - 2, y - 4, 5, 10)
      ctx.fillStyle = m.c
      ctx.fillRect(x - d * l - 1, y - 3, 3, 8)
      break
    }
    case 'zap': {
      // Cortocircuito: ráfaga de arcos y un reguero de chispas que caen al suelo (`h` px).
      const c = (time + s * 0.71) % 4.3
      if (c < 0.42) {
        const f = Math.floor(c * 24)
        if (f % 3 !== 2) {
          ctx.globalAlpha = A * 0.75
          ctx.drawImage(halo(m.c2), x - 15, y - 15, 31, 31)
          ctx.globalAlpha = A
          for (let r = 0; r < 4; r++) {
            let px = x
            let py = y
            ctx.fillStyle = r % 2 ? m.c : '#ffffff'
            for (let i = 0; i < 5; i++) {
              px += Math.round(Math.cos(r * 1.6 + f * 1.9 + i * 1.3) * 1.7)
              py += Math.round(Math.sin(r * 1.6 + f * 2.3 + i) * 1.7)
              ctx.fillRect(px, py, 1, 1)
            }
          }
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(x - 1, y - 1, 3, 3)
        }
      }
      if (c < 1.3) for (let i = 0; i < 9; i++) {
        const q = c - i * 0.03
        if (q < 0) continue
        const py = y + q * q * 150 - (i % 4) * 14 * q
        if (py > y + h) continue
        ctx.globalAlpha = A * (1 - q / 1.3)
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : m.c
        ctx.fillRect(Math.round(x + (i - 4) * 9 * q), Math.round(py), 1, 1 + (i & 1))
      }
      break
    }
    case 'helix': {
      // Doble hélice que gira sobre su eje: `w` de radio y `h` de alto; cada par de bases, de un color.
      const n = Math.floor(h / 3)
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i <= n; i++) {
        const a = time * 1.1 + i * 0.36 + s
        const cx = Math.cos(a) * w
        const front = Math.sin(a) > 0
        const py = y + i * 3
        if (pass === 0 && i % 2 === 0) {
          ctx.globalAlpha = A * 0.75
          const l = Math.round(Math.abs(cx))
          ctx.fillStyle = i % 4 ? '#ff7ab0' : '#eaffff'
          ctx.fillRect(x - l, py + 1, l, 1)
          ctx.fillStyle = i % 4 ? '#eaffff' : '#8ab4ff'
          ctx.fillRect(x, py + 1, l, 1)
        }
        // Primero la hebra de detrás, más apagada.
        const one = front === (pass === 1)
        ctx.globalAlpha = A * (pass ? 1 : 0.55)
        ctx.fillStyle = one ? m.c : m.c2
        ctx.fillRect(Math.round(x + (one ? cx : -cx)) - 1, py, 3, 3)
        if (pass) {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(Math.round(x + (one ? cx : -cx)) - 1, py, 1, 1)
        }
      }
      break
    }
    case 'scope': {
      // Monitor de constantes: la traza corre y la punta deja una estela.
      const head = (time * 14 + s * 5) % (w + 6)
      ctx.fillStyle = m.c
      for (let i = 0; i < w; i++) {
        const age = (head - i + w + 6) % (w + 6)
        const q = ((i * 1.7 + s * 3) % 13) / 13
        const beat = q < 0.12 ? -0.25 : q < 0.24 ? 1 : q < 0.36 ? -0.7 : q < 0.5 ? 0.2 : 0
        ctx.globalAlpha = A * Math.max(0.12, 1 - age / w)
        ctx.fillRect(x + i, Math.round(y + h * 0.55 - beat * h * 0.45), 1, 2)
      }
      break
    }
    case 'chick': {
      // Carrerita, parada y picoteo; `w` es lo que recorren.
      const t = time * 0.31 + s * 1.37
      const k = Math.floor(t)
      const a = hash(k, s, 3)
      const b = hash(k + 1, s, 3)
      const run = Math.min(1, (t - k) * 2.4)
      const px = Math.round(x + (a + (b - a) * run) * w)
      const step = run < 1 ? 1 + (Math.floor(time * 8 + s) % 2) : Math.floor(time * 2.6 + s) % 3 === 0 ? 3 : 0
      ctx.globalAlpha = A
      ctx.drawImage(chick(m), (step + (b >= a ? 0 : 4)) * CHICK, 0, CHICK, CHICK, px - (CHICK >> 1), y - CHICK + 1, CHICK, CHICK)
      break
    }
    case 'rotor': {
      // Rotor al ralentí visto de canto: las palas se acortan al girar.
      const a = time * 3.2 + s
      ctx.globalAlpha = A
      for (let b = 0; b < 2; b++) {
        const l = Math.cos(a + b * 1.57) * w
        const q = Math.round(Math.abs(l))
        ctx.fillStyle = INK
        ctx.fillRect(x - q - 1, y - 1, q * 2 + 2, 3)
        ctx.fillStyle = b ? m.c2 : m.c
        ctx.fillRect(x - q, y, q * 2, 1)
      }
      break
    }
    case 'ride': {
      // Tiovivo: ocho monturas en torno al eje, cada una subiendo y bajando por su barra. `h` = alto libre.
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 8; i++) {
        const a = time * 0.42 + (i * TAU) / 8
        const z = Math.sin(a)
        if (z >= 0 !== (pass === 1)) continue
        const px = Math.round(x + Math.cos(a) * w)
        const py = Math.round(y + z * 2 - h * 0.34 + Math.sin(time * 2.1 + i * 2.4) * h * 0.13)
        ctx.globalAlpha = A * (pass ? 1 : 0.62)
        ctx.fillStyle = m.c
        ctx.fillRect(px, y - h, 1, Math.round(h + z * 2))
        ctx.drawImage(mounts(m), ((i % 4) + (pass ? 4 : 0)) * MOUNT_W, 0, MOUNT_W, 9, px - 6, py - 4, MOUNT_W, 9)
      }
      break
    }
    case 'drone': {
      // Va y viene despacio por la zona `w × h`, se para a mitad de camino y cabecea con la carga.
      const a = time * 0.17 + s
      const px = Math.round(x + w / 2 + Math.sin(a + Math.sin(a * 2) * 0.4) * w * 0.5)
      const py = Math.round(y + h / 2 + Math.sin(time * 0.43 + s * 2) * h * 0.5 + Math.sin(time * 1.9 + s) * 0.8)
      ctx.globalAlpha = A
      ctx.drawImage(drone(m), (Math.floor(time * 12 + s) % 2) * DRONE[0], 0, DRONE[0], DRONE[1], px - 10, py - 5, DRONE[0], DRONE[1])
      break
    }
    case 'ship': {
      // Cruza el horizonte de lado a lado (`w`), da la vuelta fuera del cuadro y regresa.
      const c = ((time * 0.012 + s * 0.13) % 2 + 2) % 2
      const back = c > 1
      const u = back ? 2 - c : c
      ctx.globalAlpha = A * Math.min(1, u * 9, (1 - u) * 9)
      ctx.drawImage(farShip(m), back ? SHIP[0] : 0, 0, SHIP[0], SHIP[1], Math.round(x + u * w) - 23, Math.round(y - 15 + Math.sin(time * 0.9 + s) * 0.6), SHIP[0], SHIP[1])
      break
    }
    case 'beacon': {
      // Baliza: un destello cada segundo y medio.
      const c = (time + s * 0.3) % 1.6
      const on = c < 0.5 ? Math.sin((c / 0.5) * Math.PI) : 0
      ctx.globalAlpha = A * (0.25 + on * 0.75)
      ctx.drawImage(halo(m.c), x - (w >> 1), y - (w >> 1), w, w)
      ctx.globalAlpha = A
      ctx.fillStyle = on > 0.4 ? m.c2 : m.c
      ctx.fillRect(x - 1, y - 1, 3, 3)
    }
  }
}
