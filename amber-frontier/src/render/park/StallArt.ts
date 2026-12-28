import type { StallId } from '../../game/park/Sanctuary'
import type { SpeciesId } from '../../game/speciesCatalog'
import { AMBER, awning, ball, barrel, board, crate, DARK_STEEL, GLASS, LIT, OAK, pane, PINE, poly, post, roof, STEEL, wall, WHITE } from '../art/build'
import { clump } from '../art/nature'
import { Painter, ramp, tone, type Ramp } from '../art/Painter'
import { emblem } from '../Crest'
import { BONE, BULB, CREAM, FERN, GREEN, INDOOR, LEAF, PINK, RED, SHINGLE, STONE, TEAL } from './parkKit'
import { fan, lookOf } from './people'
import { favoriteWindow } from './ViewArt'

/**
 * Puestos de la plaza (16 px por persona), de catorce metros: la cafetería con su barra, su horno y su
 * terraza, y la tienda de recuerdos con escaparate, percheros y peluches gigantes. Crecen por niveles (1–5).
 */
export const STALL_W = 128
export const STALL_H = 66

const PLUSH = ramp('#6ab87a', 0.9, '#1c4a4a', '#e4ffd8')

export function stallArt(kind: StallId, level: number, on = false, favorite: SpeciesId | null = null): HTMLCanvasElement {
  const p = new Painter(STALL_W, STALL_H)
  const B = STALL_H - 1
  if (kind === 'cafe') cafe(p, B, level, on)
  else shop(p, B, level, on, favorite)
  // Guirnalda de bombillas entre postes, desde el nivel 3.
  if (level >= 3) {
    for (const x of [3, 124]) post(p, x, B - 34, B, 1, DARK_STEEL)
    for (let i = 0; i <= 20; i++) {
      const u = i / 20
      const x = 3 + u * 121
      const y = B - 34 + Math.sin(u * Math.PI * 3) ** 2 * 4
      p.put(x, y, [60, 50, 60])
      if (i % 2) p.rect(x, y + 1, 2, 2, on ? BULB : i % 4 === 1 ? tone(AMBER, 0.6) : tone(CREAM, 0.6))
    }
  }
  return p.canvas()
}

/** Dependiente tras el mostrador, de medio cuerpo. */
function clerk(p: Painter, x: number, base: number, skin: string, hat: Ramp, shirt: Ramp): void {
  p.begin()
  p.rect(x, base - 10, 4, 4, tone(ramp(skin, 0.8), 0.3))
  p.rect(x - 1, base - 12, 6, 2, tone(hat, 0.4))
  p.rect(x - 2, base - 6, 8, 6, tone(shirt, 0.1))
  p.rect(x, base - 5, 4, 5, tone(CREAM, 0.4))
  p.end({ ink: 0.5, shadow: 0 })
}

