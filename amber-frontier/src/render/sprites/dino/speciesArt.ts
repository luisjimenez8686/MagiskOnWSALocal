import type { SpeciesId } from '../../../game/speciesCatalog'
import { M, type Skin } from './palette'
import type { Pattern, PatternKind } from './Raster'
import { biped, frill, horn, osteoderms, quad, ridge, sail, swimmer, winged, type BipedO, type FrillO, type QuadO, type SwimO, type WingedO } from './plans'
import { along, type Frame, type HeadKind, type HeadO, type Pose } from './rig'

/**
 * Diseño de cada especie: plano corporal, proporciones, cabeza, piel y sus dos coloraciones (normal y rara).
 * `size` es la talla real que fija la escala: alto en metros de los que caminan (con la postura del dibujo),
 * envergadura de los que vuelan y largo de los que nadan.
 */
export interface SpeciesArt {
  readonly draw: (fr: Frame, p: Pose) => void
  readonly size: number
  readonly by: 'stature' | 'span' | 'length'
  readonly n: Skin
  readonly r: Skin
}

function pat(kind: PatternKind, size: number, amount = 0.5, reach = -0.1): Pattern {
  return { kind, size, amount, reach }
}

/** Piel: cuerpo, vientre, patrón, acento, iris y extras. */
function sk(body: string, belly: string, pt: string, accent: string, iris = '#f2a93b', x: Partial<Skin> = {}): Skin {
  return { body, belly, pat: pt, accent, iris, ...x }
}

function head(kind: HeadKind, len: number, dep: number, eye: 1 | 2 | 3 | 4, x: Partial<HeadO> = {}): HeadO {
  return { kind, len, dep, eye, ...x }
}

// ---------------------------------------------------------------- plantillas

type Bi = Partial<Omit<BipedO, 'head' | 'neck' | 'arm' | 'leg'>> & { head: HeadO; neck?: Partial<BipedO['neck']>; arm?: Partial<BipedO['arm']>; leg?: Partial<BipedO['leg']> }

/** Gran terópodo: tronco casi horizontal, cuello en S y cola en contrapeso. */
const theropod = (o: Bi): BipedO => ({
  hip: 40, bulk: 1, trunk: 30, tail: 62, tailUp: 8, pitch: 16, headAng: -4, coat: 'scale', ...o,
  neck: { len: 22, ang: 58, r: 8.5, ...o.neck }, arm: { kind: 'claw', len: 15, ...o.arm }, leg: { w: 1, foot: 'claw', ...o.leg },
})
/** Rapaz emplumada: ligera, cola rígida y alas plegadas. */
const raptor = (o: Bi): BipedO => ({
  hip: 34, bulk: 0.8, trunk: 25, tail: 62, tailUp: 9, pitch: 18, headAng: -6, coat: 'fuzz', tailFan: 'frond', ...o,
  neck: { len: 22, ang: 62, r: 5.6, ...o.neck }, arm: { kind: 'wing', len: 21, ...o.arm }, leg: { w: 0.86, foot: 'claw', sickle: true, fuzz: true, ...o.leg },
})
/** Ornitomímido u ovirraptórido: patas largas y cuello erguido. */
const runner = (o: Bi): BipedO => ({
  hip: 42, bulk: 0.72, trunk: 25, tail: 48, tailUp: 5, pitch: 14, headAng: -8, coat: 'fuzz', ...o,
  neck: { len: 34, ang: 72, r: 4.4, ...o.neck }, arm: { kind: 'claw', len: 19, ...o.arm }, leg: { w: 0.8, foot: 'claw', ...o.leg },
})
/** Hadrosaurio o iguanodonte a cuatro patas. */
const hadro = (o: Bi): BipedO => ({
  hip: 40, bulk: 1.02, trunk: 34, tail: 60, tailUp: -2, pitch: 4, headAng: -16, coat: 'scale', fore: 34, bellyAt: 0.42, ...o,
  neck: { len: 27, ang: 52, r: 7, ...o.neck }, arm: { kind: 'hoof', len: 18, ...o.arm }, leg: { w: 1.06, foot: 'hoof', ...o.leg },
})
/** Pequeño ornitisquio bípedo. */
const ornith = (o: Bi): BipedO => ({
  hip: 34, bulk: 0.88, trunk: 25, tail: 56, tailUp: 5, pitch: 16, headAng: -8, coat: 'scale', ...o,
  neck: { len: 19, ang: 60, r: 6, ...o.neck }, arm: { kind: 'claw', len: 14, ...o.arm }, leg: { w: 0.95, foot: 'claw', ...o.leg },
})

type Qu = Partial<Omit<QuadO, 'head' | 'neck' | 'tail' | 'leg'>> & { head: HeadO; neck?: Partial<QuadO['neck']>; tail?: Partial<QuadO['tail']>; leg?: Partial<QuadO['leg']> }

const sauropod = (o: Qu): QuadO => ({
  hip: 38, sho: 38, len: 36, r: [13, 15.5, 13.5], headAng: -18, bellyAt: 0.46, ...o,
  tail: { len: 78, up: -10, r: 9, whip: true, ...o.tail }, neck: { len: 62, ang: 46, r0: 9.5, r1: 4.8, curve: 0.13, ...o.neck }, leg: { w: 1.2, kind: 'pillar', nails: 3, ...o.leg },
})
const ceratops = (o: Qu): QuadO => ({
  hip: 32, sho: 28, len: 32, r: [12.5, 14.5, 12.5], headAng: -16, bellyAt: 0.44, ...o,
  tail: { len: 38, up: -9, r: 7.5, ...o.tail }, neck: { len: 9, ang: 16, r0: 11, r1: 9, curve: 0, ...o.neck }, leg: { w: 1.16, kind: 'pillar', nails: 3, ...o.leg },
})
const thyreo = (o: Qu): QuadO => ({
  hip: 34, sho: 23, len: 36, r: [13.5, 15, 11], headAng: -12, bellyAt: 0.46, ...o,
  tail: { len: 56, up: -4, r: 8.5, ...o.tail }, neck: { len: 17, ang: 4, r0: 7.6, r1: 5.4, curve: 0, ...o.neck }, leg: { w: 1.05, kind: 'pillar', nails: 3, ...o.leg },
})
/** Reptil o anfibio a gatas. */
const crawler = (o: Qu): QuadO => ({
  hip: 17, sho: 16, len: 44, r: [9.5, 11, 9.5], headAng: -2, bellyAt: 0.24, ...o,
  tail: { len: 78, up: -9, r: 7.5, ...o.tail }, neck: { len: 11, ang: 6, r0: 8.5, r1: 7.4, curve: 0, ...o.neck }, leg: { w: 1.35, kind: 'sprawl', ...o.leg },
})

const flyer = (o: Omit<WingedO, 'wing' | 'fuzz' | 'tail' | 'head'> & Partial<WingedO>): WingedO => ({ wing: 'membrane', fuzz: true, tail: { len: 0, kind: 'none' }, head: undefined, ...o })

const B = (o: BipedO) => (fr: Frame, p: Pose): void => biped(fr, p, o)
const Q = (o: QuadO) => (fr: Frame, p: Pose): void => quad(fr, p, o)
const W = (o: WingedO) => (fr: Frame, p: Pose): void => winged(fr, p, o)
const S = (o: SwimO) => (fr: Frame, p: Pose): void => swimmer(fr, p, o)

function art(draw: SpeciesArt['draw'], size: number, by: SpeciesArt['by'], n: Skin, r: Skin): SpeciesArt {
  return { draw, size, by, n, r }
}

// ---------------------------------------------------------------- adornos de cabeza

const brow = (len: number, h: number) => (f: Frame, L: number, D: number): void => {
  f.at(D * 0.24, { pair: true })
  f.tube([L * 0.12, D * 0.42, 1, L * 0.24, D * 0.5 + h, 1.7, L * 0.24 + len, D * 0.4, 0.9], M.accent)
  f.done()
}
/** Dos crestas finas paralelas (Dilophosaurus). */
const twinCrest = (f: Frame, L: number, D: number): void => {
  for (const far of [true, false]) {
    const o = far && !f.r.turned ? 2.4 : 0
    f.at(far ? -D * 0.2 : D * 0.2, { thick: 0.7, lean: (x, y) => Math.max(0, f.U(x, y) - D * 0.4) * 0.22 * f.s })
    f.poly([L * 0.72 + o, D * 0.12, L * 0.62 + o, D * 0.74, L * 0.4 + o, D * 1.16, L * 0.16 + o, D * 1.02, L * 0.06 + o, D * 0.5, L * 0.2 + o, D * 0.3], far ? M.farAccent : M.accent, (x, y) => ((x + y * 2) % 7 === 0 ? 1 : y < f.Y(L * 0.4, D * 0.86) ? 3 : 2))
    f.done()
  }
}
/** Abanico en peineta sobre la frente (Cryolophosaurus). */
const combCrest = (f: Frame, L: number, D: number): void => {
  // Atravesada en la frente: de cara es un abanico que se abre y se redondea arriba.
  f.at(0, { thick: (x, y) => {
    const v = Math.max(0, Math.min(1, (f.U(x, y) - D * 0.3) / (D * 0.7)))
    return D * f.s * (0.16 + 0.3 * v) * Math.sqrt(1 - Math.pow(v, 5))
  } })
  f.poly([L * 0.42, D * 0.2, L * 0.62, D * 0.56, L * 0.56, D * 0.86, L * 0.36, D * 1.0, L * 0.12, D * 0.94, -L * 0.02, D * 0.7, L * 0.04, D * 0.3], M.accent, (x) => ((x | 0) % 3 === 0 ? 1 : 3))
  f.done()
}
const domeHead = (k: number, spikes: boolean) => (f: Frame, L: number, D: number): void => {
  f.at(0, { girth: 0.86 })
  f.tube([-L * 0.02, D * 0.3, D * 0.2, L * 0.16, D * 0.44, D * 0.36 * k, L * 0.42, D * 0.34, D * 0.3 * k, L * 0.58, D * 0.16, D * 0.14], M.accent)
  f.done()
  if (spikes) for (const [a, b] of [[-0.08, 0.28], [-0.1, 0.06], [0.72, 0.1], [0.62, 0.2]] as const) {
    f.r.put(f.X(a * L, b * D), f.Y(a * L, b * D), M.horn, 3, false)
    f.r.put(f.X(a * L, b * D) + 1, f.Y(a * L, b * D), M.horn, 1, false)
  }
}
const tubeCrest = (len: number) => (f: Frame, L: number, D: number): void => {
  f.tube([L * 0.62, D * 0.1, 1.8, L * 0.3, D * 0.52, 3, -L * 0.1, D * 0.78, 3.1, -len * 0.62, D * 0.86, 2.7, -len, D * 0.6, 2], M.accent, { pat: pat('bands', 7, 0.3), patMat: M.accent2 })
  f.done()
}
const helmet = (h: number, back: number) => (f: Frame, L: number, D: number): void => {
  const y0 = f.Y(0, D * 0.2)
  const H = (h + D * 0.4) * f.s
  f.at(0, { thick: 1.6 })
  f.poly([L * 0.66, D * 0.08, L * 0.56, D * 0.4 + h * 0.5, L * 0.36, D * 0.36 + h, L * 0.06 - back * 0.3, D * 0.34 + h * 0.96, -L * 0.14 - back, D * 0.24 + h * 0.5, -L * 0.1, D * 0.08], M.accent, (_x, y) => ((y0 - y) / H > 0.78 ? 3 : (y0 - y) / H > 0.36 ? 2 : 1), false, (_x, y) => ((y0 - y) / H > 0.8 ? M.accent2 : M.accent))
  f.done()
}
/** Hacha de Lambeosaurus: placa hacia delante y púa hacia atrás. */
const hatchet = (f: Frame, L: number, D: number): void => {
  horn(f, L * 0.1, D * 0.4, L * 0.62, 146, 8, 2)
  f.at(0, { thick: 1.3 })
  f.poly([L * 0.6, D * 0.1, L * 0.66, D * 0.86, L * 0.52, D * 1.36, L * 0.22, D * 1.3, L * 0.1, D * 0.84, L * 0.12, D * 0.32], M.accent, (x, y) => ((x * 2 + y) % 9 === 0 ? 1 : y < f.Y(L * 0.4, D * 0.9) ? 3 : 2), false, (_x, y) => (y < f.Y(L * 0.4, D * 1.12) ? M.accent2 : M.accent))
  f.done()
}
/** Penacho de plumas en la nuca. */
const tuft = (n: number, len: number, up = 128) => (f: Frame, L: number, D: number): void => {
  for (let i = 0; i < n; i++) {
    const a = ((up + i * (52 / n)) * Math.PI) / 180
    const f0 = L * (0.2 - i * 0.05)
    const u0 = D * (0.36 - i * 0.05)
    f.tube([f0, u0, 1.3, f0 + Math.cos(a) * len * 0.6, u0 + Math.sin(a) * len * 0.6, 1.1, f0 + Math.cos(a + 0.35) * len, u0 + Math.sin(a + 0.3) * len, 0.5], M.accent, { shift: i % 2 })
  }
  f.done()
}
/** Casco redondeado de ovirraptórido. */
const casque = (h: number, len: number) => (f: Frame, L: number, D: number): void => {
  const y0 = f.Y(0, D * 0.2)
  f.at(0, { thick: 1.4 })
  f.poly([L * 0.74, -D * 0.02, L * 0.7, D * 0.3 + h * 0.6, L * 0.5, D * 0.36 + h, L * 0.2, D * 0.4 + h * 0.7, L * 0.2 - len, D * 0.36, L * 0.2, D * 0.22], M.accent, (x, y) => (y0 - y > (D * 0.2 + h * 0.62) * f.s ? 3 : (x + y) % 6 === 0 ? 1 : 2))
  f.done()
}
const wattle = (f: Frame, L: number, D: number): void => {
  f.tube([L * 0.24, -D * 0.5, 1.7, L * 0.16, -D * 0.84, 2.2, L * 0.12, -D * 1.04, 1.2], M.accent)
  f.done()
}
const cheekHorns = (f: Frame, L: number, D: number): void => {
  f.at(D * 0.44, { pair: true, lean: f.spread(L * 0.04, D * 0.1, 0.9) })
  horn(f, L * 0.02, -D * 0.12, L * 0.36, 208, -18, 1.8)
  horn(f, L * 0.06, D * 0.34, L * 0.34, 150, 14, 1.8)
}
/** Cuernos de frente y nariz de ceratopsio (se dibujan tras la cabeza). */
const horns = (browLen: number, browAng: number, bend: number, nose: number, noseAng = 80) => (f: Frame, L: number, D: number): void => {
  f.at(0, { girth: 1 })
  if (nose > 0) horn(f, L * 0.76, D * 0.12, nose, noseAng, 12, 2.6)
  // De frente, los dos cuernos de la frente nacen sobre cada ojo y se separan hacia la punta.
  f.at(D * 0.26, { pair: true, girth: 1, lean: f.spread(L * 0.26, D * 0.42, 0.34) })
  if (browLen > 0) horn(f, L * 0.26, D * 0.42, browLen, browAng, bend, 2.5)
}
const farHorn = (browLen: number, browAng: number, bend: number) => (f: Frame, L: number, D: number): void => {
  // Al girar, el cuerno lejano es el espejo del cercano (`horns`).
  if (browLen > 0 && !f.r.turned) horn(f, L * 0.4, D * 0.4, browLen * 0.94, browAng, bend, 2.1, true)
}
const boss = (f: Frame, L: number, D: number): void => {
  f.at(0, { girth: 1.2 })
  f.tube([L * 0.8, D * 0.06, 2.4, L * 0.6, D * 0.3, 3.8, L * 0.34, D * 0.44, 3.2], M.horn, { pat: pat('mottle', 4, 0.6, -1), patMat: M.accent2 })
  f.done()
}
const tusks = (len: number) => (f: Frame, L: number, D: number): void => horn(f.at(D * 0.26, { pair: true }), L * 0.6, -D * 0.34, len, -98, 14, 1.5)
const sabers = (len: number) => (f: Frame, L: number, D: number): void => {
  f.at(D * 0.17, { pair: true })
  f.tube([L * 0.8, -D * 0.26, 1.35, L * 0.79, -D * 0.26 - len * 0.55, 1.15, L * 0.72, -D * 0.26 - len, 0.4], M.tooth)
  f.done()
}

