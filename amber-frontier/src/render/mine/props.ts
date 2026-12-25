import { MINE } from '../../game/config'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { levelText, type MineZone } from '../../game/world/Levels'
import type { CaveKind } from '../../game/world/Mine'
import { AMBER, ball, bar, barrel, board, crate, DARK_STEEL, LIT, OAK, PINE, poly, post, RUST, STEEL, WHITE } from '../art/build'
import { anemone, branchCoral, mushroom, tubes } from '../art/flora'
import { crystals, fissure, hanging, lava, waterfall } from '../art/geo'
import { limb, mass, rock, tuft, water } from '../art/nature'
import { clamp, hex, mix, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { B, CORAL_O, DARK, lantern, longBone, MATS, PINK, PURPLE, TIP } from '../destinations/kit'
import { Stage, type LiveDestination } from '../destinations/Stage'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import { createCanvas, ctx2d } from '../sprites/pixelArt'

/**
 * Lo que la gente mete bajo tierra: la jaula, la vagoneta, las vías, el entibado, las antorchas y el puesto de cada
 * galería, y lo que ya estaba allí: las cavidades. Todo a la escala del equipo (35 px por metro). Se hornea una vez.
 */
const T = MINE.tile
const WOOD = ramp('#9a6c42', 1, '#2a1826', '#ffe6b8')
const IRON = ramp('#5d6674', 1, '#141626', '#e8f0ff')
const HAZARD = (x: number, y: number): boolean => (((x + y) % 10) + 10) % 10 < 5

function bake(w: number, h: number, paint: (p: Painter) => void): HTMLCanvasElement {
  const p = new Painter(w, h)
  paint(p)
  return p.canvas()
}

// ---------------------------------------------------------------- jaula

/** Lienzo de la jaula: su centro y la fila de su suelo. */
export const CAGE_W = 124
export const CAGE_H = 118
export const CAGE_X = 62
export const CAGE_Y = 110
const HALF = MINE.lift.halfW

/** Jaula de tres metros para seis personas. `front` = lo que queda por delante de quien va dentro. */
export function cageArt(front: boolean): HTMLCanvasElement {
  return bake(CAGE_W, CAGE_H, (p) => {
    const x0 = CAGE_X - HALF
    const x1 = CAGE_X + HALF
    const top = CAGE_Y - 82
    if (front) {
      for (const x of [x0 + 1, x1 - 1] as const) post(p, x, top + 6, CAGE_Y, 4, DARK_STEEL, { bands: 13 })
      // Umbral a rayas y barra de seguridad a media altura, solo en las esquinas.
      p.begin()
      p.area(x0 - 3, CAGE_Y, x1 + 4, CAGE_Y + 6, (x, y) => (y === CAGE_Y ? tone(STEEL, 0.75) : y > CAGE_Y + 4 ? tone(DARK_STEEL, -0.6) : HAZARD(x, y) ? tone(AMBER, 0.2) : tone(DARK, 0.2)))
      p.end({ ink: 0.6, shadow: 0 })
      return
    }
    // Tirantes hasta el cable, con su polea de seguridad.
    bar(p, CAGE_X, 17, CAGE_X - 24, top + 1, 2, IRON)
    bar(p, CAGE_X, 17, CAGE_X + 24, top + 1, 2, IRON)
    ball(p, CAGE_X, 20, 3.4, 3.4, AMBER)
    // Fondo: malla de acero que deja ver el pozo.
    p.area(x0 + 3, top + 6, x1 - 2, CAGE_Y, (x, y) => ((x - y + 800) % 9 === 0 || (x + y) % 9 === 0 ? tone(IRON, -0.15) : null))
    for (const y of [top + 30, top + 55] as const) p.rect(x0, y, x1 - x0, 2, tone(IRON, 0.1))
    for (const x of [x0 + 7, CAGE_X - 17, CAGE_X + 17, x1 - 7] as const) post(p, x, top + 4, CAGE_Y, 3, IRON)
    // Techo de chapa curvada con ribete ámbar y la lámpara dentro.
    p.begin()
    p.area(x0 - 5, top - 5, x1 + 6, top + 7, (x, y) => {
      const u = (x - CAGE_X) / (HALF + 6)
      const crest = top - 4 * (1 - u * u)
      if (y < crest || Math.abs(u) > 1) return null
      if (y > top + 3) return HAZARD(x, y) ? tone(AMBER, 0.25) : tone(DARK, 0.2)
      return tone(IRON, y < crest + 1.5 ? 0.85 : 0.2 - u * 0.4 + ((x + 200) % 13 === 0 ? -0.5 : 0))
    })
    p.end({ ink: 0.65, shadow: 0.3 })
    p.rect(CAGE_X - 7, top + 7, 15, 3, tone(DARK_STEEL, 0.2))
    p.rect(CAGE_X - 5, top + 10, 11, 2, tone(LIT, 1))
    // Piso de tablas.
    p.area(x0, CAGE_Y - 3, x1 + 1, CAGE_Y, (x, y) => tone(WOOD, y === CAGE_Y - 3 ? -0.5 : (x + 300) % 11 === 0 ? -0.7 : 0.1))
  })
}

/** Tramo de pozo: guías, larguero y escala de emergencia. Se repite hacia abajo cada 48 px. */
export const SHAFT_W = 132
export function shaftArt(): HTMLCanvasElement {
  return bake(SHAFT_W, 48, (p) => {
    const c = SHAFT_W / 2
    bar(p, c - 62, 5, c + 62, 5, 7, WOOD)
    p.area(c - 60, 9, c + 60, 13, (_x, y) => tone(DARK, y < 11 ? -0.2 : 0.1))
    for (const s of [-1, 1] as const) {
      // Puntales de los hastiales y guía de la jaula.
      post(p, c + s * 60, 0, 48, 7, WOOD, { kind: 'wood' })
      p.rect(c + s * 55 - 1, 0, 3, 48, tone(STEEL, 0.1))
      p.rect(c + s * 55 - 1, 0, 1, 48, tone(STEEL, 0.65))
      p.rect(c + s * 55 - 2, 20, 5, 4, tone(IRON, -0.2))
    }
    // Escala.
    for (const x of [c + 30, c + 42] as const) p.rect(x, 0, 2, 48, tone(IRON, -0.1))
    for (let y = 3; y < 48; y += 8) p.rect(c + 31, y, 12, 1, tone(IRON, 0.4))
  })
}

/** Andén a los dos lados de la jaula, a ras de galería: tablones sobre el hueco. */
export function landingArt(): HTMLCanvasElement {
  return bake(SHAFT_W + 20, 14, (p) => {
    const c = (SHAFT_W + 20) / 2
    for (const s of [-1, 1] as const) {
      p.begin()
      p.area(c + (s < 0 ? -72 : HALF + 1), 0, c + (s < 0 ? -HALF : 73), 9, (x, y) => (y < 2 ? tone(STEEL, 0.7) : y < 6 ? (HAZARD(x, y) ? tone(AMBER, 0) : tone(DARK, 0.1)) : tone(IRON, -0.5)))
      p.end({ ink: 0.6, shadow: 0 })
    }
  })
}

// ---------------------------------------------------------------- vagoneta y vías

export const CART_W = 60
export const CART_H = 46
export const CART_X = 30
/** Fila de los raíles. */
export const CART_Y = 44
/** Vagoneta de caja basculante (1,4 m). `load`: 0 vacía … 3 colmada. */
export function cartArt(load: number, biome: PlayableBiomeId): HTMLCanvasElement {
  return bake(CART_W, CART_H, (p) => {
    const y1 = CART_Y - 8
    const y0 = y1 - 21
    // Lo que lleva: roca de aquí, con algo que brilla.
    if (load > 0) {
      const m = MATS[biome]
      const h = 3 + load * 3.4
      mass(p, CART_X - 21, CART_X + 22, (x) => y0 + 4 - h * Math.sqrt(Math.max(0, 1 - Math.pow((x - CART_X) / 22, 2))) - (p.noise(x, 0, 5, 3) - 0.5) * 3, y0 + 8, m.rock, { relief: 5, seed: 4 })
      for (const [dx, dy, c] of [[-10, 2, AMBER], [7, 4, ramp('#8fd0ff')], [1, 1, m.soil], [14, 1, AMBER]] as const) if (dx < load * 5) ball(p, CART_X + dx, y0 + 5 - h * 0.7 + dy, 2.6, 2.2, c)
    }
    poly(p, [[CART_X - 25, y0], [CART_X + 25, y0], [CART_X + 18, y1], [CART_X - 18, y1]], (x, y) => {
      const u = (x - CART_X) / 25
      if (y < y0 + 3) return tone(IRON, y === y0 ? 0.85 : 0.3)
      if (Math.abs(x - CART_X) < 1 || Math.abs(Math.abs(x - CART_X) - 13) < 0.6) return tone(RUST, -0.55)
      if (y > y0 + 9 && y < y0 + 14) return tone(AMBER, 0.25 - u * 0.5)
      return tone(RUST, 0.3 - u * 0.55 - (y - y0) * 0.022 + (p.noise(x, y, 4, 8) - 0.5) * 0.55)
    }, { end: { ink: 0.65, shadow: 0.25 } })
    for (const x of [-20, -8, 8, 20] as const) for (const y of [y0 + 6, y1 - 3] as const) if (Math.abs(x) < 19 || y < y1 - 6) p.put(CART_X + x, y, tone(RUST, 1))
    // Bastidor, topes y enganche.
    p.begin()
    p.rect(CART_X - 21, y1, 43, 3, tone(IRON, 0.1))
    p.rect(CART_X - 21, y1, 43, 1, tone(IRON, 0.7))
    for (const s of [-1, 1] as const) p.rect(CART_X + s * 24 - 2, y1 - 1, 4, 5, tone(IRON, s < 0 ? 0.4 : -0.2))
    p.end({ ink: 0.6, shadow: 0 })
  })
}

/** Rueda de radios en cuatro posiciones. */
export const WHEEL = 13
export function wheelArt(r = 5): HTMLCanvasElement {
  const s = r * 2 + 3
  return bake(s * 4, s, (p) => {
    for (let f = 0; f < 4; f++) {
      const cx = f * s + s / 2 - 0.5
      const cy = s / 2 - 0.5
      p.begin()
      p.area(f * s, 0, f * s + s, s, (x, y) => {
        const dx = x - cx
        const dy = y - cy
        const d = Math.hypot(dx, dy)
        if (d > r + 0.4) return null
        if (d > r - 1.4) return tone(IRON, 0.35 - (dx + dy) * 0.09)
        if (d < 1.6) return tone(AMBER, 0.4)
        const a = Math.atan2(dy, dx) + (f * Math.PI) / 8
        return Math.abs(Math.sin(a * 2)) < 1.1 / d ? tone(IRON, 0.1) : tone(DARK, -0.2)
      })
      p.end({ ink: 0.6, shadow: 0 })
    }
  })
}

/** Vía de vagoneta: traviesas y dos raíles vistos casi de canto. */
export const RAIL_W = 240
export function railArt(): HTMLCanvasElement {
  const p = new Painter(RAIL_W, 9, true)
  for (let x = 4; x < RAIL_W; x += 15) {
    p.begin()
    p.rect(x, 2, 9, 5, tone(OAK, -0.2))
    p.rect(x, 2, 9, 1, tone(OAK, 0.3))
    p.end({ ink: 0.55, shadow: 0 })
  }
  for (const y of [1, 6] as const) {
    p.rect(0, y, RAIL_W, 1, tone(STEEL, y === 1 ? 0.3 : 0.8))
    p.rect(0, y + 1, RAIL_W, 1, tone(STEEL, -0.7))
  }
  return p.canvas()
}

// ---------------------------------------------------------------- entibado y antorchas

export const FRAME_W = 60
export const FRAME_H = 86
/** Cuadro de madera: poste, trabanca, tornapuntas y cuñas. `n`: dos maneras de hacerlo. */
export function frameArt(n: number): HTMLCanvasElement {
  return bake(FRAME_W, FRAME_H, (p) => {
    const c = FRAME_W / 2
    const base = FRAME_H - 4
    const top = base - MINE.tall * T
    bar(p, c - 3, top + 26, c - 22, top + 7, 4, WOOD)
    bar(p, c + 3, top + 26, c + 22, top + 7, 4, WOOD)
    post(p, c, top + 5, base + 1, 9, WOOD, { kind: 'wood' })
    p.begin()
    p.area(c - 28, top - 3, c + 29, top + 7, (x, y) => {
      const e = Math.min(x - c + 28, c + 28 - x)
      if (e < 0 || (e < 2 && (y < top - 2 || y > top + 5))) return null
      return tone(WOOD, (y < top - 1 ? 0.75 : 0.15 - (y - top) * 0.09) + (p.noise(x * 0.4, y * 2, 4, n) - 0.5) * 0.6 - (e < 1.5 ? 0.35 : 0))
    })
    p.end({ ink: 0.6, shadow: 0.35 })
    // Cuñas contra el techo, abrazaderas y una cuerda con la muesca de quien lo hizo.
    for (const x of [-16, 15] as const) poly(p, [[c + x - 4, top - 3], [c + x + 4, top - 3], [c + x, top - 7]], WOOD)
    p.rect(c - 5, top + 12, 11, 3, tone(IRON, 0.1))
    p.rect(c - 5, top + 12, 11, 1, tone(IRON, 0.7))
    if (n % 2) for (let k = 0; k < 4; k++) p.rect(c - 5, top + 36 + k * 2, 11, 1, tone(ramp('#d8bd86'), k % 2 ? 0.2 : -0.35))
    else p.rect(c - 2, top + 40, 5, 1, tone(WOOD, -0.8))
    p.rect(c - 6, base - 1, 13, 3, tone(WOOD, -0.45))
  })
}

export const TORCH_W = 17
export const TORCH_H = 27
/** Soporte de antorcha clavado en la pared; bajo el agua, un globo de luz. */
export function torchArt(wet: boolean): HTMLCanvasElement {
  return bake(TORCH_W, TORCH_H, (p) => {
    const c = 8
    if (wet) {
      bar(p, c, 24, c, 15, 3, IRON)
      p.rect(c - 4, 23, 9, 3, tone(IRON, 0.2))
      ball(p, c, 9, 6, 6.5, ramp('#bff6ff', 0.8, '#2a7aa8', '#ffffff'), { gloss: 1, l: 0.35 })
      p.rect(c - 3, 15, 7, 2, tone(AMBER, 0.2))
      return
    }
    limb(p, [[c - 1, 25], [c, 18], [c + 1, 11]], 3.6, 4.4, WOOD, 3)
    p.rect(c - 2, 10, 6, 4, tone(ramp('#5a4238'), -0.1))
    for (const y of [11, 13] as const) p.rect(c - 2, y, 6, 1, tone(ramp('#caa66a'), 0.1))
    // Aro y placa de hierro.
    p.begin()
    p.rect(c - 3, 17, 7, 2, tone(IRON, 0.35))
    p.rect(c - 2, 19, 5, 6, tone(IRON, -0.15))
    p.put(c, 20, tone(IRON, 1))
    p.end({ ink: 0.6, shadow: 0.35 })
  })
}

/** Llama en ocho fotogramas. */
export const FLAME_W = 16
export const FLAME_H = 24
export const FLAMES = 8
const FIRE = [rgb('#fffbe0'), rgb('#ffe27a'), rgb('#ffb02e'), rgb('#f2701c'), rgb('#b8371c')] as const
export function flameArt(): HTMLCanvasElement {
  return bake(FLAME_W * FLAMES, FLAME_H, (p) => {
    for (let f = 0; f < FLAMES; f++) {
      const ph = (f / FLAMES) * Math.PI * 2
      const tall = 17 + Math.sin(ph) * 2.6 + Math.sin(ph * 2 + 1) * 1.4
      for (let y = 0; y < FLAME_H; y++) for (let x = 0; x < FLAME_W; x++) {
        const t = (FLAME_H - 1 - y) / tall
        if (t > 1.05) continue
        const mid = 7.5 + Math.sin(ph + t * 4.2) * t * 2.4
        const wide = 4.9 * Math.pow(Math.max(0, 1 - t), 0.62) * (0.55 + Math.min(1, t * 3.4) * 0.45)
        const n = (hash(x, (y + f * 3) % 24, 5) - 0.5) * 0.24
        const d = Math.abs(x - mid) / Math.max(0.6, wide) + n
        if (d > 1.08) continue
        const heat = clamp(d * 2.5 + t * 2.3 - 0.75, 0, 4)
        p.put(f * FLAME_W + x, y, FIRE[Math.round(heat)] ?? FIRE[4], d > 0.92 ? 0.7 : 1)
      }
      // Pavesa suelta.
      p.put(f * FLAME_W + 7 + Math.sin(ph * 2) * 4, Math.max(0, 6 - (f % 4) * 2), FIRE[2], 0.85)
    }
  })
}

// ---------------------------------------------------------------- luces

/** Mancha de luz redonda, blanca y suave: se tiñe al dibujarla. */
export function lightArt(c: string, size = 64): HTMLCanvasElement {
  const cv = createCanvas(size, size)
  const g = ctx2d(cv)
  const img = g.createImageData(size, size)
  const [r, gg, b] = rgb(c)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.min(1, Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2))
    const k = (1 - d * d) * (1 - d * d)
    const i = (y * size + x) * 4
    img.data[i] = r
    img.data[i + 1] = gg
    img.data[i + 2] = b
    img.data[i + 3] = Math.round(255 * k)
  }
  g.putImageData(img, 0, 0)
  return cv
}

