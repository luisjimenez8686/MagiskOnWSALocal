import { AMPHIBIAN, GAME_HEIGHT, GROUND_Y } from '../game/config'
import { clump, limb, rock, tuft, water } from './art/nature'
import { clamp, mix, Painter, ramp, rgb, tone, type RGB } from './art/Painter'

/**
 * (L4·38) Poza de los recintos semiacuáticos, horneada en dos capas que se pintan por detrás y por delante
 * del animal: detrás, la pared de roca con cascada, los juncos y el fondo; delante, el agua cristalina
 * (translúcida, con su línea de superficie y reflejos) y las piedras del borde.
 */
export const POOL_H = 84
export const POOL_Y = GAME_HEIGHT - POOL_H
/** Superficie y nivel del suelo de la orilla, en px de la lámina. */
const SURF = GROUND_Y - AMPHIBIAN.surface - POOL_Y
const SHORE = GROUND_Y + 4 - POOL_Y

const STONE = ramp('#918c82', 1)
const STONE_WARM = ramp('#a3937a', 1)
const MOSS = ramp('#6d9a3e')
const LEAF = ramp('#4f8a35')
const REED = ramp('#7da048')
const HEAD = ramp('#7a4a22')
const DEEP = ramp('#2f9fb0', 0.9, '#0c3a5c', '#e9fff6')
const SAND = ramp('#d8c08c', 0.8)
const FOAM: RGB = rgb('#f2fdff')

/** Fondo de la poza: talud de piedra en la entrada (y en la salida si `both`), grava y lo hondo. */
function floorAt(x: number, w: number, both: boolean): number {
  const bank = AMPHIBIAN.bank
  const a = clamp(x / bank, 0, 1)
  const b = both ? clamp((w - x) / bank, 0, 1) : 1
  return SHORE + (POOL_H + 6 - SHORE) * Math.min(a, b)
}

/** Orilla: el agua entra en curva desde el fondo hacia el primer término, no con un corte recto. */
function coast(y: number, seed: number): number {
  const t = clamp((SHORE + 1 - y) / (SHORE + 1 - SURF), 0, 1)
  return Math.pow(t, 1.5) * 34 + Math.sin(y * 1.3 + seed) * 1.6 + 2
}
const dry = (x: number, y: number, w: number, both: boolean, seed: number): boolean => y <= SHORE && (x < coast(y, seed) || (both && w - 1 - x < coast(y, seed + 2)))

export interface PoolLayers {
  readonly back: HTMLCanvasElement
  readonly front: HTMLCanvasElement
}