function cafe(p: Painter, B: number, level: number, on: boolean): void {
  // Horno de piedra con chimenea y quiosco de barra larga.
  wall(p, 8, B - 46, 17, B - 28, 'stone', STONE, { size: 4, seed: 2 })
  wall(p, 6, B - 30, 80, B, 'plank', OAK, { size: 4, l: -0.42, seed: 3 })
  // Estantes con tazas, botes y botellas; pizarra del menú.
  for (const y of [B - 24, B - 19]) {
    p.rect(20, y + 1, 42, 1, tone(PINE, 0.4))
    for (let x = 21; x < 61; x += 4) if (Math.abs(x - 46) > 5) p.rect(x, y - 2, 2, 3, tone([AMBER, TEAL, CREAM, PINK][(x + y) % 4] ?? AMBER, 0.2))
  }
  p.begin()
  p.rect(64, B - 27, 12, 11, tone(ramp('#33443c'), 0.1))
  for (const [y, w] of [[B - 25, 8], [B - 22, 6], [B - 19, 8]] as const) p.rect(66, y, w, 1, tone(CREAM, 0.4))
  p.end({ ink: 0.5, shadow: 0 })
  // Boca del horno con el fuego.
  p.begin()
  p.area(8, B - 24, 19, B - 13, (x, y) => (Math.hypot((x - 13) / 5.5, (y - B + 14) / 9) > 1 ? null : Math.hypot((x - 13) / 3.8, (y - B + 14) / 6.6) > 1 ? tone(STONE, 0.3) : y > B - 17 ? BULB : tone(RED, -0.6)))
  p.end({ ink: 0.55, shadow: 0 })
  clerk(p, 29, B - 14, '#c68a56', WHITE, RED)
  clerk(p, 47, B - 14, '#f0c8a0', WHITE, RED)
  for (const x of [6, 80]) post(p, x, B - 33, B, 3, PINE, { kind: 'wood' })
  // Barra con cafetera, bollos bajo campana y taburetes.
  wall(p, 4, B - 13, 82, B, 'plank', PINE, { size: 5, seed: 8 })
  p.begin()
  p.rect(2, B - 15, 82, 2, tone(PINE, 0.75))
  p.end({ ink: 0.55, shadow: 0.35 })
  p.begin()
  p.rect(58, B - 24, 13, 9, tone(STEEL, 0.25))
  p.rect(58, B - 24, 13, 2, tone(RED, 0.3))
  p.rect(60, B - 20, 3, 2, tone(DARK_STEEL, -0.4))
  p.rect(66, B - 20, 3, 2, tone(DARK_STEEL, -0.4))
  p.end({ ink: 0.5, shadow: 0.2 })
  p.begin()
  p.area(18, B - 21, 28, B - 15, (x, y) => (Math.hypot((x - 22.5) / 5, (y - B + 15) / 6) > 1 ? null : y > B - 18 ? tone(AMBER, (x % 3) * 0.3 - 0.2) : tone(GLASS, 0.5)))
  p.end({ ink: 0.45, shadow: 0 })
  for (const x of [38, 42]) {
    p.begin()
    p.rect(x, B - 18, 3, 3, tone(WHITE, 0.5))
    p.end({ ink: 0.45, shadow: 0 })
  }
  for (const x of [14, 28, 42, 56, 70]) {
    p.begin()
    p.rect(x, B - 7, 6, 2, tone(RED, 0.3))
    p.rect(x + 2, B - 5, 2, 5, tone(DARK_STEEL, 0.1))
    p.end({ ink: 0.5, shadow: 0.1 })
  }
  roof(p, 4, 82, B - 44, B - 36, 9, 'shingle', SHINGLE, { seed: 6 })
  awning(p, 1, 86, B - 36, 9, RED, CREAM, { stripe: 6, flare: 3 })
  // Taza gigante humeante en lo alto.
  p.begin()
  p.rect(36, B - 54, 13, 9, tone(CREAM, 0.4))
  p.rect(37, B - 45, 11, 1, tone(CREAM, -0.3))
  p.rect(49, B - 52, 3, 1, tone(CREAM, 0.2))
  p.rect(51, B - 51, 1, 3, tone(CREAM, 0))
  p.rect(49, B - 48, 3, 1, tone(CREAM, -0.2))
  p.rect(37, B - 53, 11, 1, tone(OAK, -0.3))
  p.rect(36, B - 50, 13, 2, tone(RED, 0.2))
  p.end({ ink: 0.55, shadow: 0.2 })
  if (level >= 2) {
    // Terraza: dos mesas con sombrilla, sillas y clientela.
    for (const [x, r, k] of [[96, AMBER, 3], [115, TEAL, 8]] as const) {
      post(p, x, B - 22, B, 1, WHITE)
      awning(p, x - 8, x + 9, B - 26, 5, r, CREAM, { stripe: 3, flare: 1 })
      fan(p, x - 9, B - 1, lookOf(k, 9), false)
      p.begin()
      p.rect(x - 5, B - 8, 11, 2, tone(PINE, 0.6))
      p.rect(x, B - 6, 1, 6, tone(OAK, -0.2))
      p.end({ ink: 0.5, shadow: 0.2 })
      p.rect(x + 2, B - 10, 2, 2, tone(WHITE, 0.6))
    }
  }
  if (level >= 4) {
    // Tablero de caballete y barril de limonada.
    poly(p, [[86, B], [88, B - 14], [93, B - 14], [94, B]], ramp('#33443c'), { l: 0.1 })
    for (const [y, w] of [[B - 11, 3], [B - 8, 2], [B - 5, 3]] as const) p.rect(89, y, w, 1, tone(CREAM, 0.4))
  }
  if (level >= 5) finery(p, B, 2, 84, 42)
  if (on) p.rect(8, B - 38, 70, 1, tone(LIT, 0.3))
}