// ---------------------------------------------------------------- puesto de cada galería

export const POST_W = 116
export const POST_H = 76
/** Lo que hay junto al pozo: `kind` 0 = herramientas y lámparas; 1 = mesa con plano y cajas de muestras; 2 = botiquín y agua; 3 = barriles y sacos. */
export function postArt(kind: number, biome: PlayableBiomeId): HTMLCanvasElement {
  return bake(POST_W, POST_H, (p) => {
    const base = POST_H - 3
    const m = MATS[biome]
    if (kind === 0) {
      // Panel con picos, palas y cascos.
      for (const x of [6, 74] as const) post(p, x, base - 58, base, 4, WOOD, { kind: 'wood' })
      for (const y of [54, 34] as const) bar(p, 3, base - y, 77, base - y, 4, WOOD)
      for (let k = 0; k < 3; k++) {
        const x = 15 + k * 13
        bar(p, x, base - 54, x + 2, base - 16, 2, OAK)
        if (k === 1) poly(p, [[x - 3, base - 17], [x + 6, base - 17], [x + 5, base - 6], [x + 2, base - 3], [x - 2, base - 6]], STEEL)
        else poly(p, [[x - 9, base - 47], [x - 2, base - 53], [x + 4, base - 53], [x + 11, base - 46], [x + 3, base - 49], [x - 1, base - 49]], STEEL)
      }
      for (const [x, c] of [[56, AMBER], [68, ramp('#d9532f')]] as const) {
        ball(p, x, base - 44, 6, 5, c, { base: base - 42, gloss: 1 })
        p.rect(x - 7, base - 43, 15, 2, tone(c, -0.2))
        p.rect(x - 1, base - 48, 3, 3, tone(LIT, 1))
      }
      crate(p, 94, base, 26, 20, PINE, 3)
      lantern(p, 93, base - 20)
      crate(p, 60, base, 20, 14, OAK, 6)
    } else if (kind === 1) {
      // Mesa de campo: plano, taza y cajas con lo encontrado.
      bar(p, 4, base - 26, 62, base - 26, 4, WOOD)
      for (const [a, b] of [[10, 18], [18, 10], [48, 56], [56, 48]] as const) bar(p, a, base - 25, b, base, 2, OAK)
      poly(p, [[10, base - 30], [38, base - 32], [42, base - 27], [8, base - 27]], (x, y) => tone(WHITE, (x + y * 2) % 7 === 0 ? -0.4 : 0.5))
      p.rect(46, base - 33, 5, 5, tone(ramp('#d9532f'), 0.3))
      p.put(51, base - 32, tone(ramp('#d9532f'), 0))
      lantern(p, 57, base - 28)
      for (const [x, y, w, h, s] of [[82, 0, 30, 18, 4], [100, 0, 22, 14, 7], [84, 18, 24, 14, 9]] as const) crate(p, x, base - y, w, h, PINE, s)
      crystals(p, 80, base - 31, 11, ramp('#9a62e8', 1, '#2a1060', '#f4dcff'), 5, 3)
      ball(p, 90, base - 34, 3.5, 3, AMBER, { gloss: 1 })
      longBone(p, 96, base - 16, 110, base - 19, 4)
    } else if (kind === 2) {
      board(p, 8, base - 56, 24, 22, WHITE, STEEL)
      p.rect(18, base - 52, 4, 14, tone(ramp('#d9412f'), 0.1))
      p.rect(13, base - 47, 14, 4, tone(ramp('#d9412f'), 0.1))
      barrel(p, 50, base, 22, 32, ramp('#3f8fa8'), { hoops: STEEL })
      p.rect(48, base - 11, 5, 3, tone(STEEL, 0.6))
      // Banco para descansar.
      bar(p, 68, base - 14, 110, base - 14, 4, WOOD)
      for (const x of [73, 105] as const) post(p, x, base - 13, base, 4, WOOD, { kind: 'wood' })
      crate(p, 20, base, 28, 16, OAK, 4)
      lantern(p, 98, base - 16)
    } else {
      barrel(p, 14, base, 20, 28, WOOD, { hoops: IRON, wood: true })
      barrel(p, 34, base, 20, 28, WOOD, { hoops: IRON, wood: true })
      barrel(p, 24, base - 28, 18, 24, WOOD, { hoops: IRON, wood: true })
      for (const [x, y, s] of [[60, 0, 1], [78, 0, 2], [69, 11, 3]] as const) ball(p, x, base - 6 - y, 11, 7, ramp('#b99a5e', 0.95, '#4a3440', '#fff0c8'), { tex: (a, b) => (p.noise(a, b, 4, s) - 0.5) * 0.5 })
      rock(p, 102, base + 1, 13, 14, m.rock, 5)
      lantern(p, 78, base - 13)
    }
  })
}

