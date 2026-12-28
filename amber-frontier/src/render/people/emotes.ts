import type { SpecialistId } from '../../game/SpecialistSystem'
import { AMBER, LIT, STEEL, WHITE } from '../art/build'
import { Painter, ramp, rgb, tone, type Ramp, type RGB } from '../art/Painter'
import { part, SOLE, type Bones, type Face, type Pose, type Pt } from './Figure'
import { BLACK, camera, flareGun, hammer, medBag, SPARK, stethoscopeBell } from './gear'
import type { Move } from './moves'

/**
 * (L5·65) El gesto de maestría de cada especialista, que gana con el rango: Novato (el gesto), Veterano (con algo más en
 * las manos) y Leyenda de Campo (en oro y con destellos). Se hace una vez, de pie, y acaba como empezó.
 */
export const EMOTE_FRAMES = 14
export const EMOTE_SECS = 2.4
/** s tras el Hito Apex en los que aún puede empezar el gesto quien estaba en otra cosa. */
export const EMOTE_WAIT = 2.6
export const emoteOf = (rank: number): Move => (rank >= 3 ? 'emote3' : rank === 2 ? 'emote2' : 'emote1')
/** 0 si no es un gesto de maestría. */
export const emoteRank = (move: Move): number => (move === 'emote1' ? 1 : move === 'emote2' ? 2 : move === 'emote3' ? 3 : 0)

const GOLD = ramp('#ffc93c', 1, '#8a4a14', '#fffbe0')
const HEART = ramp('#ff5d7a', 1, '#8a1840', '#ffd6de')
const HOLO: RGB = rgb('#8dffc4')
const HOLO_GOLD: RGB = rgb('#ffe27a')
const SHELL = ramp('#d8a468', 1, '#5a3024', '#fff0d0')
const CARD = ramp('#f4f1e6', 0.8, '#9a94a4', '#ffffff')

