import { AMBER, bar, DARK_STEEL, GLASS, OAK, STEEL } from '../art/build'
import { Painter, ramp, tone, type Ramp } from '../art/Painter'
import { RUBBER } from '../vehicles/kit'
import { CORAL, CREAM, GREEN, LEAF, PINK, PURPLE, RED, TEAL, YEL } from './parkKit'

/**
 * Gente que pasea por el parque, a 16 px por adulto (1,75 m): familias, parejas, colegios, cochecitos, sillas de
 * ruedas, fotógrafos, científicos y el personal. Cada tira lleva cuatro fases del paso y una quieta.
 */
export const WALK_W = 48
export const WALK_H = 32
/** Fase quieta de la tira; las cuatro primeras son el paso. */
export const STAND = 4
/** De cara a quien mira: al darse la vuelta. */
export const FRONT = 5
const BASE = WALK_H - 2
const AX = 22

const BLUE = ramp('#3f8fd0')
const NAVY = ramp('#3a4a78')
const DENIM = ramp('#5678a8')
const KHAKI = ramp('#c8a870')
const BROWN = ramp('#7a5236')
const GREY = ramp('#8a94a4')
const BLACK = ramp('#3a3a4c')
const WHITE = ramp('#f4f1ea', 0.8)
const OLIVE = ramp('#7c9048')
const SHOE = ramp('#5a4438', 0.8)
const S1 = ramp('#f3cfa8', 0.8)
const S2 = ramp('#d49c68', 0.8)
const S3 = ramp('#9a6238', 0.8)
const S4 = ramp('#6e4428', 0.8)
const H1 = ramp('#2c2018', 0.8)
const H2 = ramp('#8a5a2c', 0.8)
const H3 = ramp('#e0b050', 0.8)
const H4 = ramp('#c0502c', 0.8)
const H5 = ramp('#c8c8d0', 0.7)

type Hair = 'short' | 'long' | 'bun' | 'curly' | 'bald' | 'cap' | 'hat' | 'top' | 'veil'
type Arm = 'swing' | 'fore' | 'up' | 'face' | 'back' | 'none'

interface Body {
  readonly shirt: Ramp
  readonly pants: Ramp
  readonly skin: Ramp
  readonly hair: Ramp
  readonly style: Hair
  readonly hat?: Ramp
  readonly skirt?: boolean
  readonly coat?: Ramp
  readonly beard?: boolean
  readonly shoe?: Ramp
  /** Estatura en px: 16 = 1,75 m. */
  readonly h?: number
}