/** Fondo del cartel de nivel: cada zona de la mina, el suyo. */
const SIGN: Readonly<Record<MineZone, string>> = { roots: '#2f6f68', stone: '#3f5f86', crystal: '#5b3f9a', ember: '#8f3420', amber: '#8a5a12' }
export const SIGN_W = 44
export const SIGN_H = 32
/** Cartel de nivel que cuelga del techo junto al ascensor. */
export function signArt(level: number, zone: MineZone): HTMLCanvasElement {
  const c = bake(SIGN_W, SIGN_H, (p) => {
    for (const x of [7, 36] as const) p.rect(x, 0, 1, 7, tone(IRON, 0.4))
    board(p, 1, 6, 42, 25, ramp(SIGN[zone], 1, '#10162c', '#f4fbe8'), ramp('#ece3cd'))
    for (const [x, y] of [[4, 9], [39, 9], [4, 27], [39, 27]] as const) p.put(x, y, tone(AMBER, 0.6))
  })
  const g = ctx2d(c)
  g.font = 'bold 20px "Courier New", monospace'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = 'rgba(8, 6, 16, 0.55)'
  g.fillText(levelText(level), 23, 21)
  g.fillStyle = '#fff4d0'
  g.fillText(levelText(level), 22, 20)
  return c
}