/** Poses clave: [momento, cadera x, cadera y, inclinación, mano cercana x y, mano lejana x y, cabeza x y]. */
type Key = readonly [number, number, number, number, number, number, number, number, number, number]
const REST: readonly number[] = [0, 0, 0, -1.5, 19, 2.6, 18.6, 0, 0]
const KEYS: Readonly<Record<SpecialistId, readonly Key[]>> = {
  // Consulta la brújula, levanta la vista y señala el horizonte.
  tracker: [
    [0.2, 0, 0.6, 0.6, 12.4, 6, 4, 15, 1, 1.4], [0.45, 0, 0.6, 0.6, 12.6, 5.6, 4, 15, 1, 1.4],
    [0.6, 1, 0.2, 1.6, 9.4, 8, 18.4, -6, 0.6, -0.8], [0.85, 1, 0.4, 1.8, 9.4, 8.4, 18.8, -5, 0.6, -0.6],
  ],
  // Escucha su propio corazón y lo suelta con las dos manos.
  vet: [
    [0.18, 0, 0.8, 0.4, 7.6, 3.4, 4, 13, 0.4, 1], [0.38, 0, 0.8, 0.4, 7.4, 3, 4, 13, 0.4, 1],
    [0.55, -0.4, 0, -0.6, 7, -6.6, 15.4, -8.6, 0, -1.2], [0.85, -0.4, 0.2, -0.6, 6.4, -5.8, 16, -8, 0, -1],
  ],
  // Brazo estirado, dos dedos en alto y foto de recuerdo.
  photographer: [
    [0.2, -0.6, 0.2, -1, -6, -8, 13, -4, 0, 0], [0.34, -0.8, 0, -1.4, -9.4, -14.4, 16.4, -10, 0.4, -0.4],
    [0.72, -0.8, 0.2, -1.4, -9.4, -14, 16.4, -10, 0.4, -0.4], [0.86, 0, 0.4, 0.4, 3, 12, 12, 3, 0.8, 1.2],
  ],
  // Voltea la piqueta y brinda con ella.
  paleontologist: [
    [0.16, 0, 1.2, 0.4, 3, 11, 5, 13, 0.4, 0.6], [0.36, -0.4, 0, -0.6, -8, -13, 9, -2, 0, -0.6],
    [0.52, -0.4, -0.4, -1, -9, -16.4, 13, -13, 0, -1], [0.86, -0.4, 0, -1, -9, -15.8, 13, -12.4, 0, -0.8],
  ],
  // Firmes y saludo con la mano en el ala del sombrero.
  ranger: [
    [0.18, 0, -0.6, -0.4, -2, 19, 7, 2, 0, -0.4], [0.3, 0, -0.8, -0.6, -2, 19, 5.4, -14.6, 0, -0.6],
    [0.8, 0, -0.8, -0.6, -2, 19, 5.4, -14.6, 0, -0.6], [0.9, 0, -0.2, 0, -2, 19, 13, 2, 0.4, 0.4],
  ],
  // Abre la mano y el exobrazalete proyecta un holograma que gira con la otra.
  engineer: [
    [0.2, 0, 0.6, 0.4, 14.6, 5, 5, 12, 0.6, 0.8], [0.4, 0, 0.4, 0.2, 15.4, 4.2, 16, -5, 0.6, -0.4],
    [0.6, 0, 0.4, 0.2, 15.4, 4.2, 18.4, -2, 0.6, -0.4], [0.84, 0, 0.4, 0.2, 15.4, 4.2, 14.6, -7, 0.6, -0.4],
  ],
}
/** Cara de cada momento: concentrarse, celebrarlo y, al final, un parpadeo. */
const FACES: Readonly<Record<SpecialistId, readonly Face[]>> = {
  tracker: ['calm', 'focus', 'focus', 'focus', 'focus', 'focus', 'focus', 'happy', 'talk', 'happy', 'talk', 'happy', 'blink', 'calm'],
  vet: ['calm', 'blink', 'blink', 'blink', 'blink', 'blink', 'happy', 'happy', 'happy', 'talk', 'happy', 'happy', 'blink', 'calm'],
  photographer: ['calm', 'happy', 'happy', 'talk', 'talk', 'happy', 'happy', 'happy', 'blink', 'happy', 'happy', 'focus', 'happy', 'calm'],
  paleontologist: ['calm', 'focus', 'focus', 'happy', 'happy', 'talk', 'happy', 'happy', 'talk', 'happy', 'talk', 'happy', 'blink', 'calm'],
  ranger: ['calm', 'calm', 'focus', 'focus', 'focus', 'focus', 'focus', 'happy', 'happy', 'happy', 'happy', 'happy', 'blink', 'calm'],
  engineer: ['calm', 'focus', 'focus', 'focus', 'happy', 'happy', 'happy', 'talk', 'happy', 'happy', 'happy', 'focus', 'blink', 'calm'],
}

export function emotePose(id: SpecialistId, i: number, rank: number): Pose {
  const f = i / (EMOTE_FRAMES - 1)
  const keys = KEYS[id]
  let a: readonly number[] = REST
  let b: readonly number[] = REST
  let t0 = 0
  let t1 = 1
  for (const k of keys) {
    if (k[0] <= f) {
      a = k.slice(1)
      t0 = k[0]
    } else {
      b = k.slice(1)
      t1 = k[0]
      break
    }
  }
  const u = Math.max(0, Math.min(1, (f - t0) / Math.max(0.001, t1 - t0)))
  const e = u * u * (3 - 2 * u)
  const v = (j: number): number => (a[j] ?? 0) + ((b[j] ?? 0) - (a[j] ?? 0)) * e
  // La leyenda del Cuerpo de Guardas saluda y, además, lanza una bengala con la otra mano.
  const flare = id === 'ranger' && rank >= 3 ? Math.max(0, Math.min(1, (f - 0.24) / 0.14, (0.96 - f) / 0.14)) : 0
  const firm = id === 'ranger' ? 1 : 0
  return {
    hip: [v(0), v(1)], lean: v(2), sink: 0, head: [v(7), v(8)],
    handN: [v(3) + flare * (-7.4 - v(3)), v(4) + flare * (-16.6 - v(4))], handF: [v(5), v(6)],
    footN: [-3.4 + firm * 1.4, 0, 0], footF: [2.6 + firm * 0.4, 0, 0],
    face: FACES[id][i] ?? 'happy', beat: i,
  }
}