/** Gola + cuernos lejanos entre cuerpo y cabeza. */
function shield(o: FrillO, D: number, far?: (f: Frame, L: number, D: number) => void, L = 0) {
  return (h: Frame): void => {
    far?.(h, L, D)
    frill(h, o, D)
  }
}

// ---------------------------------------------------------------- lomos

const plates = (n: number, h: number, w: number, from = 0.16, to = 0.93) => (fr: Frame, s: readonly number[]): void => {
  // Dos hileras alternas: la lejana, más oscura, asoma entre las cercanas. De frente se abren en abanico, cada una lo suyo.
  const v = (x: number, y: number): number => Math.max(0, fr.U(x, y) - (s[10] ?? 0)) * (0.3 + 0.24 * Math.sin((fr.F(x, y) / w) * 2.4)) * fr.s
  fr.at(-w * 0.32, { thick: 1.7, lean: v })
  ridge(fr, s, from + 0.035, to - 0.03, n - 1, (t) => h * 0.9 * Math.pow(Math.sin(Math.PI * (0.1 + t * 0.78)), 0.8) + 2, w, M.farAccent, 'plate')
  fr.at(w * 0.32, { thick: 1.7, lean: v })
  ridge(fr, s, from, to, n, (t) => h * Math.pow(Math.sin(Math.PI * (0.1 + t * 0.78)), 0.8) + 2.5, w, M.accent, 'plate')
}
/** Púas de la cola (thagomizer). */
const tailSpikes = (len: number, n = 2) => (fr: Frame, s: readonly number[]): void => {
  for (let i = 0; i < n; i++) {
    const [f, u, r] = along(s, 0.025 + i * 0.05)
    fr.at(-r * 0.4, { lean: fr.spread(f, u, 0.9) })
    horn(fr, f + 1.5, u + r * 0.4, len, 128, 12, 1.5, true)
    fr.at(r * 0.4, { lean: fr.spread(f, u, 0.9) })
    horn(fr, f, u + r * 0.5, len, 146, 10, 1.6)
  }
}
const club = (r: number) => (fr: Frame, s: readonly number[]): void => {
  const f = s[0] ?? 0
  const u = s[1] ?? 0
  // Dos placas óseas redondeadas, con el surco entre ambas, y la pieza menuda de la punta.
  fr.at(0, { girth: 1.5 })
  fr.tube([f + r * 1.7, u, r * 0.42, f + r * 0.8, u, r * 0.8, f - r * 0.1, u + 0.2, r], M.accent)
  fr.done()
  fr.tube([f + r * 0.3, u - r * 0.5, r * 0.34, f - r * 0.5, u - r * 0.44, r * 0.62], M.accent)
  fr.done()
}
const armour = (cols: number, rows: readonly number[], size: number, spikes: number) => (fr: Frame, s: readonly number[]): void => {
  osteoderms(fr, s, 0.2, 0.86, cols, rows, size, M.accent)
  if (spikes > 0) for (let i = 0; i < 6; i++) {
    const [f, u, r] = along(s, 0.36 + i * 0.085)
    // Salen de los costados, casi en horizontal.
    fr.at(r * fr.r.build * 0.92, { pair: true, girth: 1, lean: fr.spread(f, u - r * 0.18, 1.1) })
    horn(fr, f, u - r * 0.18, spikes * (0.8 + (i > 3 ? 0.5 : 0)), 206 - i * 6, -10, 2)
  }
}
const both = (...f: ((fr: Frame, s: readonly number[], p: Pose) => void)[]) => (fr: Frame, s: readonly number[], p: Pose): void => { for (const g of f) g(fr, s, p) }
const croc = (n: number, h: number, from = 0.06, to = 0.78) => (fr: Frame, s: readonly number[]): void => {
  ridge(fr, s, from, to, n, (t) => h * (0.7 + 0.5 * Math.sin(Math.PI * t)), 1.5, M.pat, 'spike', 0.7)
}
const backSail = (h: number, from: number, to: number, ribs: number, cross = false) => (fr: Frame, s: readonly number[]): void => {
  sail(fr, s, from, to, (t) => h * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t))), 0.72), M.accent, M.accent2, ribs, 0.05)
  if (!cross) return
  // Travesaños óseos del Edaphosaurus.
  for (let i = 1; i < ribs; i++) for (let k = 1; k <= 3; k++) {
    const t = i / ribs
    const [f, u, r, tf, tu] = along(s, from + (to - from) * t)
    const q = r + h * Math.pow(Math.sin(Math.PI * t), 0.72) * (k / 3.6)
    const x = fr.X(f - tu * q, u + tf * q)
    const y = fr.Y(f - tu * q, u + tf * q)
    fr.r.put(x - 1, y, M.horn, 2, true); fr.r.put(x, y, M.horn, 3, true); fr.r.put(x + 1, y, M.horn, 1, true)
  }
}

// ---------------------------------------------------------------- las 108