/** Persona de lado mirando a la derecha; `x` es su eje y `f` la fase. Devuelve la altura de la mano. */
function person(p: Painter, x: number, b: Body, f: number, arm: Arm = 'swing', lean = 0, base = BASE): number {
  const h = b.h ?? 16
  const front = f === FRONT
  if (front && arm !== 'none') arm = 'swing'
  const torso = Math.round((h - 4) * 0.5)
  const n = h - 4 - torso
  const up = f === 1 || f === 3 ? 1 : 0
  const hip = base - n - up
  const s = n >= 5 ? 2 : 1
  const shoe = b.shoe ?? SHOE
  const limb = (x0: number, dx: number, len: number, l: number): void => {
    for (let i = 0; i < len; i++) {
      const lx = x0 + Math.round((dx * i) / Math.max(1, len - 1))
      p.rect(lx, hip + i, 2, 1, i === len - 1 ? tone(shoe, l) : tone(b.skirt && i > 1 ? b.skin : b.pants, l - i * 0.05))
      if (i === len - 1) p.put(lx + 2, hip + i, tone(shoe, l - 0.2))
    }
  }
  const len = n + up
  p.begin()
  // Pierna de atrás, pierna de delante.
  limb(x - 1 + (f === STAND ? 1 : front ? 2 : 0), f === 0 ? -s : f === 2 ? s : f === 1 ? -1 : 0, f === 1 ? len - 1 : len, -0.45)
  limb(x - (front ? 2 : 1), f === 0 ? s : f === 2 ? -s : f === 3 ? -1 : 0, f === 3 ? len - 1 : len, 0.2)
  // Tronco (o abrigo hasta las rodillas) y falda con vuelo.
  const top = hip - torso
  const cloth = b.coat ?? b.shirt
  for (let i = 0; i < torso; i++) {
    const o = Math.round((lean * (torso - i)) / torso)
    p.rect(x - 2 + o, top + i, 4, 1, tone(cloth, 0.45 - i * 0.12))
    p.put(x - 2 + o, top + i, tone(cloth, 0.7 - i * 0.12))
    p.put(x + 1 + o, top + i, tone(b.coat ? b.shirt : cloth, b.coat ? 0.5 : -0.25 - i * 0.05))
  }
  if (b.skirt) for (let i = 0; i < 3; i++) p.rect(x - 2 - (i > 0 ? 1 : 0), hip + i - 1, 4 + (i > 0 ? 2 : 0), 1, tone(b.pants, 0.35 - i * 0.2))
  if (b.coat) for (let i = 0; i < Math.min(3, n); i++) p.rect(x - 2 - (i > 1 ? 1 : 0), hip + i, 3 + (i > 1 ? 1 : 0), 1, tone(b.coat, 0.1 - i * 0.12))
  // Cabeza de perfil: cara, ojo, pelo y tocado.
  const hx = x - (front ? 2 : 1) + lean
  const hy = top - 4
  p.rect(hx, hy, 4, 4, tone(b.skin, 0.35))
  p.rect(hx, hy + 3, 3, 1, tone(b.skin, -0.25))
  p.put(hx + 3, hy + 3, tone(b.beard ? b.hair : b.skin, -0.1))
  if (front) p.put(hx, hy + 2, tone(BLACK, -0.8))
  p.put(hx + (front ? 3 : 2), hy + 2, tone(BLACK, -0.8))
  if (b.beard) p.rect(hx + (front ? 0 : 1), hy + 3, front ? 4 : 3, 1, tone(b.hair, 0.1))
  const hr = b.hair
  if (b.style !== 'bald') {
    p.rect(hx, hy, 4, 1, tone(hr, 0.45))
    p.rect(hx - 1, hy + 1, front ? 1 : 2, 2, tone(hr, 0))
    if (front) p.rect(hx + 4, hy + 1, 1, 2, tone(hr, -0.2))
  }
  if (b.style === 'long') p.rect(hx - 1, hy + 2, 2, 4, tone(hr, -0.1))
  if (b.style === 'bun') p.rect(hx - 2, hy, 2, 2, tone(hr, 0.2))
  if (b.style === 'curly') {
    p.rect(hx - 1, hy - 1, 5, 2, tone(hr, 0.35))
    p.rect(hx - 1, hy + 1, 2, 3, tone(hr, -0.1))
  }
  if (b.style === 'veil') {
    p.rect(hx - 1, hy, 4, 1, tone(hr, 0.5))
    p.rect(hx - 1, hy + 1, 2, 4, tone(hr, 0.1))
    p.rect(hx, hy + 3, 3, 1, tone(hr, 0))
  }
  const ht = b.hat
  if (ht && b.style === 'cap') {
    p.rect(hx, hy - 1, 4, 1, tone(ht, 0.6))
    p.rect(hx - 1, hy, 6, 1, tone(ht, 0.1))
  }
  if (ht && b.style === 'hat') {
    p.rect(hx, hy - 2, 4, 2, tone(ht, 0.5))
    p.rect(hx - 2, hy, 8, 1, tone(ht, 0.1))
  }
  if (ht && b.style === 'top') {
    p.rect(hx, hy - 4, 4, 3, tone(ht, 0.4))
    p.rect(hx, hy - 1, 4, 1, tone(AMBER, 0.5))
    p.rect(hx - 1, hy, 6, 1, tone(ht, 0))
  }
  // Brazo de delante: manga y mano.
  const sy = top + 1
  const sx = x - 1 + lean
  const sw = f === 0 ? -1 : f === 2 ? 1 : 0
  const alen = Math.max(3, torso - 1)
  let hand = sy + alen
  if (front && arm !== 'none') p.rect(x + 2 + lean, sy, 1, alen, tone(cloth, 0.1))
  if (arm === 'swing') for (let i = 0; i <= alen; i++) p.rect(sx + 1 + Math.round((sw * 2 * i) / alen), sy + i, 1, 1, i >= alen - 1 ? tone(b.skin, 0.3) : tone(cloth, 0.75))
  else if (arm === 'fore' || arm === 'back') {
    const d = arm === 'fore' ? 1 : -1
    p.rect(sx + 1, sy, 1, 2, tone(cloth, 0.75))
    p.rect(d > 0 ? sx + 1 : sx - 2, sy + 2, 4, 1, tone(cloth, 0.6))
    p.put(sx + 1 + d * 4, sy + 2, tone(b.skin, 0.4))
    hand = sy + 2
  } else if (arm === 'up') {
    p.rect(sx + 2, sy - 2, 1, 3, tone(cloth, 0.6))
    p.rect(sx + 3, sy - 5, 1, 3, tone(b.skin, 0.4))
    hand = sy - 5
  } else if (arm === 'face') {
    p.rect(sx + 1, sy, 3, 1, tone(cloth, 0.75))
    p.rect(sx + 4, sy - 1, 1, 1, tone(b.skin, 0.4))
    p.put(sx + 4, sy - 2, tone(b.skin, 0.4))
    hand = sy - 2
  }
  p.end({ ink: 0.5, shadow: 0 })
  return hand
}