/** Corazón de `s` px de medio ancho. */
function heart(p: Painter, x: number, y: number, s: number, r: Ramp): void {
  p.begin()
  p.area(x - s, y - s, x + s + 1, y + s + 1, (px, py) => {
    const a = (px - x) / s
    const b = -(py - y) / s
    const q = a * a + b * b - 0.72
    return q * q * q - a * a * b * b * b * 0.9 < 0 ? tone(r, 0.6 - a * 0.35 + b * 0.4) : null
  })
  p.end({ ink: 0.5, shadow: 0 })
}

/** Destello de cuatro puntas. */
function twinkle(p: Painter, x: number, y: number, r: number, c: RGB): void {
  for (let k = 0; k <= r; k++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) p.put(x + dx * k, y + dy * k, k === 0 ? SPARK : c, 1 - (k / (r + 1)) * 0.6)
}

/** Lo que tiene en las manos, por detrás del brazo cercano. */
export function emoteHands(p: Painter, id: SpecialistId, b: Bones, rank: number, i: number, tier: { readonly gear: number }): void {
  switch (id) {
    case 'vet':
      // El maletín, en el suelo mientras tanto.
      medBag(p, [33, SOLE - 15], tier.gear, ramp('#2f9e8f'))
      if (i > 0 && i < 6) stethoscopeBell(p, b.haN[0] + 3, b.haN[1] + 1)
      return
    case 'photographer':
      if (i === 0 || i === EMOTE_FRAMES - 1) camera(p, b.chest[0] + 1.5, b.chest[1] + 9, tier.gear, false, 0.62)
      else selfie(p, b.haF, tier.gear)
      return
    case 'paleontologist': {
      // Una vuelta entera en el aire antes de alzarla.
      const f = i / (EMOTE_FRAMES - 1)
      const spin = Math.max(0, Math.min(1, (f - 0.16) / 0.3))
      const home = Math.max(0, Math.min(1, (f - 0.86) / 0.14))
      hammer(p, b.haN, 1.25 - spin * (1.25 + 1.5 + Math.PI * 2) + home * (1.25 + 1.5), tier.gear)
      if (rank >= 2 && f > 0.3 && f < 0.95) ammonite(p, b.haF[0] + 2, b.haF[1] - 4, rank >= 3)
      return
    }
    case 'ranger':
      if (rank >= 3 && i > 2 && i < EMOTE_FRAMES - 1) flareGun(p, b.haN[0] + 1, b.haN[1] - 1, -1.45, tier.gear)
      return
    default:
  }
}

/** Réflex del revés, con el objetivo hacia quien la sostiene. */
function selfie(p: Painter, ha: Pt, tier: number): void {
  const q = new Painter(p.w, p.h)
  camera(q, p.w - 1 - Math.round(ha[0] + 2), Math.round(ha[1]) - 3, tier, false)
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const c = q.get(p.w - 1 - x, y)
    if (c && q.has(p.w - 1 - x, y)) p.put(x, y, c)
  }
}

function ammonite(p: Painter, x: number, y: number, gold: boolean): void {
  const r = gold ? GOLD : SHELL
  part(p, x, y, 0, 8, (a, b) => {
    const d = Math.hypot(a, b)
    if (d > 6.4 - (a > 0 && b > 0 ? 0.8 : 0)) return null
    const turn = (Math.atan2(b, a) / (Math.PI * 2) + 1) % 1
    const w = (d / 2.3 + 1 - turn) % 1
    return w < 0.26 ? tone(r, -0.5) : tone(r, 0.65 - (a + b) * 0.07 - (Math.round(turn * 18) % 2 ? 0.2 : 0))
  })
}

