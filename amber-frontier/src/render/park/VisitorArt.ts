import { AMBER, awning, ball, bar, DARK_STEEL, dome, door, GLASS, LIT, OAK, pane, PINE, poly, post, rail, roof, wall, WHITE } from '../art/build'
import { clump } from '../art/nature'
import { clamp, Painter, ramp, tone, type RGB } from '../art/Painter'
import { motion } from '../Motion'
import { BONE, CREAM, emblem, FERN, LEAF, LEAF_D, PINK, RED, SHINGLE, STONE, TEAL, VERDIGRIS, YEL } from './parkKit'
import { mountSmall } from './MuseumFacade'
import { fan, lookOf, shade } from './people'

/**
 * Centro de Visitantes, en el paseo (16 px por persona): treinta y cuatro metros de fachada con tres
 * cuerpos —el restaurante de dos plantas con su terraza, la gran nave de vidrio donde cuelga el esqueleto
 * y el auditorio bajo cúpula de cobre—.
 */
export const VISITOR_W = 316

const DUSK_IN: RGB = [92, 58, 62]
const DAY_IN: RGB = [52, 84, 104]

export function visitorCenter(p: Painter, x: number, B: number, on: boolean): void {
  restaurant(p, x, B, on)
  auditorium(p, x + 204, B, on)
  nave(p, x + 150, B, on)
}

/** Restaurante: planta baja acristalada, balcón con comensales, tejado con buhardillas y terraza delante. */
function restaurant(p: Painter, x: number, B: number, on: boolean): void {
  const x1 = x + 112
  wall(p, x + 44, B - 62, x + 53, B - 44, 'stone', STONE, { size: 4, seed: 12 })
  wall(p, x + 6, B - 43, x1, B, 'plank', PINE, { size: 4, eave: 4, seed: 3 })
  wall(p, x + 6, B - 6, x1, B, 'stone', STONE, { size: 5, seed: 6 })
  // Planta alta: ventanales y balcón corrido.
  for (let i = 0; i < 5; i++) pane(p, x + 13 + i * 18, B - 39, 12, 11, { lit: on, cols: 2, frame: OAK })
  // Planta baja: cristalera con las mesas puestas y gente comiendo.
  p.begin()
  p.rect(x + 10, B - 21, 84, 16, tone(OAK, 0.1))
  p.end({ ink: 0.5, shadow: 0.15 })
  p.area(x + 12, B - 19, x + 92, B - 6, (a, b) => ((a - x - 12) % 16 === 0 ? tone(OAK, 0.3) : tone(on ? LIT : GLASS, on ? 0.45 - (b - B + 19) * 0.05 : -0.35 + ((a + b) % 21 < 4 ? 0.55 : 0))))
  for (let i = 0; i < 5; i++) {
    const a = x + 15 + i * 16
    p.rect(a + 3, B - 10, 8, 1, on ? DUSK_IN : tone(CREAM, 0.4))
    p.rect(a + 6, B - 9, 2, 3, on ? DUSK_IN : DAY_IN)
    shade(p, a, B - 5, i * 3 + 1, on ? DUSK_IN : DAY_IN)
  }
  p.begin()
  p.rect(x + 2, B - 27, x1 - x, 3, tone(OAK, 0.35))
  p.rect(x + 2, B - 27, x1 - x, 1, tone(OAK, 0.8))
  p.end({ ink: 0.55, shadow: 0.4 })
  rail(p, x + 3, x1 - 1, B - 33, 6, WHITE, 5, { ink: 0.35, shadow: 0.1 })
  for (const [d, k] of [[16, 4], [30, 7], [52, 9], [71, 12], [88, 15]] as const) fan(p, x + d, B - 27, lookOf(k, 5), false)
  // Jardineras del balcón.
  for (let i = 0; i < 6; i++) clump(p, x + 8 + i * 18, B - 27, 5, 2.4, i % 2 ? LEAF : FERN, i + 50, { leaf: 2, ragged: 0.8, dots: i % 2 ? PINK : RED, dotAmount: 0.3 })
  // Tejado con dos buhardillas.
  roof(p, x, x1 + 3, B - 58, B - 42, 10, 'shingle', SHINGLE, { seed: 10 })
  for (const d of [26, 74]) {
    wall(p, x + d - 7, B - 56, x + d + 7, B - 45, 'plaster', CREAM, { seed: d })
    pane(p, x + d - 3, B - 54, 6, 7, { lit: on, frame: OAK, cols: 2 })
    roof(p, x + d - 10, x + d + 9, B - 65, B - 56, 9, 'shingle', SHINGLE, { seed: d + 1 })
  }
  // Letrero de cubiertos y toldo de la terraza.
  awning(p, x + 8, x + 96, B - 24, 4, RED, CREAM, { stripe: 6, flare: 1 })
  // Terraza: tres mesas con sombrilla.
  for (const [i, r] of [RED, AMBER, TEAL].entries()) {
    const sx = x - 4 + i * 32
    post(p, sx, B - 17, B + 2, 1, WHITE)
    awning(p, sx - 8, sx + 9, B - 21, 5, r, CREAM, { stripe: 3, flare: 1 })
    p.begin()
    p.rect(sx - 5, B - 5, 11, 1, tone(PINE, 0.7))
    p.rect(sx, B - 4, 1, 6, tone(PINE, -0.3))
    p.rect(sx - 9, B - 4, 3, 1, tone(OAK, 0.4))
    p.rect(sx + 7, B - 4, 3, 1, tone(OAK, 0.4))
    p.end({ ink: 0.5, shadow: 0 })
    p.rect(sx - 3, B - 7, 1, 2, tone(WHITE, 0.6))
    p.rect(sx + 3, B - 7, 1, 2, tone(AMBER, 0.6))
  }
}