const kid = (shirt: Ramp, pants: Ramp, skin: Ramp, hair: Ramp, style: Hair, hat?: Ramp, h = 10): Body => ({ shirt, pants, skin, hair, style, h, ...(hat ? { hat } : {}) })

function balloon(p: Painter, x: number, y: number, r: Ramp, hx: number, hy: number): void {
  p.line(hx, hy, x, y + 5, 1, tone(WHITE, -0.2))
  p.begin()
  p.area(x - 3, y - 3, x + 4, y + 5, (px, py) => (Math.hypot((px - x) / 3.2, (py - y) / 3.8) > 1 ? null : tone(r, 0.7 - (px - x + py - y) * 0.13)))
  p.end({ ink: 0.5, shadow: 0 })
}

function camera(p: Painter, x: number, y: number, tele: boolean): void {
  p.begin()
  p.rect(x, y, 4, 3, tone(BLACK, 0.3))
  p.rect(x + 1, y - 1, 2, 1, tone(BLACK, 0.6))
  p.rect(x + 4, y, tele ? 5 : 2, 3, tone(tele ? WHITE : BLACK, 0.1))
  p.put(x + (tele ? 8 : 5), y + 1, tone(GLASS, 0.7))
  p.end({ ink: 0.5, shadow: 0 })
}

function disc(p: Painter, x: number, y: number, r: number, f: number): void {
  p.begin()
  p.area(x - r - 1, y - r - 1, x + r + 2, y + r + 2, (px, py) => {
    const d = Math.hypot(px - x, py - y)
    if (d > r + 0.4) return null
    if (d > r - 1) return tone(RUBBER, 0.2)
    const spoke = Math.abs((((Math.atan2(py - y, px - x) + f * 0.4) / Math.PI) * 3 + 6) % 1 - 0.5) > 0.32
    return spoke || d < 1.2 ? tone(STEEL, 0.6) : tone(STEEL, -0.7)
  })
  p.end({ ink: 0.45, shadow: 0 })
}

function pram(p: Painter, x: number, r: Ramp, f: number): void {
  bar(p, x - 6, BASE - 9, x - 1, BASE - 4, 1, STEEL)
  p.begin()
  p.area(x - 3, BASE - 11, x + 9, BASE - 3, (px, py) => {
    const u = (px - x - 3) / 5.6
    const v = (py - BASE + 7) / 4.4
    if (u * u + v * v > 1) return null
    return py < BASE - 7 && px > x + 3 ? null : tone(r, 0.5 - v * 0.4 - (px % 3 === 0 && py < BASE - 7 ? 0.4 : 0))
  })
  p.end({ ink: 0.5, shadow: 0 })
  p.rect(x + 3, BASE - 8, 2, 2, tone(S1, 0.5))
  disc(p, x, BASE - 2, 2, f)
  disc(p, x + 6, BASE - 2, 2, f)
}