/** Lo que flota por delante de todo: corazones, fogonazo, holograma, brújula y destellos. */
export function emoteAir(p: Painter, id: SpecialistId, b: Bones, rank: number, i: number): void {
  const last = EMOTE_FRAMES - 1
  const f = i / last
  switch (id) {
    case 'tracker': {
      if (i === 0 || i === last) return
      compass(p, b.haN[0] + 2, b.haN[1] - 3, i, rank)
      // Veterana o leyenda: de la brújula sale el rastro que va a seguir.
      if (rank < 2 || f < 0.5) return
      const n = Math.min(4, Math.floor((f - 0.5) * 12) + 1)
      for (let k = 0; k < n; k++) footprint(p, Math.round(66 + k * 7), Math.round(30 - k * 4 + (k % 2) * 4), rank >= 3 ? GOLD : AMBER, f > 0.9 ? 0.5 : 1)
      break
    }
    case 'vet': {
      if (f < 0.42) return
      const u = (f - 0.42) / 0.58
      const s = Math.min(1, u * 4) * (rank >= 3 ? 7.4 : rank === 2 ? 6.2 : 5.2)
      if (s > 1.5 && f < 0.97) heart(p, 62 + Math.sin(u * 6) * 1.6, 34 - u * 19, s, rank >= 3 ? GOLD : HEART)
      if (rank >= 2 && u > 0.25 && f < 0.97) heart(p, 73 + Math.sin(u * 5 + 2) * 1.6, 36 - u * 15, Math.min(1, (u - 0.25) * 4) * 3.8, HEART)
      break
    }
    case 'photographer': {
      const x = Math.round(b.haF[0]) + 1
      const y = Math.round(b.haF[1]) - 10
      if (i === 7 || i === 8) {
        const reach = i === 7 ? (rank >= 3 ? 14 : 10) : 6
        for (let k = 0; k < 8; k++) for (let r = 1; r <= reach - (k % 2) * 3; r++) p.put(x + Math.cos(k * 0.785) * r, y + Math.sin(k * 0.785) * r, r < 5 ? SPARK : tone(rank >= 3 ? GOLD : LIT, 0.6), r < 6 ? 1 : 0.6)
      }
      if (rank >= 2 && i > 8 && i < last) polaroid(p, x + 4 + (i - 9) * 0.6, y + 16 + (i - 9) * 5, (i - 11) * 0.22, rank >= 3)
      break
    }
    case 'ranger': {
      if (rank >= 2 && i > 4 && i < 11) twinkle(p, Math.round(b.chest[0]) - 2, Math.round(b.chest[1]) + 4, i % 3 === 0 ? 5 : 3, tone(GOLD, 0.8))
      if (rank >= 3 && i >= 5 && i < last) {
        const up = Math.min(1, (i - 5) / 3)
        const y = Math.round(b.haN[1] - 14 - up * 6)
        const x = Math.round(b.haN[0]) + 1
        for (let k = 0; k < 7; k++) p.put(x + (k % 3) - 1, y + 3 + k * 1.6, tone(AMBER, 0.6 - k * 0.12), 0.8 - k * 0.1)
        twinkle(p, x, y, i % 2 ? 6 : 4, tone(GOLD, 0.9))
      }
      break
    }
    case 'engineer': {
      if (i < 3 || i > last - 1) return
      hologram(p, Math.round(b.haN[0]) + 7, Math.round(b.haN[1]) - 5, i, rank)
      break
    }
    default:
  }
  if (rank < 3 || f < 0.4 || f > 0.96) return
  // Destellos dorados que saltan alrededor.
  for (let k = 0; k < 7; k++) {
    const on = (i + k * 2) % 5
    if (on > 2) continue
    const a = k * 0.9 + 0.35
    twinkle(p, Math.round(50 + Math.cos(a) * (30 + (k % 3) * 5)), Math.round(38 - Math.sin(a) * (22 + (k % 2) * 7)), on === 1 ? 3 : 1, tone(GOLD, 0.85))
  }
}

function compass(p: Painter, x: number, y: number, i: number, rank: number): void {
  const rim = rank >= 3 ? GOLD : rank === 2 ? STEEL : AMBER
  if (rank >= 2) part(p, x - 3.6, y - 5.4, -0.7, 6, (a, b) => (Math.hypot(a, b * 1.8) < 4.4 ? tone(rim, 0.5 - b * 0.2) : null))
  const at = i < 6 ? i * 1.1 : -0.35
  part(p, x, y, 0, 7, (a, b) => {
    const d = Math.hypot(a, b)
    if (d > 4.8) return null
    if (d > 3.4) return tone(rim, 0.6 - (a + b) * 0.09)
    const u = a * Math.cos(at) + b * Math.sin(at)
    const v = -a * Math.sin(at) + b * Math.cos(at)
    return Math.abs(v) < 0.75 && Math.abs(u) < 3 ? (u > 0 ? rgb('#e8412c') : tone(BLACK, 0.4)) : tone(WHITE, 0.7)
  })
}