/** Nave central: hastial de vidrio de siete metros con cerchas de madera y un tiranosaurio colgado dentro. */
function nave(p: Painter, x: number, B: number, on: boolean): void {
  const apex = B - 74
  const hw = 42
  const top = (px: number): number => apex + 5 + Math.max(0, Math.abs(px - x) - 1) * 1.02
  poly(p, [[x - hw, B], [x - hw, B - 28], [x, apex + 4], [x + hw, B - 28], [x + hw, B]], (px, y) => {
    const shine = (px + y * 0.7 + 400) % 34
    return tone(on ? LIT : GLASS, on ? 0.6 - (y - apex) * 0.012 : -0.28 + (y - apex) * 0.008 + (shine < 6 ? 0.5 : shine > 9 && shine < 12 ? 0.35 : 0))
  })
  // Galería interior con barandilla y gente a dos alturas.
  const inner = on ? DUSK_IN : DAY_IN
  p.rect(x - hw + 3, B - 26, hw * 2 - 5, 2, tone(OAK, 0.2))
  for (const [d, k] of [[-37, 3], [-28, 8], [26, 5], [34, 11]] as const) shade(p, x + d, B - 26, k, inner)
  for (const [d, k] of [[-36, 2], [-24, 6], [20, 13], [31, 9]] as const) shade(p, x + d, B, k, inner)
  // Esqueleto suspendido, con sus cables.
  for (const d of [-11, 9]) p.line(x + d, top(x + d) + 5, x + d, B - 44, 1, tone(DARK_STEEL, 0.4))
  mountSmall(p, 'trex', x - 1, B - 28, 48, 25, on ? ramp('#5a3a34') : BONE)
  // Madera: pies derechos, tirantes y cumbrera.
  for (const u of [-28, -14, 14, 28]) bar(p, x + u, B, x + u, top(x + u), 1.4, OAK, { ink: 0, shadow: 0 })
  for (const y of [B - 28, B - 47]) {
    const w = Math.min(hw, (y - apex - 5) / 1.02)
    bar(p, x - w, y, x + w, y, y === B - 28 ? 2.4 : 1.4, OAK, { ink: 0.35, shadow: 0 })
  }
  bar(p, x - hw - 9, B - 19, x + 2, apex - 3, 4.4, PINE)
  bar(p, x + hw + 9, B - 19, x - 2, apex - 3, 4.4, PINE)
  for (const s of [-1, 1] as const) ball(p, x + s * (hw + 9), B - 19, 2.6, 2.6, AMBER, { gloss: 0.6 })
  emblem(p, x, apex + 17, 5)
  door(p, x, B, 22, 21, OAK, { frame: PINE, double: true, glass: 0.72, lit: on })
  awning(p, x - 17, x + 18, B - 27, 6, TEAL, CREAM, { stripe: 5, flare: 3 })
  for (const s of [-1, 1] as const) {
    clump(p, x + s * 24, B, 8, 6, LEAF, 21 + s, { leaf: 3, dots: PINK, dotAmount: 0.18 })
    post(p, x + s * 47, B - 66, B, 1, WHITE)
  }
  p.life.push(motion('flag', x - 46, B - 66, 15, 8, '#f0b43c', { c2: '#d08a24', s: 1, z: 0 }), motion('flag', x + 48, B - 66, 15, 8, '#2f9f96', { c2: '#1f7a78', s: 4, z: 0 }))
}