/** Silla de ruedas con su ocupante. */
function chair(p: Painter, x: number, b: Body, f: number): void {
  bar(p, x - 4, BASE - 13, x - 3, BASE - 5, 1.4, DARK_STEEL)
  p.begin()
  p.rect(x - 2, BASE - 6, 7, 2, tone(b.pants, 0.3))
  p.rect(x + 4, BASE - 5, 2, 4, tone(b.pants, 0))
  p.rect(x + 4, BASE - 2, 4, 1, tone(b.shoe ?? SHOE, 0.2))
  p.end({ ink: 0.5, shadow: 0 })
  person(p, x, { ...b, h: 14 }, STAND, 'fore', 0, BASE - 1)
  p.clear((px, y) => y > BASE - 5 && px > x - 3 && px < x + 4)
  p.begin()
  p.rect(x - 2, BASE - 6, 7, 2, tone(b.pants, 0.3))
  p.end({ ink: 0.5, shadow: 0 })
  disc(p, x - 1, BASE - 4, 4, f)
  disc(p, x + 6, BASE - 2, 1, f)
}

function dog(p: Painter, x: number, r: Ramp, f: number): void {
  const k = f === 0 || f === 2 ? 1 : 0
  p.begin()
  p.rect(x - 4, BASE - 6, 7, 3, tone(r, 0.35))
  p.rect(x + 2, BASE - 9, 4, 3, tone(r, 0.5))
  p.put(x + 6, BASE - 7, tone(BLACK, -0.4))
  p.rect(x + 2, BASE - 9, 1, 3, tone(r, -0.5))
  p.rect(x - 6, BASE - 8, 2, 2, tone(r, 0.3))
  for (const [dx, s] of [[-4, 1], [-2, -1], [0, 1], [2, -1]] as const) p.rect(x + dx + s * k, BASE - 3, 1, 3, tone(r, s > 0 ? 0.1 : -0.5))
  p.end({ ink: 0.5, shadow: 0 })
  p.rect(x + 1, BASE - 6, 1, 3, tone(RED, 0.5))
}

function pack(p: Painter, x: number, r: Ramp): void {
  p.begin()
  p.area(x - 6, BASE - 12, x - 2, BASE - 5, (_px, y) => tone(r, 0.5 - (y - BASE + 12) * 0.12))
  p.end({ ink: 0.5, shadow: 0 })
}

const MUM: Body = { shirt: PINK, pants: DENIM, skin: S1, hair: H4, style: 'long' }
const DAD: Body = { shirt: TEAL, pants: KHAKI, skin: S2, hair: H1, style: 'short', beard: true }
const KEEPER: Body = { shirt: OLIVE, pants: KHAKI, skin: S3, hair: H1, style: 'hat', hat: KHAKI, shoe: BROWN }

type Draw = (p: Painter, f: number) => void