export const ART: Readonly<Record<SpeciesId, SpeciesArt>> = {
  // ================================================================ terópodos
  trex: art(B(theropod({ hip: 42, bulk: 1.06, trunk: 31, tail: 60, head: head('tyrant', 34, 25, 4, { food: 'meat', front: brow(4, 1.5) }), neck: { len: 20, ang: 56, r: 10.5 }, arm: { kind: 'tiny', len: 11 }, pat: pat('stripes', 9, 0.42, 0.05) })), 4.4, 'stature',
    sk('#5f8a3c', '#e8dcae', '#38602c', '#3f6a2c', '#f6b52e'), sk('#5a6478', '#d5dbe6', '#2f3648', '#b8323a', '#ff5a3c')),
  giganotosaurus: art(B(theropod({ hip: 41, trunk: 33, tail: 66, pitch: 13, head: head('allo', 37, 22, 4, { food: 'meat', front: brow(7, 2) }), neck: { len: 22, ang: 52, r: 9 }, arm: { kind: 'claw', len: 11 }, pat: pat('bands', 13, 0.34), ridge: { n: 15, h: 3, w: 1.4, kind: 'spike', from: 0.3, to: 0.92 } })), 4.6, 'stature',
    sk('#c2783f', '#f2dcb2', '#7d3f22', '#8e3b1e', '#ffd24a'), sk('#2f3a4c', '#a9b5c6', '#161d2a', '#22b8cf', '#5ff0ff')),
  spinosaurus: art(B(theropod({ hip: 34, bulk: 1.04, trunk: 36, tail: 68, tailUp: 4, pitch: 12, head: head('spino', 40, 18, 3, { food: 'fish', front: (f, L, D) => f.tube([L * 0.24, D * 0.42, 1.4, L * 0.34, D * 0.5, 1.8, L * 0.44, D * 0.28, 1], M.accent).done() }), neck: { len: 27, ang: 50, r: 7.6 }, arm: { kind: 'claw', len: 19 }, sail: { from: 0.32, to: 0.74, h: 29, shape: 'round' }, pat: pat('mottle', 7, 0.5, 0) })), 5, 'stature',
    sk('#6b5a9e', '#eadfc2', '#4a3d78', '#e0803a', '#ffd24a', { accent2: '#b8402c' }), sk('#1f8a80', '#d8f3e6', '#125a58', '#f2c230', '#ff8a3c', { accent2: '#e0662a' })),
  allosaurus: art(B(theropod({ hip: 40, bulk: 0.94, trunk: 30, head: head('allo', 30, 20, 3, { food: 'meat', mask: false, front: (f, L, D) => { f.poly([L * 0.4, D * 0.3, L * 0.3, D * 0.82, L * 0.12, D * 0.56, L * 0.14, D * 0.36], M.accent, 2).done() } }), arm: { kind: 'claw', len: 17 }, pat: pat('stripes', 11, 0.4, 0.1) })), 3.4, 'stature',
    sk('#b58a50', '#f0e0bd', '#6f4a28', '#d23c2a', '#ffcf40'), sk('#d9dee6', '#ffffff', '#7f93b2', '#2f63d8', '#5fb8ff')),
  carnotaurus: art(B(theropod({ hip: 42, bulk: 0.96, trunk: 30, tail: 64, head: head('abeli', 25, 22, 3, { food: 'meat', back: (f, L, D) => horn(f, L * 0.36, D * 0.44, 7.5, 64, 26, 2.8, true), front: (f, L, D) => horn(f, L * 0.24, D * 0.5, 8.5, 74, 30, 3.2) }), neck: { len: 21, ang: 54, r: 9 }, arm: { kind: 'tiny', len: 7 }, pat: pat('dapple', 6, 0.7, 0), ridge: { n: 13, h: 2.2, w: 1.6, kind: 'scute', from: 0.3, to: 0.9 } })), 3.1, 'stature',
    sk('#b8453a', '#f0cfa8', '#6e2320', '#7e2a22', '#ffe05a'), sk('#2f9560', '#dcf6e2', '#175a3c', '#e8c22e', '#ffd84a')),
  dilophosaurus: art(B(theropod({ hip: 40, bulk: 0.78, trunk: 27, tail: 62, head: head('allo', 25, 14, 3, { food: 'meat', back: twinCrest }), neck: { len: 27, ang: 62, r: 6 }, arm: { kind: 'claw', len: 17 }, leg: { w: 0.86 }, pat: pat('bands', 10, 0.36, 0) })), 2.5, 'stature',
    sk('#7aa53c', '#eef4c8', '#3f6a24', '#ee6a24', '#ffd23a', { accent2: '#a8321c' }), sk('#2f86c4', '#dcf0fb', '#1c4f86', '#ef3f62', '#ffe05a')),
  baryonyx: art(B(theropod({ hip: 36, trunk: 33, tail: 62, pitch: 12, head: head('spino', 35, 15, 3, { food: 'fish', front: (f, L, D) => f.tube([L * 0.16, D * 0.44, 1, L * 0.28, D * 0.56, 1.5, L * 0.4, D * 0.24, 0.9], M.accent).done() }), neck: { len: 28, ang: 48, r: 7 }, arm: { kind: 'single', len: 18 }, pat: pat('lateral', 14, 0.6, 0) })), 2.9, 'stature',
    sk('#5b7a58', '#ece2c4', '#35503f', '#c26a34', '#ffb83a'), sk('#3a5aa6', '#e2ecfb', '#22386e', '#f0c02a', '#ffd84a')),
  irritator: art(B(theropod({ hip: 36, bulk: 0.86, trunk: 29, tail: 58, pitch: 12, head: head('spino', 30, 14, 3, { food: 'fish', front: (f, L, D) => f.poly([L * 0.44, D * 0.1, L * 0.3, D * 0.84, L * 0.04, D * 0.9, -L * 0.04, D * 0.38, L * 0.14, D * 0.34], M.accent, (x) => ((x | 0) % 3 ? 2 : 1)).done() }), neck: { len: 26, ang: 52, r: 6 }, arm: { kind: 'single', len: 16 }, pat: pat('stripes', 7, 0.45, 0) })), 2.3, 'stature',
    sk('#76803e', '#eee7c0', '#46502a', '#dd8a32', '#f04a2a'), sk('#bc3a58', '#fbe0e6', '#741e3a', '#4fd0e0', '#ffe05a')),
  suchomimus: art(B(theropod({ hip: 37, trunk: 34, tail: 66, pitch: 12, head: head('spino', 39, 15, 3, { food: 'fish' }), neck: { len: 29, ang: 50, r: 7.4 }, arm: { kind: 'single', len: 19 }, sail: { from: 0.4, to: 0.8, h: 9, shape: 'ridge' }, pat: pat('bands', 12, 0.38, 0) })), 3.3, 'stature',
    sk('#8b7648', '#efe4c4', '#54452c', '#3d7a92', '#ffc23a', { accent2: '#8fd0d8' }), sk('#e2dccd', '#ffffff', '#9a917e', '#1b9db4', '#35d6e8')),
  majungasaurus: art(B(theropod({ hip: 36, bulk: 1, trunk: 31, tail: 62, head: head('abeli', 25, 20, 3, { food: 'meat', front: (f, L, D) => horn(f, L * 0.32, D * 0.52, 4.6, 86, 8, 2.8) }), neck: { len: 20, ang: 52, r: 8.4 }, arm: { kind: 'tiny', len: 7 }, pat: pat('mottle', 6, 0.55, 0) })), 2.5, 'stature',
    sk('#9c5a40', '#f0d6c0', '#5b2c26', '#3f2a2a', '#ffd23a'), sk('#dfe3ea', '#ffffff', '#8b95a8', '#ee7328', '#ff9a3c')),
  torvosaurus: art(B(theropod({ hip: 38, bulk: 1.08, trunk: 32, tail: 62, head: head('tyrant', 34, 20, 3, { food: 'meat', front: brow(6, 1) }), neck: { len: 19, ang: 52, r: 9.6 }, arm: { kind: 'claw', len: 14 }, pat: pat('stripes', 14, 0.55, -0.05) })), 3.1, 'stature',
    sk('#75655a', '#ece1d4', '#3f322e', '#c43a28', '#ff8a2a'), sk('#35704a', '#dcf4e2', '#1b4028', '#ecc42e', '#ffe05a')),
  mapusaurus: art(B(theropod({ hip: 41, trunk: 32, tail: 66, pitch: 14, head: head('allo', 34, 20, 3, { food: 'meat', front: brow(5, 1.6) }), arm: { kind: 'claw', len: 11 }, pat: pat('rosette', 8, 0.6, 0) })), 3.8, 'stature',
    sk('#9a6240', '#f4dfc2', '#4a2c20', '#2f2622', '#ffd84a'), sk('#647488', '#e2e9f1', '#38465a', '#f2d23a', '#ffe55a')),
  saurophaganax: art(B(theropod({ hip: 42, bulk: 1.02, trunk: 32, tail: 66, head: head('allo', 33, 21, 3, { food: 'meat', back: (f, L, D) => horn(f, L * 0.36, D * 0.36, 6, 98, 24, 2, true), front: (f, L, D) => horn(f, L * 0.24, D * 0.42, 7, 104, 24, 2.4) }), arm: { kind: 'claw', len: 18 }, pat: pat('saddle', 10, 0.5, 0.3) })), 3.9, 'stature',
    sk('#7c6a66', '#ebdfd8', '#3c3038', '#ea8428', '#ffb52a'), sk('#b9c5d2', '#ffffff', '#5d7088', '#d82a2a', '#ff5a4a')),
  carcharodontosaurus: art(B(theropod({ hip: 43, bulk: 1.05, trunk: 33, tail: 66, pitch: 14, head: head('allo', 39, 24, 4, { food: 'meat', front: brow(9, 2.2) }), neck: { len: 21, ang: 54, r: 10 }, arm: { kind: 'claw', len: 11 }, pat: pat('stripes', 8, 0.5, 0.15) })), 4.4, 'stature',
    sk('#b86a3c', '#f6dfbf', '#5e2e1c', '#46271c', '#ffe05a'), sk('#34343e', '#a5a5b4', '#17171f', '#e03c3c', '#ff5a4a')),
  cryolophosaurus: art(B(theropod({ hip: 39, bulk: 0.86, trunk: 28, tail: 60, head: head('allo', 26, 16, 3, { food: 'meat', back: combCrest }), neck: { len: 24, ang: 60, r: 6.8 }, arm: { kind: 'claw', len: 15 }, coat: 'fuzz', pat: pat('stripes', 9, 0.45, 0) })), 2.6, 'stature',
    sk('#5d7ba0', '#e9f0f7', '#33496e', '#eba236', '#ffd23a'), sk('#ddd6c8', '#ffffff', '#9c9484', '#dc3a2a', '#ff6a3c')),
  nanuqsaurus: art(B(theropod({ hip: 38, bulk: 0.96, trunk: 28, tail: 54, head: head('tyrant', 27, 20, 3, { food: 'meat' }), neck: { len: 19, ang: 56, r: 9 }, arm: { kind: 'tiny', len: 9 }, coat: 'shag', pat: pat('stripes', 9, 0.4, 0.1), mane: true })), 2.3, 'stature',
    sk('#c3b8a6', '#f8f4ea', '#6d6a72', '#59657a', '#6fd0ff'), sk('#343a48', '#aab3c4', '#161a26', '#3aaee8', '#7fe6ff')),
  yutyrannus: art(B(theropod({ hip: 41, bulk: 1.04, trunk: 31, tail: 60, head: head('tyrant', 32, 22, 3, { food: 'meat', front: (f, L, D) => f.tube([L * 0.3, D * 0.42, 1.4, L * 0.52, D * 0.52, 2, L * 0.76, D * 0.22, 1.2], M.accent).done() }), neck: { len: 21, ang: 56, r: 10 }, arm: { kind: 'claw', len: 15 }, coat: 'shag', pat: pat('saddle', 9, 0.5, 0.42), mane: true, tailFan: 'bristle' })), 3.4, 'stature',
    sk('#e3dac8', '#ffffff', '#a88f72', '#bc4a26', '#ffb52a'), sk('#41365c', '#cdc4e6', '#1f1836', '#2fc0d8', '#7ff0ff')),
  tarbosaurus: art(B(theropod({ hip: 43, bulk: 1, trunk: 31, tail: 62, pitch: 18, head: head('tyrant', 35, 22, 4, { food: 'meat', front: brow(5, 2) }), neck: { len: 23, ang: 58, r: 9.6 }, arm: { kind: 'tiny', len: 8 }, pat: pat('bands', 11, 0.45, 0), ridge: { n: 17, h: 3.4, w: 1.3, kind: 'spike', from: 0.34, to: 0.96 } })), 4.3, 'stature',
    sk('#b5803e', '#f3e2b4', '#6a3a1c', '#c2401e', '#ffde3a'), sk('#23383c', '#a8d0c8', '#0f1c20', '#38e0a4', '#8affd0')),
  alioramus: art(B(theropod({ hip: 41, bulk: 0.8, trunk: 28, tail: 62, head: head('allo', 31, 14, 3, { food: 'meat', front: (f, L, D) => { for (let i = 0; i < 6; i++) horn(f, L * (0.46 + i * 0.075), D * (0.3 - i * 0.045), 3.2, 92, 6, 1.1) } }), neck: { len: 24, ang: 58, r: 6.6 }, arm: { kind: 'tiny', len: 9 }, leg: { w: 0.86 }, pat: pat('stripes', 7, 0.42, 0.05) })), 2.3, 'stature',
    sk('#c79a5a', '#f8ebc8', '#8a5228', '#a8341e', '#ffd23a'), sk('#4a6a9c', '#dfe9f8', '#28406c', '#f0a02a', '#ffd84a')),
  concavenator: art(B(theropod({ hip: 40, bulk: 0.94, trunk: 30, tail: 60, head: head('allo', 29, 19, 3, { food: 'meat' }), arm: { kind: 'wing', len: 14 }, coat: 'scale', sail: { from: 0.42, to: 0.66, h: 17, shape: 'hump' }, pat: pat('mottle', 8, 0.55, 0) })), 2.7, 'stature',
    sk('#4f7f5e', '#e6f0cf', '#2c5442', '#d9762e', '#ffd23a', { accent2: '#f4c24a' }), sk('#8a3f8e', '#f3e0f5', '#54235c', '#f2c230', '#ffe05a', { accent2: '#ff8a4a' })),
  acrocanthosaurus: art(B(theropod({ hip: 42, bulk: 1.05, trunk: 33, tail: 64, pitch: 14, head: head('allo', 36, 21, 4, { food: 'meat', front: brow(7, 2) }), neck: { len: 23, ang: 52, r: 9.4 }, arm: { kind: 'claw', len: 15 }, sail: { from: 0.2, to: 0.96, h: 10, shape: 'ridge' }, pat: pat('stripes', 10, 0.5, 0) })), 4.7, 'stature',
    sk('#5a7a4a', '#ece6c0', '#2f4a30', '#a83c22', '#ffcf2a', { accent2: '#e88a34' }), sk('#3b3f58', '#c5cbe0', '#1d2034', '#c83ad0', '#ff9af0', { accent2: '#f0a0ff' })),

  // ---------------------------------------------------------------- rapaces y emplumados
  velociraptor: art(B(raptor({ head: head('raptor', 22, 12, 3, { food: 'meat', back: tuft(4, 9) }), pat: pat('stripes', 6, 0.45, 0) })), 0.75, 'stature',
    sk('#c98a46', '#f7e6c2', '#7a4722', '#2f6fd0', '#ffd23a', { accent2: '#f3efe2' }), sk('#4d5c74', '#d8dfe9', '#28344a', '#ee3f5c', '#ff8a6a', { accent2: '#ffd8dc' })),
  deinonychus: art(B(raptor({ hip: 36, bulk: 0.92, trunk: 27, head: head('raptor', 25, 14, 3, { food: 'meat', back: tuft(5, 8, 134) }), neck: { len: 22, ang: 60, r: 6.6 }, pat: pat('saddle', 7, 0.5, 0.3) })), 1.25, 'stature',
    sk('#7c8696', '#eef1f5', '#3a4354', '#ec9a28', '#ffb52a', { accent2: '#3a3038' }), sk('#8458cc', '#efe8fb', '#4a2c86', '#26c8d8', '#7ff0ff', { accent2: '#eafcff' })),
  utahraptor: art(B(raptor({ hip: 38, bulk: 1.08, trunk: 30, tail: 58, head: head('raptor', 29, 17, 3, { food: 'meat', back: tuft(6, 9, 136) }), neck: { len: 22, ang: 56, r: 8.4 }, arm: { len: 23 }, coat: 'shag', leg: { w: 1 }, pat: pat('bands', 9, 0.4, 0) })), 2, 'stature',
    sk('#96602f', '#f8e2b0', '#4c2c18', '#d63a28', '#ffd23a', { accent2: '#f6e6c4' }), sk('#e2e6ec', '#ffffff', '#9aa8ba', '#1a90d0', '#4fd0ff', { accent2: '#16344e' })),
  troodon: art(B(raptor({ hip: 38, bulk: 0.7, trunk: 23, tail: 52, head: head('raptor', 20, 13, 4, { food: 'meat', back: tuft(4, 8, 120) }), neck: { len: 23, ang: 68, r: 4.8 }, arm: { len: 18 }, pat: pat('dapple', 5, 0.7, 0) })), 1.05, 'stature',
    sk('#7f9c62', '#eef4d8', '#46603a', '#e4b428', '#ffe03a', { accent2: '#5a4630' }), sk('#c84a80', '#fce6f0', '#7c2450', '#2fc6d6', '#8af4ff', { accent2: '#fff0f6' })),
  compsognathus: art(B(theropod({ hip: 30, bulk: 0.72, trunk: 22, tail: 62, tailUp: 7, pitch: 20, head: head('compy', 19, 11, 3, { food: 'meat' }), neck: { len: 21, ang: 66, r: 4.4 }, arm: { kind: 'claw', len: 12 }, leg: { w: 0.8 }, coat: 'fuzz', pat: pat('bands', 7, 0.35, 0) })), 0.42, 'stature',
    sk('#8cb84a', '#f6fbdc', '#4d7a28', '#c4622a', '#ffb52a'), sk('#e88a3e', '#ffeed6', '#9a4418', '#5a2412', '#ffe05a')),
  gallimimus: art(B(runner({ head: head('ostrich', 19, 10, 3, { food: 'leaf' }), pat: pat('saddle', 8, 0.5, 0.35), tailFan: 'bristle' })), 2.6, 'stature',
    sk('#d3ae6e', '#fcf4de', '#93683a', '#8a5a2c', '#ff9a2a', { beak: '#8a7458' }), sk('#2aa2bc', '#dbf7fb', '#156076', '#ee70b0', '#ffe05a', { beak: '#e8b04a' })),
  ornithomimus: art(B(runner({ hip: 41, head: head('ostrich', 18, 10, 3, { food: 'leaf' }), arm: { kind: 'wing', len: 20 }, coat: 'shag', tailFan: 'fan', pat: pat('mottle', 6, 0.4, 0.2) })), 2.1, 'stature',
    sk('#a99a86', '#f9f5ec', '#665a52', '#50607a', '#ffb52a', { beak: '#4a4650', accent2: '#e8e2d4' }), sk('#5c42a6', '#eee6fb', '#341f6c', '#24c0d6', '#8af4ff', { beak: '#f0c04a', accent2: '#ffffff' })),
  oviraptor: art(B(runner({ hip: 36, trunk: 23, tail: 38, head: head('ovi', 16, 14, 3, { food: 'leaf', back: casque(7, 3) }), neck: { len: 25, ang: 68, r: 5 }, arm: { kind: 'wing', len: 20 }, tailFan: 'fan', pat: pat('stripes', 7, 0.35, 0.1) })), 1.25, 'stature',
    sk('#4b78b6', '#e6effa', '#2a4a80', '#ee7a2a', '#ffd23a', { beak: '#e2b45a', accent2: '#fff2d8' }), sk('#ecc63a', '#fffbe0', '#a8801c', '#d2342a', '#ff5a3c', { beak: '#5a4630', accent2: '#ffffff' })),
  therizinosaurus: art(B(runner({ hip: 41, bulk: 1.22, trunk: 27, tail: 36, tailUp: -4, pitch: 30, head: head('theri', 17, 11, 3, { food: 'leaf', back: tuft(4, 7, 140) }), neck: { len: 42, ang: 74, r: 4.8 }, arm: { kind: 'hook', len: 29 }, leg: { w: 1.14 }, coat: 'shag', pat: pat('stripes', 9, 0.4, 0.1) })), 5, 'stature',
    sk('#94714c', '#f1e6cf', '#5c4430', '#d89a38', '#ffc23a', { beak: '#6a5a4a', horn: '#d6cbb0' }), sk('#e8e1d6', '#ffffff', '#b0a595', '#de566a', '#ff7a8a', { beak: '#4a4650' })),
  deinocheirus: art(B(runner({ hip: 40, bulk: 1.24, trunk: 31, tail: 44, pitch: 18, head: head('duck', 26, 12, 3, { food: 'leaf', back: tuft(4, 7, 134) }), neck: { len: 38, ang: 64, r: 5.6 }, arm: { kind: 'hook', len: 24 }, leg: { w: 1.2 }, coat: 'shag', sail: { from: 0.36, to: 0.72, h: 19, shape: 'hump' }, tailFan: 'fan', pat: pat('mottle', 9, 0.4, 0) })), 5.2, 'stature',
    sk('#86603f', '#f3e5cb', '#4f3524', '#dc9630', '#ffc23a', { accent2: '#f2d28a', beak: '#7a6a54' }), sk('#454560', '#d9d9ec', '#23233a', '#ee3f5c', '#ff8a6a', { accent2: '#ff9aa8', beak: '#c8c0d0' })),
  shuvuuia: art(B(runner({ hip: 32, bulk: 0.62, trunk: 18, tail: 44, head: head('bird', 16, 9, 3, { food: 'meat' }), neck: { len: 22, ang: 72, r: 3.4 }, arm: { kind: 'tiny', len: 7 }, leg: { w: 0.72, fuzz: true }, pat: pat('dapple', 5, 0.7, 0.1), tailFan: 'frond' })), 0.55, 'stature',
    sk('#d8bd8e', '#fffaf0', '#94683e', '#8a5630', '#2a1c18', { beak: '#6a5444', accent2: '#fff3d8' }), sk('#5a6e86', '#e9f0f6', '#2f4056', '#f0b03a', '#ffd84a', { beak: '#e8c26a' })),
  mononykus: art(B(runner({ hip: 35, bulk: 0.66, trunk: 19, tail: 50, head: head('bird', 16, 9, 3, { food: 'meat', back: tuft(3, 7, 130) }), neck: { len: 24, ang: 70, r: 3.6 }, arm: { kind: 'single', len: 9 }, leg: { w: 0.74, fuzz: true }, pat: pat('bands', 6, 0.4, 0), tailFan: 'fan' })), 0.8, 'stature',
    sk('#c06a3a', '#fbe6cc', '#6e3220', '#f0d6a0', '#ffd23a', { beak: '#4a3630', accent2: '#8a3a20' }), sk('#e8e4da', '#ffffff', '#8f8a80', '#3a9ad0', '#6fd8ff', { beak: '#3a4a5a', accent2: '#1f4a70' })),
  khaan: art(B(runner({ hip: 34, trunk: 21, tail: 36, head: head('ovi', 15, 13, 3, { food: 'leaf' }), neck: { len: 22, ang: 66, r: 4.8 }, arm: { kind: 'wing', len: 18 }, tailFan: 'fan', pat: pat('mottle', 5, 0.5, 0) })), 0.95, 'stature',
    sk('#a8875e', '#f6ead0', '#5f4630', '#c9482c', '#ffe03a', { beak: '#dba84e', accent2: '#f4e3bc' }), sk('#2f7a6a', '#daf5ea', '#17493f', '#f2a53a', '#ffd84a', { beak: '#f4d27a', accent2: '#fff0c8' })),
  conchoraptor: art(B(runner({ hip: 35, bulk: 0.68, trunk: 20, tail: 38, head: head('ovi', 15, 12, 3, { food: 'leaf', back: tuft(4, 7, 116) }), neck: { len: 24, ang: 70, r: 4.2 }, arm: { kind: 'wing', len: 18 }, tailFan: 'fan', pat: pat('bands', 6, 0.42, 0) })), 0.85, 'stature',
    sk('#d9cbb0', '#fffaf0', '#8a7a68', '#2f9a8a', '#ff9a2a', { beak: '#3f4a52', accent2: '#0f5a58' }), sk('#6a3f7a', '#f0e2f6', '#3c1f4c', '#f07a4a', '#ffd23a', { beak: '#f0c06a', accent2: '#ffe0cc' })),
  citipati: art(B(runner({ hip: 40, bulk: 0.8, trunk: 25, tail: 40, head: head('ovi', 17, 15, 3, { food: 'leaf', back: casque(11, 2) }), neck: { len: 31, ang: 72, r: 4.8 }, arm: { kind: 'wing', len: 24 }, coat: 'shag', tailFan: 'fan', pat: pat('saddle', 7, 0.5, 0.35) })), 1.85, 'stature',
    sk('#3f4a5e', '#e9e2d2', '#1e2636', '#e8a030', '#ffd23a', { beak: '#e86a2a', accent2: '#c83a2a' }), sk('#e6dcc6', '#ffffff', '#b09a78', '#2f6ad0', '#5fb8ff', { beak: '#f2c04a', accent2: '#16387c' })),
  gigantoraptor: art(B(runner({ hip: 46, bulk: 0.94, trunk: 29, tail: 44, head: head('ovi', 21, 17, 3, { food: 'leaf', back: tuft(6, 11, 120), front: wattle }), neck: { len: 38, ang: 72, r: 6 }, arm: { kind: 'wing', len: 30 }, leg: { w: 0.96, fuzz: true }, coat: 'shag', tailFan: 'fan', pat: pat('stripes', 10, 0.36, 0.15), mane: true })), 5, 'stature',
    sk('#8a4f3a', '#f6e2c6', '#4a2620', '#1f7f8c', '#ffd23a', { beak: '#e8b84a', accent2: '#8ad8d0' }), sk('#2a2f3c', '#c9d2e0', '#12151f', '#e8b02a', '#ffe05a', { beak: '#c8d0da', accent2: '#fff0b0' })),
  sinosauropteryx: art(B(theropod({ hip: 27, bulk: 0.72, trunk: 21, tail: 70, tailUp: 14, pitch: 18, head: head('compy', 18, 11, 3, { food: 'meat', mask: true }), neck: { len: 18, ang: 62, r: 4.6 }, arm: { kind: 'claw', len: 10 }, leg: { w: 0.82, fuzz: true }, coat: 'shag', pat: pat('bands', 11, 0.5, -1) })), 0.4, 'stature',
    sk('#d0733a', '#fff4e0', '#fff0d8', '#5a2c18', '#ffd23a'), sk('#4a5a78', '#f0f5fb', '#dfe8f4', '#1f2a44', '#7fe6ff')),
  caudipteryx: art(B(runner({ hip: 37, bulk: 0.74, trunk: 20, tail: 28, tailUp: 8, head: head('ostrich', 14, 10, 3, { food: 'leaf', back: tuft(4, 6, 124) }), neck: { len: 26, ang: 74, r: 4 }, arm: { kind: 'wing', len: 17 }, tailFan: 'fan', pat: pat('dapple', 5, 0.6, 0) })), 0.8, 'stature',
    sk('#8a9a4a', '#fbf7dc', '#4c5a2a', '#e8dcc0', '#ff9a2a', { beak: '#5a4a34', accent2: '#5a3a24' }), sk('#c8506a', '#ffe9ee', '#7c2840', '#ffe3b0', '#ffd23a', { beak: '#4a2c34', accent2: '#7c2840' })),
  beipiaosaurus: art(B(runner({ hip: 33, bulk: 1.02, trunk: 23, tail: 36, tailUp: -2, pitch: 26, head: head('theri', 16, 11, 3, { food: 'leaf', back: tuft(5, 8, 126) }), neck: { len: 27, ang: 70, r: 4.8 }, arm: { kind: 'hook', len: 17 }, leg: { w: 1, fuzz: true }, coat: 'shag', pat: pat('saddle', 8, 0.5, 0.25), tailFan: 'bristle', mane: true })), 1.35, 'stature',
    sk('#7a5a86', '#f3e8f2', '#463052', '#e6c24a', '#ffb52a', { beak: '#6a5a54' }), sk('#3f8a5a', '#e2f6e6', '#1f5236', '#f0843a', '#ffd23a', { beak: '#e8c26a' })),
  sinornithosaurus: art(B(raptor({ hip: 30, bulk: 0.74, trunk: 21, tail: 56, head: head('raptor', 20, 11, 3, { food: 'meat', mask: true, back: tuft(5, 8, 120) }), neck: { len: 20, ang: 64, r: 4.8 }, arm: { len: 21 }, coat: 'shag', pat: pat('bands', 6, 0.42, 0) })), 0.62, 'stature',
    sk('#8a6a3c', '#f8ecd0', '#46301c', '#3a2a24', '#ffe03a', { accent2: '#e8a04a' }), sk('#2f8aa0', '#dff6fa', '#164e60', '#f2ecd8', '#ffd23a', { accent2: '#f0883a' })),
  austroraptor: art(B(raptor({ hip: 41, bulk: 0.84, trunk: 30, tail: 62, pitch: 14, head: head('raptor', 33, 12, 3, { food: 'fish', back: tuft(4, 9, 142) }), neck: { len: 29, ang: 60, r: 5.8 }, arm: { len: 14 }, coat: 'shag', pat: pat('stripes', 9, 0.45, 0) })), 1.95, 'stature',
    sk('#4a8a7a', '#f0f3d8', '#24504c', '#e8c43a', '#ffb52a', { accent2: '#c84a2a' }), sk('#c9c2ba', '#ffffff', '#6a6470', '#8a2a9a', '#f07aff', { accent2: '#e8b0f0' })),

  // ---------------------------------------------------------------- hadrosaurios e iguanodontes
  parasaurolophus: art(B(hadro({ head: head('duck', 25, 14, 3, { food: 'leaf', back: tubeCrest(30) }), pat: pat('stripes', 10, 0.42, 0.05) })), 3.6, 'stature',
    sk('#cf9440', '#f7ecca', '#8a5426', '#d8432e', '#ffd23a', { beak: '#8a6a44', accent2: '#f6c65a' }), sk('#7c42bc', '#f2e6fc', '#4a2280', '#f4d44a', '#ffe05a', { beak: '#c8a0e8', accent2: '#e0662a' })),
  corythosaurus: art(B(hadro({ head: head('duck', 23, 14, 3, { food: 'leaf', back: helmet(12, 2) }), pat: pat('mottle', 8, 0.5, 0) })), 3.4, 'stature',
    sk('#4b8c8e', '#e4f3ec', '#2a5a62', '#ee7a2c', '#ffd23a', { beak: '#6a6a58', accent2: '#f8c24a' }), sk('#d8682a', '#fff3e4', '#8c3414', '#2f66d8', '#5fb8ff', { beak: '#8a4a2a', accent2: '#8ab4ff' })),
  lambeosaurus: art(B(hadro({ head: head('duck', 23, 14, 3, { food: 'leaf', back: hatchet }), pat: pat('bands', 12, 0.35, 0) })), 3.5, 'stature',
    sk('#4e7c58', '#e6f2e2', '#2c5038', '#e29a34', '#ffc23a', { beak: '#6a604a', accent2: '#c84a2a' }), sk('#cc6236', '#ffeee0', '#7e3018', '#3a78e0', '#ffe05a', { beak: '#8a4a34', accent2: '#a8d0ff' })),
  edmontosaurus: art(B(hadro({ hip: 41, bulk: 1.08, trunk: 37, tail: 64, head: head('duck', 29, 15, 3, { food: 'leaf', back: (f, L, D) => f.tube([-L * 0.02, D * 0.4, 1.6, L * 0.14, D * 0.62, 2.8, L * 0.3, D * 0.44, 1.6], M.accent).done() }), pat: pat('saddle', 10, 0.5, 0.4) })), 3.7, 'stature',
    sk('#8c9a5c', '#f0f1d8', '#5b6638', '#a8482e', '#ffc23a', { beak: '#6a5c44' }), sk('#1f8ca4', '#e6fafc', '#10566c', '#f2a02a', '#ffd23a', { beak: '#d8a860' })),
  maiasaura: art(B(hadro({ head: head('duck', 24, 14, 3, { food: 'leaf', front: (f, L, D) => horn(f, L * 0.34, D * 0.4, 4, 74, 8, 2.2) }), pat: pat('stripes', 8, 0.4, 0) })), 3.3, 'stature',
    sk('#a8875a', '#f6eccf', '#5f4a30', '#c25a34', '#ffc23a', { beak: '#6a543c' }), sk('#a655c6', '#f7eafc', '#64297e', '#f4d44a', '#ffe05a', { beak: '#d0a0e0' })),
  ugrunaaluk: art(B(hadro({ bulk: 1.06, head: head('duck', 27, 15, 3, { food: 'leaf' }), pat: pat('lateral', 12, 0.7, 0.1), coat: 'fuzz' })), 3.4, 'stature',
    sk('#6f8294', '#f1f5f8', '#3d5066', '#3d5066', '#ffd23a', { beak: '#4a5460' }), sk('#c49c60', '#fcf5e6', '#7e5a2c', '#b02a22', '#ff8a3c', { beak: '#6a4a2c' })),
  iguanodon: art(B(hadro({ hip: 40, trunk: 34, pitch: 12, head: head('iguana', 25, 16, 3, { food: 'leaf' }), arm: { kind: 'spike', len: 20 }, fore: undefined, neck: { len: 24, ang: 54, r: 7.6 }, pat: pat('mottle', 7, 0.55, 0) })), 3.5, 'stature',
    sk('#74963c', '#f0f5d2', '#44622a', '#8aa84a', '#ffb52a', { beak: '#5a5a3c' }), sk('#b83c38', '#ffe7e4', '#701c22', '#f4d44a', '#ffe05a', { beak: '#6a2a28' })),
  ouranosaurus: art(B(hadro({ head: head('duck', 26, 13, 3, { food: 'leaf', front: (f, L, D) => f.tube([L * 0.44, D * 0.26, 1.6, L * 0.56, D * 0.24, 2.1, L * 0.66, D * 0.06, 1.2], M.accent).done() }), sail: { from: 0.26, to: 0.74, h: 19, shape: 'round' }, pat: pat('bands', 11, 0.36, 0) })), 3.6, 'stature',
    sk('#93824c', '#f3ebc8', '#5c4e2c', '#cc5430', '#ffc23a', { accent2: '#f0a84a', beak: '#5f5238' }), sk('#3f6ea2', '#e6eff9', '#22416a', '#f2bf3a', '#ffe05a', { accent2: '#fff0a0', beak: '#8ab0d8' })),
  muttaburrasaurus: art(B(hadro({ pitch: 12, head: head('iguana', 25, 16, 3, { food: 'leaf', front: (f, L, D) => { f.tube([L * 0.5, D * 0.26, 2, L * 0.66, D * 0.34, 3.6, L * 0.82, D * 0.1, 2.4], M.accent).done(); f.r.shade(f.X(L * 0.66, D * 0.5), f.Y(L * 0.66, D * 0.5), 1) } }), arm: { kind: 'spike', len: 19 }, fore: undefined, neck: { len: 23, ang: 54, r: 7.4 }, pat: pat('stripes', 9, 0.42, 0) })), 3.1, 'stature',
    sk('#6f9488', '#edf5ee', '#3d5f58', '#c0583a', '#ffc23a', { beak: '#4c5a54' }), sk('#dca846', '#fff9e8', '#94641c', '#7838d8', '#c08aff', { beak: '#7a5a24' })),
  leaellynasaura: art(B(ornith({ hip: 30, bulk: 0.76, trunk: 22, tail: 88, tailUp: 12, head: head('iguana', 17, 13, 4, { food: 'leaf' }), neck: { len: 17, ang: 66, r: 4.8 }, arm: { len: 11 }, coat: 'fuzz', pat: pat('bands', 10, 0.36, 0) })), 0.85, 'stature',
    sk('#8a98aa', '#f5f8fb', '#4a5a72', '#4a7ab6', '#8ad0ff', { beak: '#5a6272' }), sk('#e2b870', '#fffaf0', '#9a6a30', '#b83c16', '#ffd23a', { beak: '#7a5a38' })),
  pachycephalosaurus: art(B(ornith({ hip: 37, head: head('dome', 20, 16, 3, { food: 'leaf', front: domeHead(1.1, true) }), neck: { len: 20, ang: 58, r: 7 }, pat: pat('stripes', 9, 0.4, 0) })), 2.1, 'stature',
    sk('#a8804c', '#f6e9cc', '#5e4226', '#d9a25a', '#ffc23a', { beak: '#5a4430' }), sk('#66768c', '#e6ebf1', '#364458', '#a874ec', '#e0b8ff', { beak: '#3a4252' })),
  alaskacephale: art(B(ornith({ hip: 33, bulk: 0.86, trunk: 23, head: head('dome', 18, 14, 3, { food: 'leaf', front: domeHead(0.95, true) }), coat: 'fuzz', pat: pat('dapple', 6, 0.7, 0) })), 1.2, 'stature',
    sk('#76899a', '#f2f6f9', '#40526a', '#b4cfe4', '#ffd23a', { beak: '#4a5664' }), sk('#a24c30', '#fdeade', '#5e2214', '#f2d04a', '#ffe05a', { beak: '#4a2418' })),
  prenocephale: art(B(ornith({ hip: 34, bulk: 0.84, trunk: 23, tail: 52, head: head('dome', 18, 15, 3, { food: 'leaf', front: domeHead(1.2, true) }), pat: pat('rosette', 6, 0.6, 0) })), 1.15, 'stature',
    sk('#cfa468', '#fbf1d6', '#8a5a30', '#e8d6a8', '#ff8a2a', { beak: '#6a4c30' }), sk('#3c8a76', '#e0f7ee', '#1c5448', '#f07a5a', '#ffd23a', { beak: '#2a4a44' })),
  psittacosaurus: art(B(ornith({ hip: 28, bulk: 0.94, trunk: 22, tail: 46, tailUp: 2, head: head('parrot', 17, 16, 3, { food: 'leaf', front: (f, L, D) => horn(f, L * 0.22, -D * 0.22, 4.4, 196, 0, 2) }), neck: { len: 14, ang: 56, r: 6.6 }, arm: { len: 12 }, tailFan: 'bristle', pat: pat('mottle', 5, 0.5, 0) })), 0.95, 'stature',
    sk('#96703e', '#f8eccc', '#543a20', '#3c2c1c', '#ffc23a', { beak: '#4a3a28' }), sk('#2fa48e', '#def9f0', '#17605a', '#ee6cae', '#ffe05a', { beak: '#1f4a48' })),
  postosuchus: art(Q({ ...crawler({ hip: 30, sho: 26, len: 36, r: [10, 11.5, 10.5], head: head('raui', 33, 20, 3, { food: 'meat', front: brow(5, 1.4) }), headAng: -6, tail: { len: 50, up: -6, r: 8 }, neck: { len: 17, ang: 26, r0: 9, r1: 8.4 }, leg: { w: 0.98, kind: 'pillar', nails: 3 }, pat: pat('bands', 11, 0.42, 0) }), back: croc(18, 1.8, 0.05, 0.9) }), 1.5, 'stature',
    sk('#7a5540', '#efdfc6', '#43291f', '#a83c28', '#ffc23a'), sk('#38604a', '#d6eede', '#1c3a2a', '#f0c62e', '#ffe05a')),

  // ================================================================ saurópodos
  brachiosaurus: art(Q(sauropod({ hip: 36, sho: 46, len: 34, r: [12, 15, 14.5], tail: { len: 52, up: -12, r: 8.5, whip: false }, neck: { len: 74, ang: 62, r0: 10, r1: 5 }, head: head('sauro', 17, 12, 3, { food: 'leaf', front: (f, L, D) => f.tube([L * 0.2, D * 0.42, 1.6, L * 0.38, D * 0.6, 2.4, L * 0.54, D * 0.3, 1.4], M.body, { openTo: 0.3, openFrom: 0.7 }).done() }), pat: pat('mottle', 11, 0.42, 0.1) })), 12, 'stature',
    sk('#5f9c94', '#e9f5ee', '#3a6e70', '#d8a24a', '#ffc23a'), sk('#e078aa', '#fff2f8', '#a8406e', '#b01e58', '#ffe05a')),
  diplodocus: art(Q(sauropod({ hip: 38, sho: 34, len: 37, tail: { len: 54, up: -6, r: 8 }, neck: { len: 58, ang: 26, r0: 8.5, r1: 4.2, curve: 0.1 }, head: head('diplo', 18, 10, 3, { food: 'leaf' }), back: (fr, s) => ridge(fr, s, 0.1, 0.96, 26, (t) => 2.4 + Math.sin(t * Math.PI) * 2.2, 1.1, M.accent, 'spike', 0.4), pat: pat('bands', 16, 0.32, 0.1) })), 6.4, 'stature',
    sk('#a39268', '#f5efd8', '#6c5c3c', '#8a5a34', '#ffc23a'), sk('#3d76d4', '#e2edfd', '#1f4490', '#f2a02a', '#ffd23a')),
  apatosaurus: art(Q(sauropod({ hip: 39, sho: 37, len: 37, r: [14, 17, 15], tail: { len: 64, up: -10, r: 9.5 }, neck: { len: 60, ang: 40, r0: 12.5, r1: 6 }, head: head('diplo', 18, 11, 3, { food: 'leaf' }), leg: { w: 1.32 }, pat: pat('saddle', 12, 0.5, 0.42) })), 7, 'stature',
    sk('#7d92a6', '#edf2f6', '#4c6076', '#4c6076', '#ffc23a'), sk('#cc9c2a', '#fff9d8', '#7e5614', '#7c2d12', '#ff8a3c')),
  amargasaurus: art(Q(sauropod({ hip: 34, sho: 33, len: 33, r: [12, 14, 12.5], tail: { len: 66, up: -8, r: 8 }, neck: { len: 46, ang: 38, r0: 9, r1: 4.8 }, head: head('diplo', 17, 11, 3, { food: 'leaf' }), back: (fr, s) => {
    // Doble hilera de espinas del cuello unidas por piel.
    sail(fr, s, 0.66, 0.985, (t) => 13 * Math.pow(Math.sin(Math.PI * (0.14 + t * 0.8)), 0.7), M.accent, M.accent2, 7, -0.5)
    ridge(fr, s, 0.68, 0.98, 8, (t) => 17 * Math.pow(Math.sin(Math.PI * (0.16 + t * 0.76)), 0.8) + 2, 1.2, M.horn, 'spike', -0.6)
    ridge(fr, s, 0.24, 0.62, 9, () => 4, 1.2, M.accent, 'spike', 0.4)
  }, pat: pat('stripes', 10, 0.42, 0.05) })), 4, 'stature',
    sk('#9a7260', '#f5e6da', '#5a3a30', '#c4562e', '#ffc23a', { accent2: '#f0a050' }), sk('#2f8c7c', '#dcf9f1', '#17564c', '#f0982a', '#ffe05a', { accent2: '#ffe08a' })),
  dreadnoughtus: art(Q(sauropod({ hip: 41, sho: 43, len: 38, r: [15, 18.5, 17], tail: { len: 62, up: -13, r: 10.5, whip: false }, neck: { len: 66, ang: 50, r0: 13, r1: 5.8 }, head: head('sauro', 17, 12, 3, { food: 'leaf' }), leg: { w: 1.42 }, pat: pat('mottle', 13, 0.5, 0.05), over: (fr, s) => osteoderms(fr, s, 0.3, 0.68, 7, [0.55], 0.9, M.accent) })), 9.5, 'stature',
    sk('#77736c', '#f0eee8', '#4a4744', '#a85a34', '#ffc23a'), sk('#3d5ea6', '#e0eafb', '#20366c', '#f2b52e', '#ffe05a')),
  argentinosaurus: art(Q(sauropod({ hip: 42, sho: 45, len: 41, r: [15.5, 19, 17], tail: { len: 74, up: -13, r: 11, whip: false }, neck: { len: 76, ang: 48, r0: 13, r1: 5.6 }, head: head('sauro', 17, 12, 3, { food: 'leaf' }), leg: { w: 1.42 }, pat: pat('bands', 18, 0.3, 0.05), over: (fr, s) => osteoderms(fr, s, 0.28, 0.7, 8, [0.62, 0.3], 0.9, M.accent) })), 13, 'stature',
    sk('#86694e', '#f4e9d8', '#523c2a', '#b8a07c', '#ffc23a'), sk('#d2b866', '#fffce8', '#8c7230', '#b0241c', '#ff8a3c')),
  nemegtosaurus: art(Q(sauropod({ hip: 36, sho: 36, len: 35, r: [12.5, 15, 13], tail: { len: 56, up: -8, r: 8 }, neck: { len: 58, ang: 38, r0: 9, r1: 4.8 }, head: head('diplo', 21, 12, 3, { food: 'leaf' }), pat: pat('stripes', 13, 0.4, 0), back: (fr, s) => ridge(fr, s, 0.2, 0.7, 12, () => 3, 1.6, M.accent, 'scute') })), 7, 'stature',
    sk('#c08e58', '#faeccc', '#7c5030', '#e4b468', '#ffc23a'), sk('#5a4f94', '#eae6fb', '#332a62', '#f0a840', '#ffe05a')),

  // ================================================================ ceratopsios
  triceratops: art(Q(ceratops({ hip: 33, sho: 29, head: head('horned', 28, 20, 3, { food: 'leaf', front: horns(23, 44, -18, 6) }), collar: shield({ len: 19, h: 24, edge: 'bumps' }, 20, farHorn(23, 44, -18), 28), pat: pat('mottle', 9, 0.42, 0.05) })), 3, 'stature',
    sk('#7d8f8a', '#ece6cc', '#4c5f62', '#a8794c', '#ffc23a', { accent2: '#c8502e', beak: '#6a6250' }), sk('#d4d0ca', '#ffffff', '#98928c', '#9a6ae0', '#d8b0ff', { accent2: '#5a2fa8', beak: '#8a847c' })),
  styracosaurus: art(Q(ceratops({ head: head('horned', 25, 18, 3, { food: 'leaf', front: horns(3, 70, 0, 19, 78) }), collar: shield({ len: 14, h: 18, edge: 'spikes' }, 18), pat: pat('stripes', 9, 0.42, 0) })), 2.4, 'stature',
    sk('#b87646', '#f8e8cc', '#6e4024', '#e2a050', '#ffc23a', { accent2: '#c23e24', beak: '#5c4430' }), sk('#3a9458', '#e0f6e4', '#1d5a34', '#f2c62e', '#ffe05a', { accent2: '#e0662a', beak: '#2c4a34' })),
  chasmosaurus: art(Q(ceratops({ hip: 31, sho: 27, r: [11.5, 13, 11.5], head: head('horned', 26, 18, 3, { food: 'leaf', front: horns(9, 62, 20, 5) }), collar: shield({ len: 27, h: 28, edge: 'bumps', holes: true }, 18, farHorn(9, 62, 20), 26), pat: pat('bands', 11, 0.36, 0) })), 2.4, 'stature',
    sk('#9c9058', '#f4eed2', '#5c5430', '#de6448', '#ffc23a', { accent2: '#8c2f2a', beak: '#5a5238' }), sk('#5a52c8', '#e6e8ff', '#312a80', '#f4b52e', '#ffe05a', { accent2: '#d8622a', beak: '#3a3480' })),
  pachyrhinosaurus: art(Q(ceratops({ hip: 33, sho: 29, r: [13, 15, 13], head: head('horned', 27, 20, 3, { food: 'leaf', front: boss }), collar: shield({ len: 16, h: 19, edge: 'hooks' }, 20), pat: pat('saddle', 9, 0.5, 0.3) })), 2.6, 'stature',
    sk('#857262', '#f0e7da', '#4e4038', '#c89a68', '#ffc23a', { accent2: '#7c4a34', beak: '#4c4238' }), sk('#1f8a80', '#d8f8f2', '#105650', '#f4903a', '#ffe05a', { accent2: '#a83c1c', beak: '#1c4a48' })),
  protoceratops: art(Q(ceratops({ hip: 24, sho: 21, len: 25, r: [9.5, 11, 9.5], tail: { len: 34, up: -3, r: 6 }, neck: { len: 7, ang: 18, r0: 8.4, r1: 7.4 }, head: head('horned', 22, 17, 3, { food: 'leaf', front: (f, L, D) => horn(f, L * 0.7, D * 0.14, 2.6, 78, 0, 2) }), collar: shield({ len: 13, h: 17, edge: 'smooth', holes: true }, 17), pat: pat('dapple', 6, 0.7, 0) })), 0.9, 'stature',
    sk('#cfa272', '#fbf0da', '#8c5e3a', '#e2b884', '#ffb52a', { accent2: '#b4583a', beak: '#6c5038' }), sk('#3a9ccc', '#e4f5fd', '#1d5f8a', '#f27a8c', '#ffe05a', { accent2: '#a83450', beak: '#235a7a' })),

  // ================================================================ tireóforos
  stegosaurus: art(Q(thyreo({ head: head('stego', 19, 11, 3, { food: 'leaf' }), back: plates(9, 22, 7.5), over: tailSpikes(14), pat: pat('stripes', 9, 0.4, 0.05) })), 4, 'stature',
    sk('#7d7048', '#f2e8c6', '#4a4430', '#d9743a', '#ffc23a', { accent2: '#f0b25a', beak: '#5a5038' }), sk('#3a9458', '#e0f6e4', '#1d5a34', '#ee4a62', '#ffe05a', { beak: '#2c4a34' })),
  kentrosaurus: art(Q(thyreo({ hip: 31, sho: 22, len: 32, r: [12, 13, 10], head: head('stego', 17, 10, 3, { food: 'leaf' }), back: (fr, s) => {
    // Placas y púas van por pares: de frente se abren en V.
    fr.at(1.6, { pair: true, thick: 1, lean: (_x, y) => Math.max(0, fr.U(0, y) - (s[10] ?? 0)) * 0.24 * fr.s })
    ridge(fr, s, 0.58, 0.93, 5, (t) => 12 - t * 5, 6, M.accent, 'plate')
    ridge(fr, s, 0.08, 0.52, 6, (t) => 15 + Math.sin(t * Math.PI) * 5, 1.9, M.horn, 'spike', 0.5)
  }, over: both(tailSpikes(13), (fr, s) => { const [f, u, r] = along(s, 0.7); fr.at(r * 0.9, { pair: true, girth: 1 }).swing(f, u, 58); horn(fr, f, u + r * 0.1, 19, 164, 10, 2.4) }), pat: pat('bands', 9, 0.4, 0) })), 1.9, 'stature',
    sk('#94984a', '#f4f3d4', '#565c2c', '#d8622a', '#ffc23a', { beak: '#565a34' }), sk('#566a84', '#e6ecf4', '#2f3f56', '#2fb8d0', '#8af4ff', { beak: '#34425a' })),
  ankylosaurus: art(Q(thyreo({ hip: 24, sho: 21, len: 31, r: [14, 16, 13], bellyAt: 0.56, tail: { len: 38, up: -5, r: 7.5 }, neck: { len: 10, ang: 4, r0: 9.5, r1: 8 }, leg: { w: 1.5 }, head: head('tank', 21, 17, 3, { food: 'leaf', back: cheekHorns }), over: both(club(5.2), armour(8, [0.72, 0.36, 0.02], 1.7, 8)), pat: pat('bands', 9, 0.3, 0.2) })), 1.7, 'stature',
    sk('#96744e', '#f1e5cd', '#5e4430', '#cdb184', '#ffc23a', { beak: '#544432' }), sk('#34559e', '#e0ebfb', '#1b3068', '#f0c23a', '#ffe05a', { beak: '#22355e' })),
  nodosaurus: art(Q(thyreo({ hip: 25, sho: 21, len: 30, r: [12.5, 14.5, 11.5], bellyAt: 0.52, tail: { len: 42, up: -7, r: 7 }, leg: { w: 1.4 }, head: head('tank', 19, 13, 3, { food: 'leaf' }), over: armour(11, [0.78, 0.5, 0.22], 1.1, 0), back: (fr, s) => ridge(fr, s, 0.1, 0.94, 20, () => 3, 1.5, M.accent, 'scute'), pat: pat('mottle', 7, 0.4, 0) })), 1.5, 'stature',
    sk('#6f8350', '#eaf0d6', '#42512e', '#b8c482', '#ffc23a', { beak: '#4a5638' }), sk('#a8324c', '#ffe9ec', '#66162a', '#f8dc80', '#ffe05a', { beak: '#58202e' })),
  edmontonia: art(Q(thyreo({ hip: 25, sho: 23, len: 30, r: [13, 15.5, 13], bellyAt: 0.54, tail: { len: 38, up: -6, r: 7 }, leg: { w: 1.44 }, head: head('tank', 20, 14, 3, { food: 'leaf' }), over: both(armour(9, [0.74, 0.4], 1.5, 5), (fr, s) => { for (const [t, l, a] of [[0.74, 20, 14], [0.68, 17, -8], [0.8, 13, 24]] as const) { const [f, u, r] = along(s, t); fr.at(r * 0.9, { pair: true, girth: 1 }).swing(f, u - r * 0.3, 40); horn(fr, f, u - r * 0.3, l, a, 10, 3) } }), pat: pat('saddle', 8, 0.4, 0.5) })), 1.7, 'stature',
    sk('#677466', '#ebf0e6', '#3c483e', '#c3cdb0', '#ffc23a', { beak: '#424e44' }), sk('#2f6ea4', '#e0eefc', '#17406a', '#f0982a', '#ffe05a', { beak: '#1f466a' })),
  saichania: art(Q(thyreo({ hip: 25, sho: 22, len: 32, r: [13.5, 16, 13], bellyAt: 0.54, tail: { len: 40, up: -4, r: 7.4 }, neck: { len: 10, ang: 4, r0: 9.5, r1: 8 }, leg: { w: 1.5 }, head: head('tank', 21, 17, 3, { food: 'leaf', back: cheekHorns }), back: (fr, s) => ridge(fr, s, 0.24, 0.9, 11, (t) => 7 + Math.sin(t * Math.PI) * 4, 2.2, M.horn, 'spike', 0.6), over: both(club(4.8), armour(8, [0.66, 0.3], 1.5, 10)), pat: pat('stripes', 9, 0.36, 0.1) })), 1.75, 'stature',
    sk('#c08a5a', '#faeccf', '#7a4c30', '#e6cfa0', '#ffb52a', { beak: '#6a4a34', horn: '#efe2c0' }), sk('#3f4654', '#d5dce6', '#1f242f', '#e8573a', '#ffd23a', { beak: '#2c323e', horn: '#f0c89a' })),
  pinacosaurus: art(Q(thyreo({ hip: 24, sho: 21, len: 28, r: [11.5, 13.5, 11], bellyAt: 0.52, tail: { len: 40, up: 0, r: 6.4 }, neck: { len: 10, ang: 6, r0: 8.6, r1: 7 }, leg: { w: 1.32 }, head: head('tank', 19, 14, 3, { food: 'leaf', back: cheekHorns }), over: both(club(4), armour(8, [0.7, 0.34], 1.2, 6)), pat: pat('dapple', 6, 0.7, 0) })), 1.1, 'stature',
    sk('#d2ab74', '#fff5dc', '#93663a', '#f1dfb4', '#ffb52a', { beak: '#765838' }), sk('#4f8a5c', '#e4f6e4', '#2a5636', '#e8c84a', '#ffe05a', { beak: '#2f4c36' })),

  // ================================================================ voladores
  pteranodon: art(W(flyer({ span: 56, chord: 25, body: { len: 22, r: 6 }, neck: { len: 13, ang: 24, r: 3.4 }, beak: { len: 27, r: 5, crest: 'blade', crestLen: 22, teeth: false, eye: 3 }, headAng: -6, pat: pat('saddle', 6, 0.5, 0.4) })), 7, 'span',
    sk('#c9793a', '#fdeccf', '#7c4222', '#b8381e', '#ffd23a', { skin: '#e2a060', beak: '#e6bb62', accent2: '#f2a83a' }), sk('#3a96d0', '#e6f4fe', '#1c5488', '#1f3c94', '#ffe05a', { skin: '#7cc6ee', beak: '#f0cf80', accent2: '#4a78e0' })),
  quetzalcoatlus: art(W(flyer({ span: 61, chord: 27, body: { len: 22, r: 6.4 }, neck: { len: 34, ang: 20, r: 3.2 }, beak: { len: 34, r: 4.6, crest: 'low', crestLen: 8, teeth: false, eye: 3 }, headAng: -10, pat: pat('mottle', 6, 0.4, 0.1) })), 10.5, 'span',
    sk('#8f98a8', '#f6f8fa', '#525c70', '#d8402c', '#ffd23a', { skin: '#b8c0cc', beak: '#e0b860', accent2: '#f2c04a' }), sk('#34343f', '#b4b4c2', '#18181f', '#f0c22e', '#ffe05a', { skin: '#585868', beak: '#d8d4c4', accent2: '#fff0a0' })),
  dimorphodon: art(W(flyer({ span: 46, chord: 21, body: { len: 18, r: 5.4 }, neck: { len: 8, ang: 28, r: 3.8 }, beak: { len: 14, r: 6.4, crest: 'none', crestLen: 0, teeth: true, eye: 3 }, headAng: -6, tail: { len: 30, kind: 'vane' }, pat: pat('stripes', 5, 0.4, 0) })), 1.5, 'span',
    sk('#5c6478', '#eceef2', '#333a4c', '#f0b830', '#ffd23a', { skin: '#8a90a2', beak: '#e8963a' }), sk('#3a9458', '#e0f6e4', '#1d5a34', '#ee7a2c', '#ffe05a', { skin: '#7ac48c', beak: '#f2c04a' })),
  tupandactylus: art(W(flyer({ span: 51, chord: 24, body: { len: 18, r: 5.2 }, neck: { len: 12, ang: 34, r: 3.2 }, beak: { len: 18, r: 5, crest: 'sailback', crestLen: 27, teeth: false, eye: 3 }, headAng: -8, pat: pat('dapple', 5, 0.6, 0) })), 4, 'span',
    sk('#6d8a4c', '#f4f8e6', '#40582e', '#e2502e', '#ffd23a', { skin: '#a2b87a', beak: '#5a5a40', accent2: '#f6c23a' }), sk('#31478e', '#e0e8fb', '#1a285a', '#f2a82a', '#ffe05a', { skin: '#6a82c8', beak: '#2a3460', accent2: '#e0462e' })),
  hatzegopteryx: art(W(flyer({ span: 59, chord: 28, body: { len: 24, r: 7.6 }, neck: { len: 22, ang: 22, r: 5 }, beak: { len: 32, r: 7, crest: 'low', crestLen: 9, teeth: false, eye: 3 }, headAng: -8, pat: pat('stripes', 7, 0.4, 0) })), 11, 'span',
    sk('#57505e', '#f0ecf2', '#2c2834', '#dc5a2a', '#ffb52a', { skin: '#857c8c', beak: '#d89a4a', accent2: '#f2b04a' }), sk('#e0d6c2', '#ffffff', '#9c8e74', '#7438d8', '#c08aff', { skin: '#efe6d4', beak: '#8a7a9a', accent2: '#b88aff' })),
  jeholopterus: art(W(flyer({ span: 44, chord: 21, body: { len: 15, r: 6 }, neck: { len: 4, ang: 30, r: 4.6 }, beak: { len: 5.5, r: 6.6, crest: 'none', crestLen: 0, teeth: false, eye: 3 }, headAng: -4, tail: { len: 7, kind: 'fan' }, pat: pat('mottle', 5, 0.5, 0) })), 0.9, 'span',
    sk('#9a6a40', '#fbecd2', '#54361f', '#6a4428', '#ffd23a', { skin: '#c89a68', beak: '#4a3626', accent2: '#e8cfa0' }), sk('#c8d0dc', '#ffffff', '#7c8aa0', '#3a6ab0', '#7fe6ff', { skin: '#9ab8dc', beak: '#3a4658', accent2: '#e6f0ff' })),
  microraptor: art(W(flyer({ wing: 'feather', span: 44, chord: 19, body: { len: 19, r: 4.6 }, neck: { len: 10, ang: 34, r: 3.2 }, head: head('raptor', 16, 10, 2, { food: 'meat', back: tuft(3, 5, 136) }), headAng: -8, tail: { len: 30, kind: 'frond' }, hind: true })), 0.95, 'span',
    sk('#2b3a5c', '#8fa8cc', '#16203a', '#24467e', '#ffd23a', { accent2: '#38a0c0' }), sk('#d8d2c4', '#ffffff', '#928a78', '#e8e2d4', '#ff5a4a', { accent2: '#c83c34' })),
  archaeopteryx: art(W(flyer({ wing: 'feather', span: 46, chord: 21, body: { len: 17, r: 5 }, neck: { len: 10, ang: 40, r: 3.4 }, head: head('raptor', 15, 10.4, 2, { food: 'meat' }), headAng: -8, tail: { len: 23, kind: 'frond' } })), 0.75, 'span',
    sk('#3d6a72', '#f6ecd4', '#203f48', '#2c4a56', '#ffd23a', { accent2: '#e8d6ae' }), sk('#c24a3a', '#ffe9d8', '#72201c', '#8a2620', '#ffe05a', { accent2: '#f6c64a' })),
  confuciusornis: art(W(flyer({ wing: 'feather', span: 49, chord: 19, body: { len: 14, r: 5.2 }, neck: { len: 8, ang: 44, r: 3.4 }, head: head('bird', 14, 10.4, 2, { food: 'leaf' }), headAng: -8, tail: { len: 32, kind: 'twin' } })), 0.7, 'span',
    sk('#54606e', '#fbf7ee', '#2c3440', '#8a94a2', '#e8402c', { beak: '#e2a23a', accent2: '#2c3440' }), sk('#e8a83a', '#fffbe6', '#a0641a', '#d86a2a', '#3a2a24', { beak: '#4a3a34', accent2: '#fff0b8' })),
  yi_qi: art(W(flyer({ wing: 'membrane', span: 44, chord: 21, body: { len: 15, r: 5.4 }, neck: { len: 8, ang: 42, r: 3.6 }, head: head('compy', 13, 11, 2, { food: 'meat', back: tuft(4, 7, 116) }), headAng: -6, tail: { len: 22, kind: 'twin' } })), 0.6, 'span',
    sk('#5a4a6e', '#ece4f2', '#322644', '#c87a9a', '#ffd23a', { skin: '#a8607e', accent2: '#e8b0c4' }), sk('#2f7a5a', '#dcf6e8', '#174a36', '#e8c44a', '#ffe05a', { skin: '#64b48a', accent2: '#fff0a8' })),

  // ================================================================ nadadores
  ichthyosaurus: art(S({ spine: [-34, 0, 2.2, -20, 0, 5.5, -2, 0, 10.5, 16, 0, 11, 28, -0.6, 8], head: head('spino', 27, 13, 4, { food: 'fish', belly: true }), headAng: 0, flip: { len: 17, w: 4.4, at: [0.72, 0.34], kind: 'paddle' }, tail: 'crescent', tailH: 14, dorsal: { at: 0.52, h: 11, w: 13 }, wave: 3, pat: pat('saddle', 9, 0.4, 0.2) }), 2.2, 'length',
    sk('#4d7fae', '#f0f7fc', '#2b5380', '#34608e', '#ffd23a'), sk('#e676ae', '#fff3f9', '#b03c74', '#c23c80', '#ffe05a')),
  nothosaurus: art(S({ spine: [-66, 1, 1.2, -44, 0, 3.4, -20, 0, 7, 2, 0, 8.6, 18, 1, 6.6, 30, 3.5, 4.4, 42, 7, 3.8, 48, 8.5, 3.8], head: head('croc', 21, 10, 3, { food: 'fish' }), headAng: -4, flip: { len: 15, w: 3.4, at: [0.62, 0.3], kind: 'paddle' }, tail: 'eel', tailH: 5, wave: 5, pat: pat('bands', 9, 0.4, -0.1) }), 4, 'length',
    sk('#64985a', '#f1f8e2', '#376236', '#3f6f34', '#ffd23a'), sk('#2f9cd8', '#e6f6fe', '#155c8c', '#f59e0b', '#ffe05a')),
  archelon: art(S({ spine: [-24, -3, 2, -14, -2, 7, 0, 0, 11, 14, 0, 10, 24, 0, 6.4, 31, 1, 5.6], head: head('parrot', 16, 13, 3, { food: 'fish' }), headAng: -2, wide: 1.25, flip: { len: 32, w: 6, at: [0.68, 0.24], kind: 'wing' }, tail: 'none', tailH: 0, wave: 0.8, over: (fr, s, p) => {
    // Caparazón coriáceo con quillas y placas.
    const y = (s[7] ?? 0) + 1
    // Una bóveda: más ancha abajo y en el centro, cerrada en la línea del lomo.
    fr.at(0, { pair: true, thick: 1.2, lean: (xx, yy) => {
      const f = fr.F(xx, yy)
      const a = (f + 2) / 27
      const top = 18.6 * Math.sqrt(Math.max(0.02, 1 - a * a * 0.96)) - 0.6
      const b = Math.max(0, fr.U(xx, yy) - y + 3) / top
      return 17 * fr.s * Math.sqrt(Math.max(0, 1 - a * a) * Math.max(0, 1 - b * b))
    } })
    fr.poly([23, y + 2, 17, y + 10, 4, y + 15, -10, y + 13, -22, y + 5, -27, y - 3, -14, y - 5, 6, y - 5, 19, y - 3], M.accent, (xx, yy) => { const d = (fr.Y(0, y + 15) - yy) / (fr.Y(0, y + 15) - fr.Y(0, y - 5)); return d < 0.24 ? 3 : d < 0.66 ? 2 : 1 + ((xx + yy) % 5 === 0 ? 1 : 0) }).done({ ao: true })
    fr.at(0)
    for (let i = 0; i < 6; i++) fr.line(18 - i * 7.6, y + 12 - Math.abs(i - 2) * 1.6, 15 - i * 7, y - 3, M.accent, 0)
    fr.line(20, y + 5, -23, y + 4, M.accent, 0)
    fr.line(20, y + 6, -22, y + 5, M.accent, 4)
    void p
  }, pat: pat('mottle', 5, 0.5, -0.4) }), 4.6, 'length',
    sk('#6f9a92', '#f4ecce', '#3f625e', '#7a8a4c', '#ffc23a', { beak: '#5a5a44' }), sk('#a898ec', '#f8f5ff', '#6a56b8', '#7c4fe0', '#ffe05a', { beak: '#5a4a8a' })),
  plesiosaurus: art(S({ spine: [-40, 0, 1.4, -28, 0, 4, -10, 0, 10.5, 10, 0, 11, 24, 1, 6.5, 36, 5, 4.2, 50, 11, 3.6, 60, 15, 3.4], head: head('croc', 15, 9, 3, { food: 'fish' }), headAng: -6, flip: { len: 27, w: 5, at: [0.5, 0.2], kind: 'wing' }, tail: 'leaf', tailH: 7, wave: 1.6, pat: pat('mottle', 7, 0.5, 0) }), 3.6, 'length',
    sk('#3d928e', '#e6f8f3', '#1f5c60', '#2a6b68', '#ffd23a'), sk('#ea8038', '#fff5e8', '#a8481a', '#facc15', '#ffe05a')),
  elasmosaurus: art(S({ spine: [-38, 0, 1.4, -26, 0, 4.2, -10, 0, 10, 8, 0, 10.6, 22, 1.5, 6.2, 36, 7, 4, 52, 15, 3.5, 68, 22, 3.2, 82, 25, 3.1], head: head('croc', 14, 8.6, 3, { food: 'fish' }), headAng: -10, flip: { len: 27, w: 4.8, at: [0.44, 0.17], kind: 'wing' }, tail: 'leaf', tailH: 6, wave: 1.4, pat: pat('bands', 10, 0.32, 0) }), 10.5, 'length',
    sk('#7f9c60', '#f6f7e2', '#4b653a', '#55703c', '#ffc23a'), sk('#dfe5ec', '#ffffff', '#8fa3ba', '#38bdf8', '#5fd0ff')),
  dunkleosteus: art(S({ spine: [-42, 0, 1.8, -26, 0, 5.5, -8, 0, 11.5, 10, 0, 14, 26, 0, 13.5, 32, -0.5, 12.5], head: undefined, flip: { len: 17, w: 5, at: [0.58, 0.24], kind: 'fin' }, tail: 'shark', tailH: 16, dorsal: { at: 0.4, h: 10, w: 16 }, wave: 2.6, bellyAt: 0.3, pat: pat('dapple', 7, 0.6, 0), over: (fr, s, p) => {
    // Escudo óseo de cabeza y tórax con cuchillas en lugar de dientes.
    const n = s.length / 3
    const u = s[(n - 1) * 3 + 1] ?? 0
    const jaw = Math.max(0.18, p.jaw)
    const j = fr.sub(27, u - 6, -jaw * 24)
    fr.at(0, { girth: 2.4, thick: 4 })
    fr.poly([28, u - 4, 45, u - 3, ...fr.from(j, 17, -1), 30, u - 9], M.mouth, 1).done()
    j.tube([-6, -2, 5, 6, -3, 4.6, 15, -1.6, 3], M.accent2).done()
    fr.at(2.6, { pair: true, thick: 1.6 })
    j.poly([11, 0, 17.5, 1, 16.4, 6.5, 13.4, 1.6], M.horn, 3).done()
    fr.at(0)
    fr.tube([4, u + 0.6, 14, 18, u + 1, 14.6, 32, u + 1.6, 12.4, 41, u + 1, 8.4], M.accent2, { openTo: 0.02, scales: 1.4 }).done({ ao: true })
    fr.at(3, { pair: true, thick: 1.6 })
    fr.poly([40, u - 6.5, 47, u - 5, 45.4, u - 12.5, 42, u - 8], M.horn, 3).done()
    fr.at(0)
    // Suturas entre placas.
    fr.line(21, u + 15, 17, u - 12, M.accent2, 0); fr.line(20, u + 15, 16, u - 12, M.accent2, 3)
    fr.line(17, u + 2, 5, u + 5, M.accent2, 0); fr.line(33, u + 13, 28, u + 3, M.accent2, 0); fr.line(28, u + 3, 18, u + 1, M.accent2, 0)
  }, eyeAt: [2, 4, 3] }), 4.4, 'length',
    sk('#6d7a8c', '#eceff2', '#3f4a5a', '#8c7a5c', '#ff8a2a', { accent2: '#b09a72', horn: '#f0e6cc' }), sk('#2f4262', '#b4c2d6', '#172238', '#f0c02a', '#ffe05a', { accent2: '#d0a034' })),
  tylosaurus: art(S({ spine: [-70, 0, 1.4, -48, 0, 3.6, -24, 0, 7.4, 0, 0, 10, 22, 0, 9.6, 36, 0.5, 7.4], head: head('croc', 31, 15, 3, { food: 'fish' }), headAng: 0, flip: { len: 18, w: 4.6, at: [0.74, 0.42], kind: 'paddle' }, tail: 'drop', tailH: 14, wave: 5, pat: pat('bands', 12, 0.4, 0.05) }), 13, 'length',
    sk('#48799c', '#eef5f9', '#26496a', '#2b4f69', '#ffc23a'), sk('#379656', '#f2fdf5', '#1b5a32', '#facc15', '#ffe05a')),
  liopleurodon: art(S({ spine: [-34, 0, 1.6, -22, 0, 5, -6, 0, 12, 14, 0, 12.4, 28, 0.5, 9.4], head: head('croc', 34, 18, 3, { food: 'fish' }), headAng: 0, flip: { len: 30, w: 6, at: [0.68, 0.24], kind: 'wing' }, tail: 'leaf', tailH: 7, wave: 1.8, pat: pat('stripes', 10, 0.5, -0.1) }), 7, 'length',
    sk('#6f6a9c', '#f3f0f8', '#2f2c56', '#45386a', '#ffd23a'), sk('#cc3a38', '#fff4f2', '#6c1220', '#fde047', '#ffe05a')),
  kronosaurus: art(S({ spine: [-38, 0, 1.8, -24, 0, 6, -6, 0, 13.4, 16, 0, 13.6, 32, 0.5, 10.6], head: head('croc', 42, 21, 3, { food: 'fish' }), headAng: 0, flip: { len: 34, w: 7, at: [0.68, 0.24], kind: 'wing' }, tail: 'leaf', tailH: 8, wave: 1.8, pat: pat('mottle', 9, 0.55, -0.1) }), 10.5, 'length',
    sk('#5f7a52', '#f0f0d8', '#33482c', '#38492b', '#ffc23a'), sk('#40409a', '#d2dcfc', '#1f1f5c', '#22d3ee', '#8af4ff')),
  mosasaurus: art(S({ spine: [-76, 0, 1.6, -52, 0, 4, -26, 0, 8.6, 0, 0, 12, 24, 0, 11.4, 39, 0.5, 8.8], head: head('croc', 36, 19, 3, { food: 'fish' }), headAng: 0, flip: { len: 21, w: 5.6, at: [0.74, 0.42], kind: 'paddle' }, tail: 'drop', tailH: 18, wave: 5, pat: pat('saddle', 12, 0.5, 0.15) }), 15, 'length',
    sk('#3f7294', '#eef5f8', '#1d425e', '#1f4562', '#ffc23a'), sk('#e49a24', '#fffbea', '#94560e', '#0ea5e9', '#5fd0ff')),
  helicoprion: art(S({ spine: [-54, 0, 1.6, -34, 0, 4.2, -10, 0, 9.4, 14, 0, 11, 32, 0, 9, 41, 0.6, 6.8], head: undefined, flip: { len: 23, w: 5, at: [0.7, 0.3], kind: 'fin' }, tail: 'shark', tailH: 21, dorsal: { at: 0.6, h: 14, w: 15 }, gills: 5, wave: 4, bellyAt: 0.12, pat: pat('spots', 8, 0.3, 0.1), over: (fr, s, p) => {
    // Hocico de tiburón y espiral de dientes en la mandíbula inferior.
    const n = s.length / 3
    const u = s[(n - 1) * 3 + 1] ?? 0
    const jaw = Math.max(0.55, p.jaw)
    const j = fr.sub(37, u - 4, -jaw * 26)
    fr.at(0, { girth: 1.5, thick: 3 })
    fr.poly([38, u - 3, 56, u - 1, ...fr.from(j, 17, -1), 38, u - 8], M.mouth, 1).done()
    j.tube([-5, -1, 4.4, 8, -2, 3.8, 17, -0.4, 2], M.body, { belly: M.belly, bellyAt: -0.3, openTo: 0.12 }).done()
    fr.at(0)
    // Espiral dentada: disco oscuro con la hilera de dientes enrollada, asomando sobre la mandíbula.
    const cx = j.X(12.5, 3.4)
    const cy = j.Y(12.5, 3.4)
    const R = 6.6 * fr.s
    for (let y = -Math.ceil(R); y <= R; y++) for (let x = -Math.ceil(R); x <= R; x++) if (x * x + y * y <= R * R) fr.r.dot(cx + x, cy + y, M.mouth, 0)
    fr.done()
    for (let i = 0; i < 40; i++) {
      const a = -2.2 + i * 0.36
      const r = R * (1 - i * 0.021)
      fr.r.put(cx + Math.cos(a) * r, cy + Math.sin(a) * r, M.tooth, i % 2 === 0 ? 3 : 1, false)
      if (i < 16 && i % 2 === 0) fr.r.put(cx + Math.cos(a) * (r + 1.2), cy + Math.sin(a) * (r + 1.2), M.tooth, 4, false)
    }
    fr.tube([28, u + 1, 9.4, 40, u + 2, 7.6, 52, u + 2.6, 5, 61, u + 2, 2.4], M.body, { belly: M.belly, bellyAt: 0.24, openTo: 0.2, scales: 0.6 }).done()
    fr.put(57, u + 1.6, M.body, 6)
  }, eyeAt: [4, 3.4, 3] }), 7.5, 'length',
    sk('#5b7c8c', '#f0f5f4', '#34505e', '#456472', '#2a1c18', {}), sk('#a8483c', '#fff0e6', '#661f1c', '#7c2a24', '#ffe05a')),

  // ================================================================ sinápsidos, anfibios y cocodrilos
  dimetrodon: art(Q(crawler({ hip: 17, sho: 17, len: 37, r: [9, 10.5, 9.5], tail: { len: 62, up: -8, r: 6.6 }, head: head('pely', 28, 18, 3, { food: 'meat' }), headAng: -4, back: backSail(41, 0.27, 0.75, 13), pat: pat('bands', 9, 0.38, 0) })), 1.9, 'stature',
    sk('#8a6a48', '#f3e5c8', '#503826', '#d2502e', '#ffd23a', { accent2: '#f0a23c' }), sk('#37607c', '#e0eef8', '#1c384c', '#36b89a', '#ffe05a', { accent2: '#c8f27a' })),
  edaphosaurus: art(Q(crawler({ hip: 16, sho: 15, len: 40, r: [11, 13.5, 10.5], tail: { len: 64, up: -7, r: 7.4 }, neck: { len: 9, ang: 8, r0: 8, r1: 6 }, head: head('edapho', 16, 12, 3, { food: 'leaf' }), headAng: -6, back: backSail(36, 0.27, 0.77, 11, true), pat: pat('mottle', 7, 0.5, 0) })), 1.7, 'stature',
    sk('#6f8a4a', '#f2f4d6', '#42582c', '#4fa08a', '#ffc23a', { accent2: '#c8e08a' }), sk('#a8506a', '#ffe8ee', '#68263c', '#f0a83a', '#ffe05a', { accent2: '#ffe08a' })),
  lystrosaurus: art(Q(crawler({ hip: 17, sho: 16, len: 26, r: [10, 12, 11], tail: { len: 15, up: -5, r: 4.6 }, neck: { len: 8, ang: 14, r0: 9, r1: 8 }, head: head('dicyno', 18, 17, 3, { food: 'leaf', front: tusks(6.5) }), headAng: -10, leg: { w: 1.6, kind: 'sprawl' }, pat: pat('dapple', 6, 0.7, 0) })), 0.6, 'stature',
    sk('#a87a5a', '#f6e4cc', '#66432e', '#66432e', '#ffc23a', { beak: '#5a4636', horn: '#f6efda' }), sk('#5a7a9a', '#e4eef6', '#304a66', '#304a66', '#ffe05a', { beak: '#2e3e50', horn: '#fff6dc' })),
  moschops: art(Q(crawler({ hip: 22, sho: 27, len: 32, r: [11, 15, 16], bellyAt: 0.42, tail: { len: 28, up: -9, r: 6.4 }, neck: { len: 11, ang: 20, r0: 12, r1: 9.4 }, head: head('dinoceph', 21, 19, 3, { food: 'leaf', front: (f, L, D) => f.tube([L * 0.02, D * 0.42, D * 0.16, L * 0.24, D * 0.52, D * 0.22, L * 0.44, D * 0.3, D * 0.14], M.body, { openTo: 0.2, openFrom: 0.8 }).done() }), headAng: -18, leg: { w: 1.5, kind: 'pillar', nails: 4 }, pat: pat('mottle', 9, 0.45, 0) })), 1.7, 'stature',
    sk('#6f7862', '#ecefda', '#424a3a', '#a89a78', '#ffc23a'), sk('#8a4a30', '#fbe4d2', '#4e2416', '#e8b85a', '#ffe05a')),
  scutosaurus: art(Q(crawler({ hip: 23, sho: 22, len: 34, r: [13, 16, 13.5], bellyAt: 0.46, tail: { len: 24, up: -10, r: 5.6 }, neck: { len: 9, ang: 8, r0: 11, r1: 9.4 }, head: head('parei', 18, 17, 3, { food: 'leaf', back: (f, L, D) => { horn(f, L * 0.08, -D * 0.1, L * 0.4, 214, -12, 2.6); horn(f, L * 0.1, D * 0.3, L * 0.34, 156, 12, 2.4) }, front: (f, L, D) => { horn(f, L * 0.62, -D * 0.34, 3.4, -100, 0, 1.6); horn(f, L * 0.8, D * 0.14, 2.6, 80, 0, 1.5) } }), headAng: -12, leg: { w: 1.6, kind: 'pillar', nails: 4 }, over: armour(8, [0.76, 0.42, 0.06], 1.4, 0), pat: pat('mottle', 7, 0.45, 0) })), 1.6, 'stature',
    sk('#84704e', '#f1e8cc', '#50422c', '#b9a578', '#ffc23a'), sk('#4a6a72', '#dff0f2', '#263e46', '#d8784a', '#ffe05a')),
  inostrancevia: art(Q(crawler({ hip: 24, sho: 24, len: 33, r: [8.6, 10, 9.6], bellyAt: 0.34, tail: { len: 40, up: -8, r: 5.6 }, neck: { len: 14, ang: 26, r0: 8.4, r1: 7.6 }, head: head('gorgon', 30, 18, 3, { food: 'meat', front: sabers(10) }), headAng: -4, leg: { w: 1.05, kind: 'pillar', nails: 3 }, pat: pat('stripes', 8, 0.5, 0) })), 1.25, 'stature',
    sk('#8c5c42', '#f5dfc6', '#3f241c', '#3f241c', '#ffe03a'), sk('#4c4c5e', '#d9d9e8', '#23232f', '#c83c4a', '#ff6a5a')),
  eryops: art(Q(crawler({ hip: 14, sho: 14, len: 34, r: [10, 12, 11], tail: { len: 34, up: -6, r: 6.4 }, neck: { len: 7, ang: 4, r0: 10, r1: 9.4 }, head: head('amphib', 28, 17, 3, { food: 'fish' }), headAng: 0, leg: { w: 1.7, kind: 'sprawl' }, pat: pat('spots', 8, 0.4, -0.1), scales: 0.4 })), 0.55, 'stature',
    sk('#6a7a48', '#f0efcc', '#38462a', '#c89a3a', '#ffb52a'), sk('#8a5a9a', '#f5e6fa', '#522c62', '#f0c04a', '#ffe05a')),
  diplocaulus: art(Q(crawler({ hip: 9, sho: 9, len: 30, r: [6.4, 7.6, 7], tail: { len: 46, up: -3, r: 5 }, neck: { len: 5, ang: 4, r0: 6.6, r1: 6.2 }, head: head('boomerang', 14, 13, 3, { food: 'fish', back: (f, L, D) => { if (!f.r.turned) f.tube([L * 0.5, D * 0.1, D * 0.24, L * 0.02, D * 0.55, D * 0.27, -L * 0.62, D * 0.98, D * 0.17, -L * 1.05, D * 1.26, 0.8], M.far).done() }, front: (f, L, D) => { f.at(0, { pair: true, girth: 1, lean: f.spread(L * 0.62, D * 0.04, 1.05) }); f.tube([L * 0.62, D * 0.04, D * 0.14, L * 0.16, D * 0.04, D * 0.3, -L * 0.46, D * 0.02, D * 0.22, -L * 1.05, D * 0.14, 0.9], M.body, { pat: pat('dapple', 5, 0.6, -1), openTo: 0.4 }).done({ ao: true }) } }), headAng: 4, leg: { w: 1.4, kind: 'sprawl' }, pat: pat('dapple', 6, 0.7, -0.2), scales: 0.2 })), 0.34, 'stature',
    sk('#4f7a70', '#eef6dc', '#294a46', '#e0a03a', '#ffd23a'), sk('#d86a3a', '#fff0dc', '#8c3414', '#2f3a5a', '#ffe05a')),
  koolasuchus: art(Q(crawler({ hip: 12, sho: 12, len: 29, r: [10, 12, 11.4], tail: { len: 36, up: -3, r: 7.6 }, neck: { len: 7, ang: 2, r0: 10.4, r1: 10 }, head: head('amphib', 33, 19, 3, { food: 'fish' }), headAng: 0, leg: { w: 1.5, kind: 'sprawl' }, pat: pat('mottle', 8, 0.6, -0.2), scales: 0.3, back: croc(9, 2.4, 0.04, 0.4) })), 0.75, 'stature',
    sk('#546a5e', '#eaf0dc', '#2c3e38', '#3d5a50', '#ffc23a'), sk('#c8a050', '#fff7dc', '#82602a', '#5a3a1c', '#ff8a3c')),
  sarcosuchus: art(Q(crawler({ hip: 17, sho: 16, len: 33, r: [10.5, 12.5, 11], tail: { len: 46, up: -10, r: 8.6 }, neck: { len: 10, ang: 4, r0: 9.4, r1: 8 }, head: head('croc', 40, 17, 3, { food: 'fish', front: (f, L, D) => f.tube([L * 0.9, D * 0.04, 1.6, L * 0.95, D * 0.14, 2.8, L * 1, D * 0.04, 1.8], M.body).done() }), headAng: 2, back: croc(22, 2.2, 0.04, 0.86), over: (fr, s) => osteoderms(fr, s, 0.26, 0.84, 13, [0.6, 0.24], 0.9, M.accent), pat: pat('bands', 13, 0.42, -0.1) })), 1.05, 'stature',
    sk('#6f7a4a', '#f3efcc', '#3c4628', '#94a060', '#ffc23a'), sk('#8a8fa0', '#f4f6fa', '#484e62', '#c2c8d8', '#5fe0ff')),
  deinosuchus: art(Q(crawler({ hip: 19, sho: 18, len: 33, r: [12.5, 15, 13.5], tail: { len: 46, up: -11, r: 10 }, neck: { len: 10, ang: 4, r0: 12, r1: 10.4 }, head: head('croc', 40, 23, 3, { food: 'fish' }), headAng: 2, leg: { w: 1.5, kind: 'sprawl' }, back: croc(18, 3, 0.04, 0.88), over: (fr, s) => osteoderms(fr, s, 0.24, 0.86, 11, [0.66, 0.32, 0], 1.5, M.accent), pat: pat('stripes', 13, 0.5, -0.1) })), 1.3, 'stature',
    sk('#4a5e48', '#ece8c8', '#24342a', '#7c8a5c', '#ffb52a'), sk('#7a2f34', '#ffe4d8', '#3c1218', '#e0a040', '#ffe05a')),
}