/** Huella tridáctila. */
function footprint(p: Painter, x: number, y: number, r: Ramp, a: number): void {
  const c = tone(r, 0.7)
  for (const [dx, dy] of [[0, 2], [1, 2], [0, 1], [1, 1], [-2, -1], [-1, 0], [0, -2], [1, -2], [0, -1], [1, -1], [3, -1], [2, 0]] as const) p.put(x + dx, y + dy, c, a)
}

function polaroid(p: Painter, x: number, y: number, ang: number, gold: boolean): void {
  part(p, x, Math.min(y, SOLE - 5), ang, 8, (a, b) => {
    if (Math.abs(a) > 4.4 || b < -5.4 || b > 5.4) return null
    if (Math.abs(a) < 3 && b > -4 && b < 2.4) return b > 0.6 ? tone(ramp('#5fae52'), 0.2) : Math.hypot(a - 1, b + 1.4) < 1.6 ? tone(AMBER, 0.6) : tone(ramp('#7ac8f0'), 0.3)
    return tone(gold ? GOLD : CARD, 0.6 - a * 0.05)
  })
}

/** Holograma sobre la palma: un huevo; con rango, una cría que gira; de leyenda, en oro y con órbitas. */
function hologram(p: Painter, x: number, y: number, i: number, rank: number): void {
  const c = rank >= 3 ? HOLO_GOLD : HOLO
  const grow = Math.min(1, (i - 2) / 3)
  const top = y - Math.round((rank >= 2 ? 25 : 20) * grow)
  // Haz desde la palma.
  for (let q = y; q > top; q--) {
    const h = 1.5 + ((y - q) / Math.max(1, y - top)) * 9
    for (let dx = -Math.floor(h); dx <= h; dx++) p.put(x + dx, q, c, (q + i) % 3 === 0 ? 0.3 : 0.12)
  }
  const cy = y - Math.round(14 * grow)
  if (grow < 0.6) return
  const spin = Math.cos((i / EMOTE_FRAMES) * Math.PI * 4)
  const w = Math.max(0.25, Math.abs(spin))
  if (rank === 1) {
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2
      p.put(x + Math.cos(a) * 5 * w, cy + Math.sin(a) * (Math.sin(a) < 0 ? 7.4 : 6), c, 0.95)
    }
    for (const [dx, dy] of [[-1, -2], [2, 0], [-2, 2], [1, 4]] as const) p.put(x + dx * w, cy + dy, c, 0.9)
    return
  }
  // Un cuellilargo en miniatura, visto en vuelta.
  const s = spin >= 0 ? 1 : -1
  for (const [dx, dy, l] of [[-9, 2, 4], [-6, 1, 3], [-4, 0, 9], [-4, 1, 9], [-4, 2, 9], [-3, 3, 7], [-3, 4, 2], [2, 4, 2], [-3, 5, 2], [2, 5, 2], [-3, 6, 2], [2, 6, 2], [4, -1, 2], [5, -2, 2], [5, -3, 2], [6, -4, 2], [6, -5, 2], [6, -6, 2], [6, -7, 4], [6, -8, 4]] as const)
    for (let k = 0; k < l; k++) p.put(x + (dx + k) * w * s, cy + dy, dy < 0 || dy === 0 ? SPARK : c, 0.92)
  for (let k = 0; k < (rank >= 3 ? 34 : 24); k++) {
    const a = (k / (rank >= 3 ? 34 : 24)) * Math.PI * 2 + i * 0.4
    p.put(x + Math.cos(a) * 12, cy + 7 + Math.sin(a) * 3, c, Math.sin(a) > 0 ? 0.95 : 0.45)
    if (rank >= 3 && k % 8 === 0) twinkle(p, Math.round(x + Math.cos(-a) * 13), Math.round(cy - 2 + Math.sin(-a) * 9), 1, c)
  }
}