/** Todos los paseantes; el orden importa: `PROFILE_WALKERS` los señala por su puesto. */
const CAST: readonly Draw[] = [
  // 0–5 · Familias.
  (p, f) => {
    person(p, AX + 8, kid(YEL, NAVY, S1, H4, 'short'), f, 'back')
    person(p, AX, MUM, f, 'fore')
  },
  (p, f) => {
    const y = person(p, AX + 9, kid(CORAL, DENIM, S3, H1, 'curly'), f, 'up')
    balloon(p, AX + 12, 7, RED, AX + 11, y)
    person(p, AX, { ...DAD, shirt: BLUE, skin: S3, hair: H1 }, f, 'fore')
  },
  (p, f) => {
    pram(p, AX + 11, TEAL, f)
    person(p, AX, { ...MUM, shirt: YEL, skin: S2, hair: H1, style: 'bun' }, f, 'fore')
  },
  (p, f) => {
    // A hombros.
    person(p, AX - 2, kid(PINK, PURPLE, S2, H2, 'bun'), STAND, 'up', 0, BASE - 9)
    person(p, AX, DAD, f, 'up')
  },
  (p, f) => {
    person(p, AX - 9, { ...DAD, shirt: CORAL, skin: S1, hair: H2, beard: false }, f, 'fore')
    person(p, AX, kid(GREEN, KHAKI, S1, H2, 'cap', RED), f === STAND ? STAND : (f + 2) % 4, 'up')
    person(p, AX + 9, { ...MUM, shirt: WHITE, pants: BLUE, skirt: true, hair: H3 }, f, 'back')
  },
  (p, f) => {
    // Una cría corre con su peluche de triceratops.
    person(p, AX - 8, { ...MUM, shirt: PURPLE, skin: S4, hair: H1, style: 'curly' }, f, 'swing')
    const y = person(p, AX + 6, kid(YEL, CORAL, S4, H1, 'curly', undefined, 11), f, 'fore', 1)
    p.begin()
    p.rect(AX + 10, y - 1, 5, 3, tone(GREEN, 0.4))
    p.rect(AX + 14, y - 3, 2, 3, tone(GREEN, 0.6))
    p.put(AX + 16, y - 2, tone(CREAM, 0.8))
    p.end({ ink: 0.45, shadow: 0 })
  },
  // 6–8 · Fotógrafos.
  (p, f) => {
    pack(p, AX, BLACK)
    const y = person(p, AX, { shirt: BLUE, pants: GREY, skin: S1, hair: H2, style: 'cap', hat: NAVY }, f, 'face')
    camera(p, AX + 3, y - 1, false)
  },
  (p, f) => {
    pack(p, AX, OLIVE)
    const y = person(p, AX, { shirt: KHAKI, pants: OLIVE, skin: S3, hair: H1, style: 'bun' }, f, f === STAND ? 'face' : 'fore')
    camera(p, AX + 3, y - 1, true)
  },
  (p, f) => {
    // Trípode al hombro.
    bar(p, AX - 8, BASE - 15, AX + 7, BASE - 10, 1.4, DARK_STEEL)
    person(p, AX, { shirt: RED, pants: BLACK, skin: S2, hair: H1, style: 'short', beard: true }, f, 'fore')
    camera(p, AX + 5, BASE - 13, false)
  },
  // 9–11 · Científicos.
  (p, f) => {
    const y = person(p, AX, { shirt: BLUE, coat: WHITE, pants: GREY, skin: S3, hair: H1, style: 'bun' }, f, 'fore')
    p.begin()
    p.rect(AX + 3, y - 4, 4, 6, tone(CREAM, 0.6))
    p.end({ ink: 0.5, shadow: 0 })
    for (let i = 0; i < 2; i++) p.rect(AX + 4, y - 2 + i * 2, 2, 1, tone(GREY, -0.3))
  },
  (p, f) => {
    person(p, AX, { shirt: TEAL, coat: WHITE, pants: NAVY, skin: S1, hair: H5, style: 'bald', beard: true }, f, 'swing')
    p.begin()
    p.rect(AX + 2, BASE - 8, 6, 5, tone(STEEL, 0.4))
    p.rect(AX + 4, BASE - 9, 2, 1, tone(DARK_STEEL, 0.4))
    p.end({ ink: 0.5, shadow: 0 })
    p.rect(AX + 4, BASE - 6, 2, 1, tone(AMBER, 0.6))
  },
  (p, f) => {
    const y = person(p, AX, { shirt: CORAL, coat: WHITE, pants: BROWN, skin: S2, hair: H2, style: 'veil' }, f, 'face')
    p.begin()
    p.rect(AX + 3, y - 1, 4, 2, tone(BLACK, 0.4))
    p.end({ ink: 0.5, shadow: 0 })
    p.put(AX + 6, y - 1, tone(GLASS, 0.8))
  },
  // 12–14 · Visitas ilustres.
  (p, f) => {
    person(p, AX, { shirt: WHITE, coat: PURPLE, pants: BLACK, skin: S1, hair: H5, style: 'top', hat: BLACK, beard: true }, f, 'fore')
    p.rect(AX + 4, BASE - 9, 1, 9, tone(OAK, -0.2))
    p.rect(AX + 4, BASE - 10, 2, 1, tone(AMBER, 0.8))
  },
  (p, f) => {
    // Vestido largo y sombrilla.
    person(p, AX, { shirt: RED, pants: RED, skirt: true, skin: S4, hair: H1, style: 'bun', shoe: AMBER }, f, 'up')
    p.begin()
    p.rect(AX + 2, BASE - 20, 1, 8, tone(OAK, 0.2))
    p.area(AX - 6, BASE - 26, AX + 11, BASE - 18, (x, y) => {
      const u = (x - AX - 2) / 8
      const t = BASE - 26 + u * u * 6
      return y < t || y > t + 3 ? null : tone((x + 60) % 6 < 3 ? CREAM : PINK, 0.7 - (y - t) * 0.25 - Math.max(0, u) * 0.4)
    })
    p.end({ ink: 0.5, shadow: 0 })
  },
  (p, f) => {
    person(p, AX + 4, { shirt: AMBER, pants: AMBER, skirt: true, skin: S2, hair: H1, style: 'long' }, f, 'back')
    person(p, AX - 4, { shirt: WHITE, coat: NAVY, pants: NAVY, skin: S3, hair: H1, style: 'short', shoe: BLACK }, f, 'fore')
  },
  // 15–… · Paseantes de siempre.
  (p, f) => {
    person(p, AX, { shirt: OLIVE, pants: GREY, skin: S1, hair: H5, style: 'hat', hat: CREAM, h: 15 }, f, 'fore', 1)
    p.line(AX + 5, BASE - 8, AX + 6, BASE - 1, 1, tone(OAK, 0.2))
  },
  (p, f) => {
    chair(p, AX + 8, { shirt: PURPLE, pants: NAVY, skin: S1, hair: H5, style: 'bun' }, f)
    person(p, AX - 3, { shirt: TEAL, pants: DENIM, skin: S2, hair: H1, style: 'short' }, f, 'fore')
  },
  (p, f) => chair(p, AX, { shirt: RED, pants: BLACK, skin: S3, hair: H1, style: 'cap', hat: YEL }, f),
  (p, f) => {
    pack(p, AX, RED)
    const y = person(p, AX, { shirt: YEL, pants: OLIVE, skin: S1, hair: H4, style: 'curly' }, f, 'fore')
    // Plano del parque desplegado.
    p.begin()
    p.rect(AX + 3, y - 4, 6, 5, tone(CREAM, 0.6))
    p.end({ ink: 0.5, shadow: 0 })
    p.rect(AX + 4, y - 3, 2, 1, tone(LEAF, 0.4))
    p.rect(AX + 6, y - 1, 2, 1, tone(BLUE, 0.4))
  },
  (p, f) => {
    // Cuidadora con el cubo de comida.
    person(p, AX, KEEPER, f, 'swing')
    p.begin()
    p.area(AX + 1, BASE - 6, AX + 7, BASE, (x, y) => (x < AX + 1 + (y > BASE - 3 ? 1 : 0) || x > AX + 6 - (y > BASE - 3 ? 1 : 0) ? null : tone(STEEL, 0.6 - (x - AX) * 0.15)))
    p.rect(AX + 2, BASE - 7, 4, 1, tone(LEAF, 0.4))
    p.end({ ink: 0.5, shadow: 0 })
  },
  (p, f) => {
    // Cuidador con la carretilla de heno.
    disc(p, AX + 15, BASE - 2, 2, f)
    bar(p, AX + 3, BASE - 8, AX + 13, BASE - 4, 1.4, OAK)
    p.begin()
    p.area(AX + 6, BASE - 13, AX + 19, BASE - 7, (x, y) => (Math.hypot((x - AX - 12) / 6.4, (y - BASE + 7) / 5.4) > 1 ? null : tone(YEL, 0.3 + ((x * 3 + y * 5) % 4) * 0.12)))
    p.end({ ink: 0.5, shadow: 0 })
    p.begin()
    p.area(AX + 6, BASE - 7, AX + 19, BASE - 3, (x, y) => (x < AX + 6 + (y - BASE + 7) * 0.6 || x > AX + 18 - (y - BASE + 7) ? null : tone(GREEN, 0.4 - (y - BASE + 7) * 0.2)))
    p.end({ ink: 0.5, shadow: 0 })
    person(p, AX - 2, { ...KEEPER, skin: S1, hair: H4, beard: true }, f, 'fore')
  },
  (p, f) => {
    // Colegio en fila tras su guía con banderín.
    const y = person(p, AX + 13, { shirt: CORAL, pants: DENIM, skin: S3, hair: H1, style: 'bun' }, f, 'up')
    p.rect(AX + 15, y - 7, 1, 8, tone(OAK, 0.2))
    p.begin()
    p.rect(AX + 16, y - 7, 5, 3, tone(YEL, 0.5))
    p.end({ ink: 0.45, shadow: 0 })
    const g = f === STAND ? STAND : (f + 2) % 4
    person(p, AX + 5, kid(TEAL, NAVY, S1, H3, 'cap', YEL), g)
    person(p, AX - 3, kid(TEAL, NAVY, S4, H1, 'cap', YEL, 11), f)
    person(p, AX - 11, kid(TEAL, NAVY, S2, H4, 'cap', YEL), g)
  },
  (p, f) => {
    // Con su perro guía.
    bar(p, AX + 4, BASE - 9, AX + 8, BASE - 6, 1, DARK_STEEL)
    dog(p, AX + 11, KHAKI, f)
    person(p, AX, { shirt: GREEN, pants: DENIM, skin: S2, hair: H2, style: 'short' }, f, 'fore')
    p.rect(AX + 1, BASE - 14, 2, 1, tone(BLACK, 0))
  },
  (p, f) => {
    // Helado de dos bolas.
    const y = person(p, AX, { shirt: PINK, pants: WHITE, skirt: true, skin: S1, hair: H3, style: 'long' }, f, 'face')
    p.rect(AX + 4, y - 1, 2, 2, tone(OAK, 0.6))
    p.begin()
    p.rect(AX + 4, y - 4, 2, 2, tone(CORAL, 0.6))
    p.rect(AX + 4, y - 2, 2, 1, tone(CREAM, 0.9))
    p.end({ ink: 0.4, shadow: 0 })
  },
  (p, f) => {
    // Bolsas de la tienda.
    person(p, AX, { shirt: CREAM, pants: CORAL, skirt: true, skin: S3, hair: H1, style: 'curly' }, f, 'swing')
    for (const [x, r] of [[AX - 5, AMBER], [AX + 3, TEAL]] as const) {
      p.begin()
      p.rect(x, BASE - 7, 4, 5, tone(r, 0.4))
      p.end({ ink: 0.5, shadow: 0 })
      p.rect(x + 1, BASE - 8, 2, 1, tone(CREAM, 0.4))
      p.put(x + 1, BASE - 5, tone(CREAM, 0.9))
    }
  },
  (p, f) => {
    // Pareja de la mano.
    person(p, AX + 4, { shirt: YEL, pants: DENIM, skin: S1, hair: H4, style: 'short' }, f, 'back')
    person(p, AX - 4, { shirt: BLUE, pants: KHAKI, skin: S4, hair: H1, style: 'short', beard: true }, f, 'fore')
  },
  (p, f) => {
    // Con el móvil, buscando el mejor ángulo.
    const y = person(p, AX, { shirt: GREY, pants: BLACK, skin: S2, hair: H1, style: 'veil' }, f, f === STAND ? 'up' : 'fore')
    p.begin()
    p.rect(AX + 3, y - 3, 2, 4, tone(BLACK, 0.2))
    p.end({ ink: 0.45, shadow: 0 })
    p.put(AX + 3, y - 2, tone(GLASS, 0.9))
  },
]