/** El indicador de la jaula: caja de latón sobre la puerta. El número se escribe encima al dibujar. */
export const DIAL_W = 34
export const DIAL_H = 17
export function dialArt(): HTMLCanvasElement {
  return bake(DIAL_W, DIAL_H, (p) => {
    board(p, 0, 0, DIAL_W, DIAL_H, ramp('#191426', 1, '#0a0814', '#4a3c5a'), ramp('#d6a24a', 1, '#4a2a18', '#ffe9b0'))
    for (const x of [2, DIAL_W - 3] as const) p.put(x, 2, tone(AMBER, 0.9))
  })
}

// ---------------------------------------------------------------- cavidades

const RESIN = ramp('#e89018', 1, '#6a2408', '#fff2b8')
const CORE = rgb('#fff0a0')
const HOT = rgb('#ff8a2a')
const CRYSTAL: readonly Ramp[] = [ramp('#9a62e8', 1, '#2a1060', '#f8e6ff'), ramp('#5fb6f0', 1, '#143a7a', '#f0fdff'), ramp('#f07ab8', 1, '#5a1450', '#fff0f8')]

/** Lo que hay en una cavidad: `w` = ancho (px) y `raise` = el tramo del medio, con el techo una casilla más alto. Suelo en la última fila. */
export function caveArt(kind: CaveKind, w: number, raise: number, biome: PlayableBiomeId, seed: number): LiveDestination {
  const wet = biome === 'coral_lagoon'
  const p = new Stage(w, wet)
  const m = MATS[biome]
  const low = B - MINE.tall * T + 4
  const from = (w - raise) / 2
  const roof = (x: number): number => (x > from + 6 && x < from + raise - 6 ? low - T + 2 : low)
  const along = (k: number, n: number, s: number): number => 10 + ((k + 0.5) / n) * (w - 20) + (hash(k, seed, s) - 0.5) * ((w - 20) / n) * 0.7
  const n = Math.round(w / 34)
  const pale = ramp(hex(mix(m.rock[4], rgb('#8a94b0'), 0.4)), 0.9)
  hanging(p, 8, w - 8, (x) => roof(x) - 3, kind === 'crystal' ? 20 : 26, kind === 'ember' ? ramp('#4a3a44') : kind === 'amber' ? RESIN : pale, seed, kind === 'amber' ? 8 : 10, { ink: 0.5, shadow: 0.2 })
  switch (kind) {
    case 'crystal':
      for (let k = 0; k < n; k++) {
        const r = CRYSTAL[(k + seed) % CRYSTAL.length] ?? CRYSTAL[0]
        if (!r) continue
        const x = along(k, n, 2)
        crystals(p, x, B + 1, 18 + hash(k, seed, 3) * 34, r, seed + k, 4 + (k % 3))
        p.life.push(motion('glow', x, B - 14, 54, 44, hex(r[4]), { s: k * 2 + seed }))
      }
      break
    case 'fungi': {
      const caps = [ramp('#3fd0a0', 1, '#0a4a50', '#eafff0'), ramp('#5fb0f0', 1, '#143a7a', '#f0fdff'), ramp('#c08af0', 1, '#3a1a70', '#fbe8ff')]
      const stem = ramp('#e6dcc8', 0.9, '#5a4a6a', '#ffffff')
      const dots = ramp('#f4fff0', 0.5)
      mass(p, 6, w - 6, (x) => B - 1 - 4 * Math.sin(((x - 6) / (w - 12)) * Math.PI) - (p.noise(x, 0, 9, seed) - 0.5) * 3, B + 1, m.soil, { relief: 6, seed, moss: ramp('#4f9a6a') })
      for (let k = 0; k < n * 2; k++) {
        const cap = caps[(k + seed) % 3] ?? caps[0]
        if (!cap) continue
        const h = k % 2 === 0 ? 26 + hash(k, seed, 4) * 26 : 9 + hash(k, seed, 5) * 9
        const x = along(k, n * 2, 6)
        mushroom(k % 2 ? p.front : p.back, x, B, h, h * 0.85, cap, stem, seed + k, dots)
        if (k % 2 === 0) p.life.push(motion('glow', x, B - h * 0.7, h * 1.8, h * 1.3, hex(cap[4]), { s: k + seed }))
      }
      p.life.push(motion(wet ? 'bubbles' : 'moth', w * 0.2, low, w * 0.6, 56, '#d8ffe6', { c2: '#8ff0c0', s: seed, z: 2 }))
      break
    }
    case 'spring': {
      const blue = ramp('#4fb0d8', 1, '#123a6a', '#f2ffff')
      const x = from + raise * 0.5
      if (wet) {
        for (let k = 0; k < n; k++) tubes(p, along(k, n, 3), B, 20 + hash(k, seed, 4) * 26, k % 2 ? CORAL_O : PURPLE, seed + k)
        branchCoral(p, along(0, n, 7) + 14, B + 1, 26, PINK, TIP, seed)
        anemone(p, w * 0.7, B + 1, 14, PINK, TIP, seed + 2)
        for (let k = 0; k < 3; k++) p.life.push(motion('bubbles', along(k, 3, 8), low + 6, 22, 60, '#ecfff8', { s: k + seed }))
        p.life.push(motion('glow', w / 2, B - 22, w * 0.8, 70, '#6fd8ff', { s: seed }))
        break
      }
      waterfall(p, x, roof(x), B - 7, 11, blue, seed)
      for (const s of [-1, 1] as const) for (let k = 0; k < 3; k++) rock(p, x + s * (raise * 0.3 + k * 9), B + 1, 9 - k, 11 - k * 2, m.rock, seed + k + s, { cap: ramp('#5f9a5a') })
      water(p, Math.max(12, x - raise * 0.44), Math.min(w - 12, x + raise * 0.44), B - 6, B + 1, blue, seed, { glint: rgb('#ffffff'), mirror: 0.3 })
      tuft(p.front, x - raise * 0.4, B, 14, 9, ramp('#5fae6a'), seed)
      tuft(p.front, x + raise * 0.42, B, 11, 8, ramp('#5fae6a'), seed + 2)
      p.life.push(motion('mist', x - 26, B - 16, 52, 14, '#e8fbff', { s: seed }), motion('glint', x - raise * 0.4, B - 6, raise * 0.8, 6, '#ffffff', { s: seed + 1 }), motion('drip', from + 16, roof(from + 16) + 14, 4, 50, '#bfefff', { s: seed + 3 }), motion('glow', x, B - 20, raise, 60, '#7fd4ff', { s: seed }))
      break
    }
    case 'ember': {
      const crust = rgb('#2a141c')
      lava(p, [[from + raise * 0.3, roof(from + raise * 0.3) + 2], [from + raise * 0.27, B - 40], [from + raise * 0.34, B - 20], [from + raise * 0.32, B - 4]], 5, seed, CORE, HOT, rgb('#b8331c'), crust)
      for (let k = 0; k < n; k++) fissure(p, along(k, n, 5) - 14, B - 2 - (k % 2), 26 + hash(k, seed, 6) * 16, seed + k, CORE, HOT, crust)
      for (let k = 0; k < 3; k++) rock(p, along(k, 3, 9), B + 1, 10, 9 + k * 4, ramp('#4a3a44', 1, '#170a18', '#ffb070'), seed + k)
      p.life.push(motion('glow', w / 2, B - 10, w, 80, '#ff7a2a', { s: seed }), motion('smoke', w * 0.6, B - 40, 14, 30, '#5a4a50', { s: seed + 4 }))
      break
    }
    case 'lake': {
      // Un lago quieto con plancton que brilla: el agua alumbra la gruta desde abajo.
      const deep = ramp('#1f9fb8', 1, '#06283e', '#e6fffa')
      const x0 = Math.max(9, from - 8)
      const x1 = w - x0
      const moss = ramp('#3f9a8a')
      for (const s of [0, 1] as const) for (let k = 0; k < 3; k++) rock(p, s === 0 ? x0 - 1 - k * 5 : x1 + 1 + k * 5, B + 1, 10 - k * 2, 14 - k * 3, m.rock, seed + k + s * 7, { cap: moss })
      for (let k = 0; k < n; k++) crystals(p, along(k, n, 2), B - 8, 9 + hash(k, seed, 3) * 13, CRYSTAL[1] ?? RESIN, seed + k, 3)
      water(p, x0, x1, B - 11, B + 1, deep, seed, { glint: rgb('#eafffb'), mirror: 0.45, calm: 0.7 })
      for (let k = 0; k < Math.round((x1 - x0) / 9); k++) p.put(Math.round(x0 + 4 + hash(k, seed, 7) * (x1 - x0 - 8)), Math.round(B - 9 + hash(k, seed, 8) * 8), rgb(k % 3 === 0 ? '#ffffff' : '#7ff6e6'))
      p.life.push(
        motion('glow', w / 2, B - 12, w * 0.95, 74, '#38e0e0', { s: seed }),
        motion('glint', x0 + 4, B - 10, x1 - x0 - 8, 9, '#d8fffa', { s: seed + 1 }),
        motion(wet ? 'bubbles' : 'moth', x0 + 6, low + 6, x1 - x0 - 12, 56, '#a8fff0', { c2: '#4fd8e8', s: seed + 2, z: 2 }),
      )
      if (!wet) p.life.push(motion('drip', w / 2, roof(w / 2) + 14, 4, 48, '#bff6ff', { s: seed + 3 }))
      break
    }
    case 'amber': {
      // La resina de un bosque entero: carámbanos, gotas grandes con un bicho dentro y charcos que se hicieron piedra.
      mass(p, 8, w - 8, (x) => B - 3 - 7 * Math.sin(((x - 8) / (w - 16)) * Math.PI) - (p.noise(x, 0, 11, seed) - 0.5) * 5, B + 1, ramp('#a8641c', 1, '#3a1408', '#ffd884'), { relief: 5, seed })
      for (let k = 0; k < n; k++) crystals(p, along(k, n, 2), B, 15 + hash(k, seed, 3) * 26, RESIN, seed + k, 4)
      const drops = Math.max(2, Math.round(n * 0.7))
      for (let k = 0; k < drops; k++) {
        const x = along(k, drops, 4)
        const r = 8 + hash(k, seed, 5) * 6
        const y = B - 12 - hash(k, seed, 6) * 14
        ball(p, x, y, r, r * 1.2, RESIN, { gloss: 1 })
        // Una libélula a contraluz: el cuerpo a lo largo y las cuatro alas abiertas.
        const cx = Math.round(x)
        const cy = Math.round(y)
        const lean = k % 2 === 0 ? 1 : -1
        for (let q = -5; q <= 6; q++) p.put(cx + Math.round((q * lean) / 4), cy + q, rgb(q === -5 ? '#2a0e04' : '#4a1c08'))
        p.put(cx - lean * 2, cy - 5, rgb('#2a0e04'))
        for (let q = 2; q <= 5; q++) for (const s of [-1, 1] as const) {
          p.put(cx + s * q - lean, cy - 3 - Math.floor(q / 3), rgb('#9a4c12'))
          p.put(cx + s * q, cy + Math.floor(q / 4), rgb('#9a4c12'))
        }
        p.life.push(motion('glow', x, y, r * 4.4, r * 4, '#ffb43c', { s: k * 2 + seed }))
      }
      p.life.push(motion('glow', w / 2, B - 22, w, 84, '#ff9d1e', { s: seed }), motion('sparkle', 14, low + 8, w - 28, 50, '#fff0b8', { s: seed + 3, z: 2 }))
      break
    }
  }
  return p.finish()
}