export function poolArt(w: number, both: boolean, seed: number): PoolLayers {
  const p = new Painter(w, POOL_H)
  // Pared de roca del fondo, más alta donde cae el agua.
  const fall = both ? Math.round(w * 0.5) : w - 26
  const n = Math.max(3, Math.round(w / 17))
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i <= n; i++) {
    const x = (i * w) / n + ((i * 37 + seed * 11) % 9) - 4
    const near = clamp(1 - Math.abs(x - fall) / 44, 0, 1)
    if (pass === 1 && i % 2 === 0) continue
    const edge = both ? 0 : clamp(1 - x / 40, 0, 1)
    const h = (pass === 0 ? 15 : 9) + near * (pass === 0 ? 32 : 14) - edge * 6 + ((i * 53 + seed) % 6)
    rock(p, x, SURF + 5, 11 + ((i * 29) % 6), h, i % 3 ? STONE : STONE_WARM, seed * 7 + i + pass * 40, { cap: near > 0.25 || i % 3 === 0 ? MOSS : undefined, facet: 6 })
  }
  // Helechos y juncos entre las piedras.
  for (let i = 0; i < Math.round(w / 48) + 1; i++) {
    const x = 16 + ((i * 73 + seed * 19) % Math.max(20, w - 30))
    if (Math.abs(x - fall) < 14) continue
    if (i % 2) clump(p, x, SURF - 2, 9, 6, LEAF, seed + i, { leaf: 3, ragged: 0.7 })
    else tuft(p, x, SURF + 5, 26, 7, REED, seed + i, { spread: 0.35, head: HEAD })
  }
  // Cascada: cortina con vetas verticales y espuma al pie.
  const lip = SURF - 38
  p.area(fall - 6, lip, fall + 7, SURF + 2, (x, y) => {
    const s = p.noise(x * 1.8, y * 0.13, 3, seed) + (Math.abs(x - fall) > 5 ? -0.2 : 0)
    return tone(DEEP, 0.15 + s * 0.95)
  })
  // Lámina de agua y fondo que se hunde.
  const wet = new Painter(w, POOL_H)
  wet.over(p)
  water(wet, 0, w, SURF, POOL_H, DEEP, seed + 5, { mirror: 0.32, glint: FOAM, calm: 0.75 })
  wet.area(0, SURF, w, POOL_H, (x, y) => {
    const f = floorAt(x, w, both)
    if (y < f - 1) return null
    const l = p.relief(x, y, 6, seed) * 0.8 + 0.25 - clamp((y - SHORE) / 12, 0, 1) * 0.35
    const c = tone(y < SHORE + 5 && f < POOL_H - 4 ? STONE_WARM : SAND, l)
    return y > SHORE ? mix(c, DEEP[3], 0.35) : c
  })
  wet.clear((x, y) => y < SURF || dry(x, y, w, both, seed))
  p.over(wet)
  // Arena mojada y cantos a lo largo de la orilla.
  for (let y = SURF; y <= SHORE; y++) for (const right of both ? [false, true] : [false]) for (let k = 1; k <= 4; k++) {
    const x = Math.round(coast(y, right ? seed + 2 : seed)) - k
    if (x >= 0) p.put(right ? w - 1 - x : x, y, tone(SAND, -0.2 - (4 - k) * 0.2), 1 - k * 0.18)
  }
  for (let i = 0; i < 16; i++) {
    const x = fall - 9 + ((i * 7) % 19)
    p.put(x, SURF + (i % 3), FOAM, 0.9)
  }
  const back = p.canvas()

  const q = new Painter(w, POOL_H)
  // Agua por delante del animal: clara arriba y algo más densa abajo, con cáusticas.
  for (let y = SURF; y < POOL_H; y++) for (let x = 0; x < w; x++) {
    const f = floorAt(x, w, both)
    if (y > f + 3 || dry(x, y, w, both, seed)) continue
    const d = (y - SURF) / (POOL_H - SURF)
    const net = Math.abs(q.noise(x, y * 1.6, 9, seed + 2) - 0.5) + Math.abs(q.noise(x + 5, y * 1.6, 6, seed + 8) - 0.5)
    if (net < 0.075) q.put(x, y, DEEP[6], 0.62 - d * 0.3)
    else q.put(x, y, tone(DEEP, 0.1 - d * 0.55), 0.36 + d * 0.3)
  }
  for (let x = 0; x < w; x++) {
    if (dry(x, SURF + 1, w, both, seed)) continue
    const run = q.noise(x, 3, 7, seed + 11)
    if (run > 0.34) q.put(x, SURF, FOAM, 0.55 + run * 0.4)
    if (run > 0.62) q.put(x, SURF + 1, DEEP[6], 0.5)
  }
  // Losas del borde: entrada de la orilla y bordillo bajo que tapa el fondo.
  for (let i = 0; i <= Math.round(w / 21); i++) {
    const x = i * 21 + ((i * 31 + seed * 5) % 9)
    if ((i * 17 + seed) % 4 === 0) continue
    rock(q, x, POOL_H + 1, 9 + ((i * 13) % 4), 7 + ((i * 7 + seed) % 4), i % 2 ? STONE : STONE_WARM, seed * 3 + i, { facet: 6, cap: i % 3 === 0 ? MOSS : undefined })
  }
  for (let y = SURF + 1; y <= SHORE; y++) {
    const x = Math.round(coast(y, seed))
    q.put(x, y, FOAM, 0.8)
    if (both) q.put(w - 1 - Math.round(coast(y, seed + 2)), y, FOAM, 0.8)
  }
  const shores = both ? [1, w - 1] : [1]
  for (const x of shores) {
    const k = x < w / 2 ? 1 : -1
    rock(q, x + k * 30, SURF + 4, 5, 5, STONE, seed + x + 5, { facet: 4 })
    rock(q, x + k * 21, SURF + 6, 4, 4, STONE_WARM, seed + x + 7, { facet: 4 })
    rock(q, x + k * 2, SHORE + 7, 11, 9, STONE_WARM, seed + x, { facet: 6, cap: MOSS })
    rock(q, x + k * 13, SHORE + 9, 7, 7, STONE, seed + x + 3, { facet: 5 })
  }
  return { back, front: q.canvas() }
}