/** Carpeta con pinza: en la mano al andar y a la altura de los ojos al anotar. */
function clipboard(p: Painter, x: number, y: number, note: boolean): void {
  p.begin()
  p.rect(x, y - 4, 5, 7, tone(OAK, 0.1))
  p.rect(x + 1, y - 3, 3, 5, tone(CREAM, 0.8))
  p.end({ ink: 0.55, shadow: 0 })
  p.rect(x + 1, y - 4, 3, 1, tone(STEEL, 0.7))
  p.rect(x + 1, y - 2, 2, 1, tone(GREEN, 0.2))
  p.rect(x + 1, y, note ? 3 : 2, 1, tone(GREY, -0.2))
  if (note) bar(p, x + 4, y - 1, x + 6, y - 4, 1, AMBER)
}

/** Insignia dorada en la solapa: lo que distingue a los Inspectores entre el público. */
const badge = (p: Painter, f: number): void => p.rect(AX, BASE - 11 - (f === 1 || f === 3 ? 1 : 0), 2, 2, tone(AMBER, 0.9))

/** (L4·65) Inspectores del Santuario: chaqueta azul noche, insignia dorada y cada cual con su instrumento. */
const INSPECTORS: readonly Draw[] = [
  (p, f) => {
    // Dirige la visita: carpeta y sombrero de ala.
    const y = person(p, AX, { shirt: CREAM, coat: NAVY, pants: KHAKI, skin: S3, hair: H1, style: 'hat', hat: NAVY, shoe: BROWN, h: 17 }, f, f === STAND ? 'face' : 'fore')
    clipboard(p, AX + 4, y + 1, f === STAND)
    badge(p, f)
  },
  (p, f) => {
    // Mide las cercas con una rueda topográfica.
    const y = person(p, AX, { shirt: AMBER, coat: NAVY, pants: BLACK, skin: S1, hair: H4, style: 'bun' }, f, 'fore')
    bar(p, AX + 3, y, AX + 9, BASE - 3, 1.2, AMBER)
    disc(p, AX + 9, BASE - 3, 3, f)
    badge(p, f)
  },
  (p, f) => {
    // Cuenta especies con prismáticos y morral de muestras.
    pack(p, AX, BROWN)
    const y = person(p, AX, { shirt: CREAM, coat: NAVY, pants: OLIVE, skin: S4, hair: H5, style: 'short', beard: true }, f, f === STAND ? 'face' : 'swing')
    if (f === STAND) {
      p.begin()
      p.rect(AX + 3, y - 1, 4, 2, tone(BLACK, 0.4))
      p.end({ ink: 0.5, shadow: 0 })
      p.put(AX + 6, y - 1, tone(GLASS, 0.9))
    } else p.rect(AX, BASE - 9, 3, 2, tone(BLACK, 0.2))
    badge(p, f)
  },
]