function shop(p: Painter, B: number, level: number, on: boolean, favorite: SpeciesId | null): void {
  // Casita de tablas verdes con escaparate en esquina.
  wall(p, 6, B - 32, 84, B, 'siding', GREEN, { size: 4, eave: 4, seed: 5 })
  wall(p, 5, B - 5, 85, B, 'stone', STONE, { size: 4, seed: 6 })
  pane(p, 10, B - 25, 38, 18, { lit: on, frame: CREAM, cols: 2 })
  // Tras el cristal, tu Favorito; sin él, los recuerdos de siempre.
  if (favorite) favoriteWindow(p, favorite, 11, B - 24, 36, 16, on)
  else souvenirs(p, B)
  // Puerta abierta con el dependiente y ventanuco.
  p.begin()
  p.rect(53, B - 24, 15, 24, tone(OAK, -0.2))
  p.rect(55, B - 22, 11, 22, on ? tone(INDOOR, 0.2) : [58, 44, 52])
  p.end({ ink: 0.55, shadow: 0.2 })
  clerk(p, 59, B - 5, '#e0ac7c', OAK, GREEN)
  p.rect(57, B - 5, 8, 5, tone(DARK_STEEL, -0.3))
  pane(p, 73, B - 23, 8, 10, { lit: on, frame: CREAM, cols: 2, sill: true })
  roof(p, 2, 88, B - 46, B - 32, 12, 'shingle', TEAL, { seed: 9 })
  awning(p, 7, 51, B - 30, 5, GREEN, CREAM, { stripe: 5, flare: 2 })
  // Rótulo: el gran amonites dorado.
  board(p, 53, B - 34, 17, 8, OAK, AMBER)
  ball(p, 61, B - 31, 3, 2.8, BONE, { tex: (_, __, dx, dy) => (Math.floor(Math.atan2(dy, dx) * 1.5 + Math.hypot(dx, dy) * 3) % 2 ? -0.5 : 0.2), bare: true })
  ball(p, 26, B - 50, 7, 6.6, AMBER, { gloss: 0.6, tex: (_, __, dx, dy) => (Math.floor(Math.atan2(dy, dx) * 1.6 + Math.hypot(dx, dy) * 5) % 2 ? -0.45 : 0.2) })
  if (level >= 2) {
    // Perchero con sombreros y cajón de fósiles a granel.
    post(p, 93, B - 21, B, 1, OAK)
    for (const [d, y, r] of [[-4, 20, RED], [3, 18, CREAM], [-3, 13, TEAL], [3, 11, AMBER]] as const) {
      p.rect(93 + d - 2, B - y, 6, 1, tone(r, 0.2))
      p.rect(93 + d - 1, B - y - 2, 4, 2, tone(r, 0.5))
    }
    crate(p, 99, B, 13, 7, PINE, 4)
    for (let i = 0; i < 4; i++) ball(p, 102 + i * 2.8, B - 8, 1.8, 1.6, i % 2 ? BONE : AMBER, { bare: true })
  }
  if (level >= 4) {
    // Peluche gigante de triceratops para hacerse la foto.
    ball(p, 112, B - 9, 9, 8.5, PLUSH, { l: 0.05 })
    for (const x of [106, 117]) ball(p, x, B - 2, 3, 3, PLUSH, { end: { ink: 0.5, shadow: 0 } })
    ball(p, 118, B - 17, 7, 7.5, PINK, { tex: (_, __, dx, dy) => (Math.floor((Math.atan2(dy, dx) + 4) * 2.4) % 2 ? -0.25 : 0.2) })
    ball(p, 120, B - 14, 5, 4.6, PLUSH)
    for (const [x, y] of [[117, 20], [122, 20], [124, 13]] as const) p.rect(x, B - y, 1, 4, tone(CREAM, 0.8))
    p.rect(119, B - 16, 2, 2, [20, 18, 36])
  }
  if (level >= 5) finery(p, B, 4, 86, 44)
}

/** Ámbares, amonites, cráneo y camisetas del escaparate. */
function souvenirs(p: Painter, B: number): void {
  for (const x of [14, 19]) ball(p, x, B - 10, 2, 2.2, AMBER, { gloss: 0.9, end: { ink: 0.5, shadow: 0 } })
  ball(p, 25, B - 11, 3, 3, BONE, { tex: (_, __, dx, dy) => (Math.floor(Math.atan2(dy, dx) * 2 + Math.hypot(dx, dy) * 3) % 2 ? -0.35 : 0.2), end: { ink: 0.5, shadow: 0 } })
  poly(p, [[32, B - 8], [32, B - 13], [38, B - 15], [44, B - 11], [44, B - 8]], BONE)
  p.rect(35, B - 12, 2, 2, [40, 28, 40])
  for (const [x, r] of [[13, RED], [22, TEAL], [32, AMBER], [41, PINK]] as const) {
    p.rect(x, B - 23, 5, 6, tone(r, 0.2))
    p.rect(x - 1, B - 23, 7, 2, tone(r, 0.5))
    p.put(x + 2, B - 20, tone(CREAM, 0.7))
  }
}

/** Nivel 5: macetones floridos, cubierta con flores y el emblema dorado. */
function finery(p: Painter, B: number, x0: number, x1: number, cx: number): void {
  for (const x of [x0, x1]) {
    barrel(p, x, B, 7, 6, OAK, { wood: true })
    clump(p, x, B - 7, 5, 4, LEAF, x, { leaf: 3, dots: PINK, dotAmount: 0.25 })
  }
  for (let i = 0; i < 7; i++) clump(p, cx - 26 + i * 9, B - 36, 5, 2.4, i % 2 ? LEAF : FERN, i + 70, { leaf: 2, ragged: 0.8, dots: i % 2 ? PINK : AMBER, dotAmount: 0.28 })
  emblem(p, cx + 24, B - 42, 3)
}