/** Pasarela de tablones sobre pilotes por la que el equipo cruza la poza del Safari. */
export function footbridgeArt(w: number): HTMLCanvasElement {
  const h = 40
  const p = new Painter(w, h)
  const wood = ramp('#a07445')
  const dark = ramp('#7a5534')
  const deck = h - (GAME_HEIGHT - GROUND_Y)
  for (let x = 10; x < w; x += 46) {
    limb(p, [[x, h], [x, deck - 16]], 4, 4, dark, x, { bark: 0.7 })
    p.rect(x - 2, deck - 17, 5, 1, wood[6])
  }
  // Cabos de cuerda entre pilotes.
  p.begin()
  for (let x = 10; x < w - 40; x += 46) for (let i = 0; i <= 46; i++) {
    const s = Math.sin((i / 46) * Math.PI) * 3
    p.put(x + i, deck - 14 + s, tone(ramp('#d3b483'), i % 3 ? 0.3 : -0.4))
  }
  p.end({ ink: 0, shadow: 0 })
  p.begin()
  p.area(0, deck, w, deck + 5, (x, y) => {
    const k = x % 7
    if (y === deck) return tone(wood, 0.8 - (k === 6 ? 0.9 : 0))
    if (y < deck + 3) return tone(wood, k === 6 ? -0.8 : p.noise(x, 0, 7, 3) * 0.8 - 0.3)
    return tone(dark, -0.2 + (x % 23 < 2 ? 0.5 : 0))
  })
  p.end({ ink: 0.7, shadow: 0.35 })
  return p.canvas()
}
export const FOOTBRIDGE_H = 40

/** Destellos que corren por la superficie (por frame: solo rectángulos). */
export function poolGlints(ctx: CanvasRenderingContext2D, x: number, w: number, time: number): void {
  const y = GROUND_Y - AMPHIBIAN.surface
  ctx.fillStyle = '#f2fdff'
  for (let k = 0; k < 4; k++) {
    const p = (time * (0.05 + k * 0.013) + k * 0.27) % 1
    ctx.globalAlpha = 0.75 * Math.sin(p * Math.PI)
    ctx.fillRect(Math.round(x + 5 + p * (w - 20)), y + (k & 1) + (k > 2 ? 3 : 0), 5 + k * 2, 1)
  }
  ctx.globalAlpha = 1
}

/**
 * Recorta el dibujo de un animal que vadea: sobre la orilla no se ve nada por debajo del suelo (lo tapa la
 * piedra) y dentro de la poza se ve entero, hundido tras el agua. Quien llama hace `restore()`.
 */
export function clipPool(ctx: CanvasRenderingContext2D, x0: number, x1: number): void {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x0 - 600, 0, x1 - x0 + 1200, GROUND_Y + 5)
  ctx.rect(x0, GROUND_Y + 5, x1 - x0, GAME_HEIGHT - GROUND_Y - 5)
  ctx.clip()
}

/** Ondas en la línea de flotación y, si bucea, burbujas. */
export function wadeRipples(ctx: CanvasRenderingContext2D, cx: number, half: number, time: number, dive: boolean): void {
  const y = GROUND_Y - AMPHIBIAN.surface
  ctx.fillStyle = '#eafcff'
  for (let k = 0; k < 3; k++) {
    const p = (time * 0.7 + k / 3) % 1
    ctx.globalAlpha = 0.7 * (1 - p)
    const d = Math.round(half * (0.55 + p * 0.5))
    ctx.fillRect(Math.round(cx) - d - 5, y + (k & 1), 6, 1)
    ctx.fillRect(Math.round(cx) + d, y + (k & 1), 6, 1)
  }
  if (dive) for (let k = 0; k < 4; k++) {
    const p = (time * 0.8 + k * 0.25) % 1
    ctx.globalAlpha = 0.9 * (1 - p * 0.5)
    ctx.fillRect(Math.round(cx - half * 0.5 + k * 5 + Math.sin(time * 5 + k) * 1.5), Math.round(GAME_HEIGHT - 4 - p * (GAME_HEIGHT - 4 - y)), k & 1 ? 2 : 1, k & 1 ? 2 : 1)
  }
  ctx.globalAlpha = 1
}