/**
 * (L5·42) Guía del Santuario: polo turquesa, salacot claro, acreditación al cuello y un banderín ámbar en alto para que el
 * grupo no se pierda. Quieto, señala con la otra mano lo que está contando.
 */
const guide: Draw = (p, f) => {
  const y = person(p, AX, { shirt: TEAL, pants: KHAKI, skin: S3, hair: H1, style: 'hat', hat: CREAM, shoe: BROWN, h: 17 }, f, f === STAND ? 'up' : 'fore')
  // Brazo del banderín: siempre arriba, por el lado de atrás.
  const up = f === 1 || f === 3 ? 1 : 0
  p.begin()
  p.rect(AX - 4, BASE - 13 - up, 2, 3, tone(TEAL, 0.1))
  p.rect(AX - 5, BASE - 15 - up, 2, 2, tone(S3, 0.3))
  p.end({ ink: 0.45, shadow: 0 })
  p.rect(AX - 5, BASE - 25 - up, 1, 11, tone(OAK, 0.4))
  p.begin()
  for (let i = 0; i < 6; i++) p.rect(AX - 6 - i, BASE - 25 - up + Math.floor(i / 2) + (f % 2 && i > 3 ? 1 : 0), 1, 6 - Math.floor(i / 2) * 2, tone(AMBER, 0.75 - i * 0.09))
  p.end({ ink: 0.5, shadow: 0 })
  // Cordón con la acreditación.
  p.put(AX, BASE - 11 - up, tone(CREAM, 0.6))
  p.rect(AX, BASE - 10 - up, 2, 2, tone(WHITE, 0.9))
  if (f === STAND) p.put(AX + 6, y - 2, tone(S3, 0.5))
}

/** Tiras que van después de las del público: los tres Inspectores y el guía. */
export const INSPECTOR_FROM = CAST.length
export const GUIDE_WALKER = CAST.length + INSPECTORS.length
export const WALKERS = CAST.length
/** Paseantes que valen para cada perfil de visitante. */
export const PROFILE_WALKERS = { family: [0, 1, 2, 3, 4, 5], photographer: [6, 7, 8], scientist: [9, 10, 11], vip: [12, 13, 14] } as const

/** Tira de seis fases de un paseante (se hornea la primera vez que asoma). */
export function walkerStrip(i: number): HTMLCanvasElement {
  const strip = new Painter(WALK_W * (FRONT + 1), WALK_H)
  const draw = i === GUIDE_WALKER ? guide : i >= INSPECTOR_FROM ? INSPECTORS[(i - INSPECTOR_FROM) % INSPECTORS.length] : CAST[i]
  for (let f = 0; f <= FRONT; f++) {
    const p = new Painter(WALK_W, WALK_H)
    draw?.(p, f)
    strip.paste(p.canvas(), f * WALK_W, 0)
  }
  return strip.canvas()
}