// ---------------------------------------------------------------- borde del corte y murciélago

export const LIP_W = 240
/** Donde el suelo de la superficie se corta: mantillo con raíces y guijarros que asoman. */
export function lipArt(biome: PlayableBiomeId): HTMLCanvasElement {
  const m = MATS[biome]
  const p = new Painter(LIP_W, 26, true)
  const top = (x: number): number => 5 + (p.noise(x, 0, 12, 3) - 0.5) * 7 + (p.noise(x, 0, 4, 5) - 0.5) * 3
  const low = (x: number): number => 15 + (p.noise(x, 40, 10, 7) - 0.5) * 8 + (p.noise(x, 40, 3, 9) - 0.5) * 3
  for (let x = 0; x < LIP_W; x++) for (let y = Math.round(top(x)); y < low(x); y++) {
    const t = (y - top(x)) / (low(x) - top(x))
    p.put(x, y, tone(m.soil, (y - top(x) < 1 ? 0.35 : -0.35 - t * 0.3) + (p.noise(x, y, 4, 11) - 0.5) * 0.7))
  }
  // Raíces finas hacia abajo.
  const root = ramp(hex(mix(m.bark[3], rgb('#c8a878'), 0.35)), 0.9)
  for (let k = 0; k < 15; k++) {
    let x = 5 + k * 16 + (hash(k, 3, 2) - 0.5) * 10
    const len = 5 + hash(k, 4, 2) * 9
    for (let j = 0; j < len; j++) {
      x += (hash(k, j, 5) - 0.5) * 1.6
      p.put(x, low(x) - 3 + j, tone(root, 0.25 - j * 0.06), 1 - (j / len) * 0.5)
    }
  }
  for (let k = 0; k < 9; k++) ball(p, 12 + k * 26 + hash(k, 8, 1) * 12, 9 + hash(k, 9, 1) * 5, 2 + hash(k, 7, 1) * 2, 1.8 + hash(k, 6, 1), m.rock)
  return p.canvas()
}

export const BAT_W = 19
export const BAT_H = 12
/** Murciélago en tres posturas de vuelo. */
export function batArt(): HTMLCanvasElement {
  const fur = ramp('#4a3a4e', 1, '#120c1a', '#b8a0b8')
  return bake(BAT_W * 3, BAT_H, (p) => {
    for (let f = 0; f < 3; f++) {
      const x0 = f * BAT_W + 9
      const lift = [-4, 0, 3][f] ?? 0
      p.begin()
      for (const s of [-1, 1] as const) {
        poly(p, [[x0 + s, 5], [x0 + s * 4, 5 + lift], [x0 + s * 8, 6 + lift], [x0 + s * 6, 8 + lift * 0.5], [x0 + s * 4, 7.5 + lift * 0.3], [x0 + s * 2, 8]], (_x, y) => tone(fur, y < 5 + lift ? 0.3 : -0.25), { bare: true })
      }
      ball(p, x0, 6, 1.8, 2.6, fur, { bare: true })
      p.rect(x0 + 1, 3, 2, 2, tone(fur, 0.2))
      p.put(x0 + 1, 2, tone(fur, 0))
      p.put(x0 + 2, 4, [255, 214, 120])
      p.end({ ink: 0.55, shadow: 0 })
    }
  })
}