/** Auditorio: tambor de piedra con carteleras y cúpula de cobre con óculo. */
function auditorium(p: Painter, x: number, B: number, on: boolean): void {
  const cx = x + 60
  const hw = 46
  wall(p, x - 14, B - 30, x + 24, B, 'plank', PINE, { size: 4, eave: 4, seed: 23 })
  roof(p, x - 16, x + 26, B - 40, B - 29, 5, 'shingle', SHINGLE, { seed: 24 })
  for (let i = 0; i < 2; i++) pane(p, x + i * 12 - 4, B - 22, 7, 11, { lit: on, cols: 2, frame: OAK, sill: true })
  dome(p, cx, B - 45, hw - 4, 27, VERDIGRIS, { ribs: 9, rings: 3, frame: VERDIGRIS })
  p.begin()
  p.area(cx - 7, B - 79, cx + 8, B - 70, (px, y) => ((px - cx + 7) % 4 === 0 || y === B - 79 ? tone(WHITE, 0.4) : tone(on ? LIT : GLASS, 0.2)))
  p.end({ ink: 0.5, shadow: 0.1 })
  ball(p, cx, B - 81, 2, 3, AMBER, { gloss: 0.8 })
  // Tambor: sillería con pilastras curvadas.
  p.begin()
  p.area(cx - hw, B - 43, cx + hw + 1, B, (px, y) => {
    const u = (px - cx) / hw
    const a = (Math.asin(clamp(u, -1, 1)) / Math.PI + 0.5) * 9
    const k = a - Math.floor(a)
    const s = p.relief(px, y, 5, 27) * 0.5 - u * 0.5
    if (k < 0.13) return tone(CREAM, 0.5 - u * 0.5)
    return tone(STONE, 0.12 + s + ((y - B + 43) % 7 === 0 ? -0.4 : 0))
  })
  p.end({ ink: 0.6, shadow: 0.3 })
  p.begin()
  p.rect(cx - hw - 3, B - 47, hw * 2 + 7, 5, tone(CREAM, 0.2))
  p.rect(cx - hw - 3, B - 47, hw * 2 + 7, 1, tone(CREAM, 0.8))
  p.end({ ink: 0.55, shadow: 0.4 })
  for (let i = -8; i <= 8; i++) p.rect(cx + i * 5 - 1, B - 45, 2, 1, on ? [255, 238, 170] : tone(AMBER, 0.1))
  // Carteleras: la cresta de un triceratops, un cuello largo al sol y un pterosaurio.
  const show = [['#e2574c', 0], ['#f0b43c', 1], ['#3f8fd0', 2]] as const
  for (const [c, k] of show) {
    const px = cx - 31 + k * 25
    const r = ramp(c)
    p.begin()
    p.rect(px - 1, B - 35, 14, 22, tone(DARK_STEEL, 0.3))
    p.area(px, B - 34, px + 12, B - 14, (_x, y) => tone(r, 0.4 - (y - B + 34) * 0.045))
    p.end({ ink: 0.55, shadow: 0.25 })
    const dark = tone(r, -1)
    if (k === 0) {
      ball(p, px + 6, B - 23, 4.5, 4.5, CREAM, { bare: true })
      p.line(px + 6, B - 24, px + 1, B - 30, 1, dark)
      p.line(px + 8, B - 24, px + 11, B - 30, 1, dark)
      p.rect(px + 4, B - 23, 1, 2, dark)
    } else if (k === 1) {
      ball(p, px + 8, B - 28, 3, 3, CREAM, { bare: true })
      p.line(px + 3, B - 16, px + 4, B - 27, 2, dark)
      p.rect(px + 4, B - 29, 4, 2, dark)
      p.rect(px + 1, B - 17, 8, 3, dark)
    } else {
      p.line(px + 6, B - 23, px + 1, B - 28, 2, tone(CREAM, 0.4))
      p.line(px + 6, B - 23, px + 11, B - 28, 2, tone(CREAM, 0.4))
      p.rect(px + 5, B - 24, 3, 5, tone(CREAM, 0.7))
    }
  }
  // Escalinata y taquilla con marquesina.
  for (let s = 0; s < 3; s++) {
    p.begin()
    p.rect(cx - 26 - s * 2, B - 3 + s, 53 + s * 4, 1, tone(CREAM, 0.6 - s * 0.3))
    p.end({ ink: 0.3, shadow: 0 })
  }
  clump(p, cx - hw + 3, B, 9, 6, LEAF, 31, { leaf: 3, dots: YEL, dotAmount: 0.18 })
  clump(p, cx + hw - 3, B, 9, 6, LEAF_D, 32, { leaf: 3, dots: PINK, dotAmount: 0.15 })
}
