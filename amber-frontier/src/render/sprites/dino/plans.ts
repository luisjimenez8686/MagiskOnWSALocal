import { M, type Mat } from './palette'
import { type Pattern } from './Raster'
import { along, crest, digitLeg, drawHead, eye, fan, Frame, fuzz, lerp, osteoderms, pillarLeg, plume, ridge, sail, scar, sprawlLeg, step, type HeadO, type LegO, type Pose } from './rig'

/** Planos corporales. Todos reciben el marco del animal (origen: suelo bajo la cadera) y la postura. */

export type Coat = 'scale' | 'fuzz' | 'shag'

// ---------------------------------------------------------------- 1. bípedo

export interface BipedO {
  /** Alto de la cadera. */
  readonly hip: number
  readonly bulk: number
  /** Largo del tronco (cadera a pecho) y de la cola. */
  readonly trunk: number
  readonly tail: number
  readonly tailUp: number
  /** Inclinación del tronco en grados. */
  readonly pitch: number
  readonly neck: { readonly len: number; readonly ang: number; readonly r: number }
  readonly head: HeadO
  readonly headAng: number
  readonly arm: { readonly kind: 'tiny' | 'claw' | 'wing' | 'hook' | 'single' | 'hoof' | 'spike'; readonly len: number }
  readonly leg: LegO
  readonly coat: Coat
  readonly pat?: Pattern | undefined
  readonly scales?: number | undefined
  readonly bellyAt?: number | undefined
  readonly sail?: { readonly from: number; readonly to: number; readonly h: number; readonly shape: 'round' | 'hump' | 'ridge' | 'split' } | undefined
  readonly ridge?: { readonly n: number; readonly h: number; readonly w: number; readonly kind: 'spike' | 'scute'; readonly from?: number; readonly to?: number } | undefined
  readonly tailFan?: 'fan' | 'frond' | 'bristle' | 'twin' | 'stripes' | undefined
  /** Camina a cuatro patas (hadrosaurios): alto de los hombros. */
  readonly fore?: number | undefined
  /** Melena o collar de plumas en el cuello. */
  readonly mane?: boolean | undefined
  /** Ancho del cuerpo respecto de su alto. */
  readonly wide?: number | undefined
}

/** Ángulo del cuello estirado hacia el rival: acompaña a la cabeza. */
function neckAim(p: Pose): number {
  return p.aim * 0.5 + 15
}

export function biped(fr: Frame, p: Pose, o: BipedO): void {
  const low = p.low
  const H = o.hip
  const bob = p.phase >= 0 ? Math.abs(Math.sin(p.phase * Math.PI * 2)) * H * 0.035 : p.breathe * 0.35
  const hip = H + bob - low * H * 0.1 - p.crouch * H * 0.13
  const pitch = o.pitch - low * (o.fore ? 10 : 24) + p.lean
  const b = fr.sub(0, hip, pitch)
  const k = o.bulk
  const T = o.trunk
  const sway = p.sway + (p.phase >= 0 ? Math.sin(p.phase * Math.PI * 2) * 0.8 : 0)
  // Cola: sale recta de la cadera y compensa la inclinación del tronco.
  const tb = fr.sub(0, hip, pitch * 0.3 - low * 6)
  const at = (g: Frame, f: number, u: number): [number, number] => fr.from(g, f, u)
  const t0 = at(tb, -o.tail, o.tailUp + sway * H * 0.07 + p.whip * H * 0.62)
  const t1 = at(tb, -o.tail * 0.72, o.tailUp * 0.48 + sway * H * 0.035 + p.whip * H * 0.27)
  const t2 = at(tb, -o.tail * 0.42, o.tailUp * 0.14)
  const t3 = at(tb, -T * 0.42, H * 0.01)
  const c = at(b, T, H * 0.02)
  const mid = at(b, T * 0.5, -H * 0.015)
  const hp = at(b, 0, 0)
  const na = lerp(o.neck.ang - (o.pitch - pitch) - low * 62 + p.headUp * 0.4, neckAim(p), p.reach)
  const nl = o.neck.len * (1 + low * 0.12 + p.reach * 0.14)
  const rad = Math.PI / 180
  const head = o.head
  let ef = c[0] + Math.cos(na * rad) * nl
  let eu = c[1] + Math.sin(na * rad) * nl
  // Bebiendo o pastando, el hocico llega justo al suelo.
  const lowA = -52
  if (low > 0) {
    const reachU = head.dep * 0.42 + Math.sin(-lowA * rad) * head.len * 0.96
    ef = lerp(ef, c[0] + nl * 0.72, low)
    eu = lerp(eu, reachU, low)
  }
  const nr = o.neck.r
  const n1: [number, number] = [c[0] + (ef - c[0]) * 0.5 + (low > 0 ? low * nl * 0.12 : nl * 0.16 * Math.sin(na * rad)), c[1] + (eu - c[1]) * 0.46 - (1 - low) * nl * 0.06]
  const spine = [
    t0[0], t0[1], 0.7,
    t1[0], t1[1], H * (o.fore ? 0.065 : 0.045) * k + 0.5,
    t2[0], t2[1], H * (o.fore ? 0.135 : 0.1) * k,
    t3[0], t3[1], H * 0.19 * k,
    hp[0], hp[1], H * 0.27 * k,
    mid[0], mid[1], H * (0.285 + p.breathe * 0.006) * k,
    c[0], c[1], H * 0.235 * k,
    n1[0], n1[1], lerp(H * 0.2 * k, nr, 0.62),
    ef, eu, nr,
  ]
  // A lo ancho: las patas arrancan de los costados de la grupa y los brazos, de los del pecho.
  const wide = (fr.r.build = o.wide ?? (o.fore ? 0.92 : 0.84))
  const hipZ = H * (0.27 * k * wide * 0.5 + 0.045 * o.leg.w)
  const armZ = H * 0.235 * k * wide
  const legSide = { girth: 0.82 }
  const armAt = (df: number): [number, number] => at(b, T * 0.9 + df, -H * 0.1 * k)
  // --- lejos
  // Al alzarse, las manos dejan el suelo con el pecho.
  const up = o.fore && p.lean > 0 ? T * Math.sin(p.lean * rad) : 0
  const ff = up > 0 ? fr.sub(0, up, 0) : fr
  fr.at(-armZ * 0.66, { girth: 1 })
  if (o.fore) pillarLeg(ff, c[0] + 1.5, o.fore, p.phase >= 0 ? p.phase + 0.25 : up > 3 ? 0.7 : -1, 0.12, 0.5, true, true, 2, 0.26)
  else if (o.arm.kind !== 'tiny' || fr.r.turned) arm(fr, armAt(2), o, p, true, -armZ)
  fr.at(-hipZ, legSide)
  digitLeg(fr, hp[0] + 2, hip, p.phase >= 0 ? p.phase + 0.5 : -1, -0.16, o.leg, true, 0.32, p.kick * 0.55)
  // --- detrás del cuerpo
  // Los abanicos de la cola se abren a los lados, no solo de arriba abajo.
  const [bf, bu] = pt(spine, 0.1)
  fr.at(0, { pair: o.tailFan === 'fan' || o.tailFan === 'frond', lean: o.tailFan === 'fan' ? fr.spread(bf, bu, 0.75) : null })
  if (o.tailFan === 'fan') {
    fan(fr, ...pt(spine, 0.02), ...pt(spine, 0.13), 7, H * 0.44, H * 0.3, 176 - sway * 6, 128, 1.5 / fr.s + H * 0.02, M.accent, M.accent2)
    fan(fr, ...pt(spine, 0.02), ...pt(spine, 0.13), 6, H * 0.42, H * 0.3, 184 - sway * 6, 222, 1.5 / fr.s + H * 0.02, M.accent, M.accent2)
    fr.done()
  } else if (o.tailFan === 'frond') {
    fan(fr, ...pt(spine, 0.0), ...pt(spine, 0.34), 13, H * 0.22, H * 0.24, 160, 132, 1.1 / fr.s + H * 0.012, M.accent, M.accent2)
    fan(fr, ...pt(spine, 0.0), ...pt(spine, 0.34), 13, H * 0.22, H * 0.24, 200, 228, 1.1 / fr.s + H * 0.012, M.accent, M.accent2)
    fr.done()
  } else if (o.tailFan === 'bristle') {
    for (let i = 0; i < 9; i++) {
      const [f, u, r] = along(spine, 0.08 + i * 0.035)
      fr.tube([f, u + r * 0.5, 0.8, f - H * 0.09, u + r + H * 0.17, 0.6, f - H * 0.2, u + r + H * 0.26, 0.4], M.accent, { shift: i % 2 })
    }
    fr.done()
  } else if (o.tailFan === 'twin') {
    for (const d of [-1, 1]) {
      const [f, u] = pt(spine, 0.04)
      fr.tube([f, u, 1, f - H * 0.6, u + d * H * 0.05 + sway, 0.8, f - H * 1.15, u - H * 0.1 + d * H * 0.12 + sway * 2, 1.7], M.accent)
      fr.done()
    }
  }
  fr.at(0)
  if (o.sail) {
    const s = o.sail
    const h = (t: number): number => {
      const e = Math.sin(Math.PI * Math.min(1, Math.max(0, t)))
      if (s.shape === 'round') return s.h * Math.pow(e, 0.62)
      if (s.shape === 'hump') return s.h * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.75))), 1.25)
      if (s.shape === 'split') return s.h * (0.35 + 0.65 * Math.abs(Math.cos(Math.PI * (t * 1.02)))) * Math.pow(e, 0.4)
      return s.h * Math.pow(e, 0.45)
    }
    sail(fr, spine, s.from, s.to, h, M.accent, M.accent2, s.shape === 'ridge' ? 9 : 8, 0.12)
  }
  if (o.ridge) ridge(fr, spine, o.ridge.from ?? 0.2, o.ridge.to ?? 0.86, o.ridge.n, (t) => o.ridge ? o.ridge.h * (0.45 + 0.55 * Math.sin(Math.PI * (0.15 + t * 0.75))) : 0, o.ridge.w, o.ridge.kind === 'spike' ? M.accent : M.accent, o.ridge.kind)
  if (p.alpha) crest(fr, spine, o.sail || o.ridge ? 0.84 : 0.5, 0.97, H * (o.coat === 'scale' ? 0.17 : 0.24))
  // --- cuerpo
  fr.at(0)
  if (o.coat !== 'scale') fuzz(fr, spine, 0.1, 0.97, o.coat === 'shag' ? 3.4 : 2, M.body)
  fr.tube(spine, M.body, { belly: M.belly, bellyAt: o.bellyAt ?? 0.34, bellyFrom: 0.1, pat: o.pat, scales: o.coat === 'scale' ? (o.scales ?? 1) : 0.4, seed: Math.round(H * 7 + T) })
  if (o.coat === 'shag' || o.coat === 'fuzz') featherTicks(fr, spine, 0.2, 0.9, o.coat === 'shag' ? 26 : 16)
  fr.done()
  if (p.alpha) flankScars(fr, spine, 0.68, H * 0.3)
  if (o.mane) {
    for (let i = 0; i < 9; i++) {
      const [f, u, r] = along(spine, 0.8 + (i % 5) * 0.045)
      const s = i < 5 ? 1 : -0.6
      fr.at(r * 0.6 * wide, { pair: true })
      fr.tube([f, u + r * 0.6 * s, 1.5, f - H * 0.09, u + r * s * 0.9 - H * 0.02, 1.1, f - H * 0.17, u + r * s * 0.8 - H * 0.08, 0.5], M.accent, { shift: i % 2 })
    }
    fr.done()
  }
  // --- cerca
  fr.at(hipZ, legSide)
  digitLeg(fr, hp[0] - 1, hip, p.phase, 0.1, { ...o.leg, pat: o.pat }, false, 0.32, p.kick)
  fr.at(armZ * 0.66, { girth: 1 })
  if (o.fore) pillarLeg(ff, c[0] - 1, o.fore, p.phase >= 0 ? p.phase + 0.75 : up > 3 ? 0.85 : -1, -0.02, 0.52, false, true, 2, 0.26)
  const ha = lerp(lerp(o.headAng + p.headUp, lowA, low), p.aim, p.reach)
  const hd = fr.sub(ef, eu, ha)
  drawHead(hd, head, p)
  if (!o.fore) arm(fr, armAt(0), o, p, false, armZ)
}

function pt(spine: readonly number[], t: number): [number, number] {
  const q = along(spine, t)
  return [q[0], q[1]]
}

/** (L4·43) Tres zarpazos viejos en el costado. */
function flankScars(fr: Frame, spine: readonly number[], t: number, len: number): void {
  const [f, u, r] = along(spine, t)
  for (let i = 0; i < 3; i++) scar(fr, f + (i - 1) * len * 0.3, u + r * (0.24 - i * 0.05), len * (i === 1 ? 1 : 0.76), 62)
}

/** Barbas de pluma: rayitas cortas en diagonal sobre el plumaje. */
function featherTicks(fr: Frame, spine: readonly number[], from: number, to: number, n: number): void {
  // Se pintan al cerrar la pieza (sobre lo ya marcado): aquí solo se cierra y se retocan tonos.
  fr.done()
  for (let i = 0; i < n; i++) {
    const t = from + ((to - from) * ((i * 0.618) % 1))
    const [f, u, r, tf, tu] = along(spine, t)
    const s = ((i * 0.37) % 1) * 1.2 - 0.35
    const x = fr.X(f - tu * r * s, u + tf * r * s)
    const y = fr.Y(f - tu * r * s, u + tf * r * s)
    fr.r.shade(x, y, -1)
    fr.r.shade(x + 1, y + 1, -1)
    fr.r.shade(x, y - 1, 1)
    fr.r.shade(x + 1, y, 1)
  }
}

function arm(fr: Frame, s: readonly [number, number], o: BipedO, p: Pose, far: boolean, z: number): void {
  fr.at(z, { girth: 1 })
  const L = o.arm.len
  const m = far ? M.far : M.body
  const cl = far ? M.farHorn : M.horn
  const swing = p.phase >= 0 ? Math.sin(p.phase * Math.PI * 2 + (far ? Math.PI : 0)) * L * 0.1 : p.breathe * 0.3
  const [f, u] = s
  const kind = o.arm.kind
  if (kind === 'wing') {
    // Brazo plegado con plumas largas hacia atrás.
    const open = p.jaw * 34 + p.claw * 26
    const wf = f + L * (0.26 + p.claw * 0.34) + swing
    const wu = u - L * 0.44 + p.jaw * L * 0.3 + p.claw * L * 0.3
    const xf = f - L * 0.3
    const xu = u - L * 0.24
    fan(fr, xf, xu, wf, wu, 9, L * 0.62, L * 1.42, 190 + open * 0.6, 194 + open, 0.95 / fr.s + L * 0.02, far ? M.farAccent : M.accent, far ? undefined : M.accent2)
    fr.done({ ao: !far })
    // Coberteras: el plumón del brazo tapa el arranque de las remeras.
    fr.tube([f, u, L * 0.17, xf, xu, L * 0.16, (xf + wf) / 2, (xu + wu) / 2, L * 0.12, wf, wu, L * 0.07], m, { openTo: far ? -1 : 0.34 })
    fr.done({ ao: !far })
    for (let i = 0; i < 3; i++) fr.r.put(fr.X(wf, wu) - 1 - (i > 1 ? 0 : 1), fr.Y(wf, wu) + i, cl, 3, false)
    return
  }
  const thick = kind === 'tiny' ? 0.17 : kind === 'hook' ? 0.13 : 0.14
  const hook = kind === 'hook'
  const ef = f - L * 0.12 + swing * 0.4
  const eu = u - L * (kind === 'tiny' ? 0.34 : hook ? 0.4 : 0.48) + (hook ? p.jaw * L * 0.12 : 0) + p.claw * L * 0.14
  const wf = f + L * (kind === 'tiny' ? 0.4 : hook ? 0.42 : 0.34) + swing + p.claw * L * 0.34
  const wu = u - L * (kind === 'tiny' ? 0.62 : hook ? 0.52 : 0.86) + (hook ? p.jaw * L * 0.4 : 0) + p.claw * L * 0.62
  fr.tube([f, u, L * thick * 1.35, ef, eu, L * thick, wf, wu, L * thick * 0.72], m, { openTo: far ? -1 : 0.28 })
  if (hook) {
    fr.done({ ao: !far })
    // Garras guadaña.
    for (let i = 0; i < 3; i++) {
      fr.tube([wf + L * 0.06 - i * L * 0.05, wu + L * 0.02, L * 0.055, wf + L * (0.3 - i * 0.1), wu - L * 0.26, L * 0.05, wf + L * (0.24 - i * 0.15), wu - L * (0.72 - i * 0.04), 0.35], cl, { shift: i === 1 ? -1 : 0 })
      fr.done()
    }
    return
  }
  fr.tube([wf - 0.5, wu, L * thick * 0.7, wf + L * 0.1, wu - L * 0.12, L * thick * 0.55], m)
  fr.done({ ao: !far })
  const x = fr.X(wf + L * 0.12, wu - L * 0.16)
  const y = fr.Y(wf + L * 0.12, wu - L * 0.16)
  if (kind === 'single') {
    fr.tube([wf + L * 0.08, wu - L * 0.08, L * 0.09, wf + L * 0.36, wu - L * 0.2, L * 0.07, wf + L * 0.5, wu - L * 0.5, 0.4], cl)
    fr.done()
    return
  }
  if (kind === 'spike') {
    fr.r.put(x, y, cl, 3, false); fr.r.put(x + 1, y, cl, 2, false); fr.r.put(x + 1, y - 2, cl, 3, false); fr.r.put(x, y - 3, cl, 4, false); fr.r.put(x, y - 4, cl, 3, false)
    return
  }
  if (kind === 'hoof') { fr.r.put(x, y, cl, 2, false); fr.r.put(x + 1, y, cl, 1, false); return }
  const n = kind === 'tiny' ? 2 : 3
  for (let i = 0; i < n; i++) {
    fr.r.put(x + i * 2, y + (i === 0 ? 0 : 1), cl, 3, false)
    fr.r.put(x - 1 + i * 2, y + 1 + (i === 0 ? 0 : 1), cl, 2, false)
  }
}

// ---------------------------------------------------------------- 2. cuadrúpedo

export interface QuadO {
  /** Alto de cadera y hombro, distancia entre ambos y radios de grupa, vientre y pecho. */
  readonly hip: number
  readonly sho: number
  readonly len: number
  readonly r: readonly [number, number, number]
  readonly tail: { readonly len: number; readonly up: number; readonly r: number; readonly whip?: boolean }
  readonly neck: { readonly len: number; readonly ang: number; readonly r0: number; readonly r1: number; readonly curve?: number }
  readonly head: HeadO
  readonly headAng: number
  readonly leg: { readonly w: number; readonly kind: 'pillar' | 'sprawl'; readonly nails?: number }
  /** Ancho del cuerpo respecto de su alto. */
  readonly wide?: number | undefined
  readonly pat?: Pattern | undefined
  readonly scales?: number | undefined
  readonly bellyAt?: number | undefined
  /** Placas, velas, escudos… dibujados detrás y encima del cuerpo. */
  readonly back?: ((fr: Frame, spine: readonly number[], p: Pose) => void) | undefined
  readonly over?: ((fr: Frame, spine: readonly number[], p: Pose) => void) | undefined
  /** Gola u otro adorno entre el cuerpo y la cabeza. */
  readonly collar?: ((h: Frame, p: Pose) => void) | undefined
}

export function quad(fr: Frame, p: Pose, o: QuadO): void {
  const bob = p.phase >= 0 ? Math.abs(Math.sin(p.phase * Math.PI * 2)) * o.hip * 0.03 : p.breathe * 0.35
  const S = o.len
  const up = S * Math.sin((p.lean * Math.PI) / 180)
  const hip = o.hip + bob - p.crouch * o.hip * 0.08
  const sho = o.sho + bob - p.low * o.sho * 0.08 - p.crouch * o.sho * 0.14 + up
  const sway = p.sway + (p.phase >= 0 ? Math.sin(p.phase * Math.PI * 2) * 0.7 : 0)
  const [r0, r1, r2] = o.r
  const rad = Math.PI / 180
  const t = o.tail
  const nl = o.neck.len
  const na = lerp(o.neck.ang + p.headUp * 0.5, neckAim(p), p.reach) * rad
  const cf = S + r2 * 0.35
  const cu = sho + r2 * 0.05
  let ef = cf + Math.cos(na) * nl
  let eu = cu + Math.sin(na) * nl
  const longNeck = nl > o.hip * 0.8
  const lowA = longNeck ? -46 : -38
  if (p.low > 0) {
    const reachU = o.head.dep * 0.42 + Math.sin(-lowA * rad) * o.head.len * 0.95
    const drop = Math.max(0, cu - reachU)
    const out = Math.sqrt(Math.max(nl * nl * 0.2, nl * nl * 1.05 - drop * drop))
    ef = lerp(ef, cf + (longNeck ? out : Math.max(nl * 0.75, r2 * 0.5)), p.low)
    eu = lerp(eu, reachU, p.low)
  }
  const cv = (o.neck.curve ?? 0.12) * nl * (1 - p.low * 1.6)
  const mf = cf + (ef - cf) * 0.5 + Math.sin(na) * cv
  const mu = cu + (eu - cu) * 0.5 - Math.cos(na) * cv + (p.low > 0 && longNeck ? p.low * nl * 0.1 : 0)
  const tipDrop = t.up + sway * o.hip * 0.07
  // Coletazo: la cola se alza en arco o barre a ras de suelo, sin hundirse en él.
  const wk = p.whip
  const wa = Math.abs(wk)
  const tu = (f: number, u: number, r: number): number => Math.max(r + 1, u + wk * t.len * f)
  const tr = t.whip ? t.r * 0.26 + 0.5 : t.r * 0.42
  const spine = [
    -t.len * (1 - wa * 0.24), wk === 0 ? hip + tipDrop : tu(0.66, hip + tipDrop, 0.8), t.whip ? 0.6 : 0.8,
    -t.len * 0.68 * (1 - wa * 0.08), wk === 0 ? hip + t.up * 0.52 + sway * o.hip * 0.03 : tu(0.34, hip + t.up * 0.52, tr), tr,
    -t.len * 0.32, hip + t.up * 0.12 + wk * t.len * 0.09, t.r * 0.78,
    0, hip, r0,
    S * 0.5, (hip + sho) / 2 - r1 * 0.1, r1 * (1 + p.breathe * 0.012),
    S, sho, r2,
    mf, mu, (o.neck.r0 + o.neck.r1) / 2,
    ef, eu, o.neck.r1,
  ]
  const wide = (fr.r.build = o.wide ?? (o.leg.kind === 'sprawl' ? 1.2 : 1))
  const leg = (f: number, u: number, phase: number, rest: number, far: boolean, front: boolean): void => {
    // Las columnas, bajo el borde del cuerpo; las de los reptiles salen de lado, con el codo afuera.
    const thigh = u * 0.15 * o.leg.w
    const body = (front ? r2 : r0) * wide
    const sprawl = o.leg.kind === 'sprawl'
    const z = sprawl ? body * 0.62 : Math.max(body - thigh * 0.85, thigh * 1.06)
    fr.at(far ? -z : z, { girth: 1, lean: sprawl ? (x, y) => Math.max(0, u - fr.U(x, y)) * 0.85 * fr.s : null })
    if (o.leg.kind === 'sprawl') sprawlLeg(fr, f, u * 0.92, phase, rest, o.leg.w, far, front)
    else if (front && up > 3) pillarLeg(fr.sub(0, up, 0), f, (u - up) * 0.94, far ? 0.68 : 0.84, rest, o.leg.w, far, front, o.leg.nails ?? 3, 0.24, far ? undefined : o.pat)
    else pillarLeg(fr, f, u * 0.94, phase, rest, o.leg.w, far, front, o.leg.nails ?? 3, 0.24, far ? undefined : o.pat)
  }
  const ph = p.phase
  leg(-r0 * 0.05 + 2.5, hip, ph >= 0 ? ph + 0.5 : -1, -0.12, true, false)
  leg(S + 3, sho, ph >= 0 ? ph + 0.25 : -1, 0.14, true, true)
  fr.at(0)
  if (p.alpha) {
    if (o.back ?? o.over) crest(fr, spine, 0.06, 0.3, o.hip * 0.2)
    crest(fr, spine, longNeck ? 0.56 : o.back ?? o.over ? 0.84 : 0.36, longNeck ? 0.97 : 0.95, o.hip * (longNeck ? 0.17 : 0.26))
  }
  o.back?.(fr, spine, p)
  fr.at(0)
  fr.tube(spine, M.body, { belly: M.belly, bellyAt: o.bellyAt ?? 0.4, bellyFrom: 0.16, pat: o.pat, scales: o.scales ?? 1, seed: Math.round(o.hip * 5 + S) })
  fr.done()
  o.over?.(fr, spine, p)
  fr.at(0)
  if (p.alpha) flankScars(fr, spine, 0.56, r1 * 0.95)
  leg(-r0 * 0.1, hip, ph, 0.05, false, false)
  leg(S - 1, sho, ph >= 0 ? ph + 0.75 : -1, -0.03, false, true)
  const ha = lerp(lerp(o.headAng + p.headUp, lowA, p.low), p.aim, p.reach)
  const hd = fr.sub(ef, eu, ha).at(0)
  o.collar?.(hd, p)
  drawHead(hd, o.head, p)
}

// ---------------------------------------------------------------- 3. gola y cuernos de ceratopsio

export interface FrillO {
  readonly len: number
  readonly h: number
  readonly edge: 'bumps' | 'spikes' | 'smooth' | 'hooks'
  readonly holes?: boolean | undefined
}

export function frill(h: Frame, o: FrillO, D: number): void {
  const n = 20
  const pts: number[] = []
  const rim: [number, number, number][] = []
  // Escudo ovalado, echado hacia atrás: la cabeza tapa su arranque en la frente y la mejilla.
  const c0 = -o.len * 0.42
  const c1 = D * 0.08 + o.h * 0.34
  const lean = 0.42
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const pf = Math.cos(a) * o.len * 0.68
    const pu = Math.sin(a) * o.h * 0.74
    const f = c0 + pf * Math.cos(lean) - pu * Math.sin(lean)
    const u = c1 + pf * Math.sin(lean) * 0.5 + pu * Math.cos(lean * 0.6)
    pts.push(f, u)
    rim.push([f, u, Math.atan2(u - c1, f - c0)])
  }
  // De frente es un escudo ancho: la línea media, en el borde de delante y de arriba; el lateral, en el de atrás.
  const W = o.h * 0.86 * h.s
  const flare = (x: number, y: number): number => {
    const u = h.U(x, y)
    const v = Math.max(-1, Math.min(1, (u - c1) / (o.h * 0.78)))
    const half = Math.sqrt(1 - v * v)
    const back = c0 - (u - c1) * 0.4
    const t = Math.max(0, Math.min(1, 0.5 - (h.F(x, y) - back) / (o.len * 1.24 * Math.max(0.3, half))))
    return W * half * Math.pow(t, 0.8)
  }
  h.at(0, { pair: true, lean: flare, thick: 1.4 / h.s })
  // Tramo del borde que queda a la vista: de la frente, por detrás, hasta la mejilla.
  const seen = rim.filter(([, , a]) => a > 1.0 || a < -1.9)
  seen.sort((p, q) => (p[2] < 0 ? p[2] + Math.PI * 2 : p[2]) - (q[2] < 0 ? q[2] + Math.PI * 2 : q[2]))
  if (o.edge === 'spikes' || o.edge === 'hooks') {
    seen.forEach(([f, u, a], i) => {
      if (i % 2 === 1) return
      const t = i / Math.max(1, seen.length - 1)
      const l = o.h * (o.edge === 'spikes' ? 0.66 - 0.42 * t : 0.3 - 0.12 * t)
      const b = o.edge === 'hooks' ? (t < 0.4 ? -0.9 : 0.3) : 0.1
      h.tube([f, u, 1.9, f + Math.cos(a) * l * 0.55, u + Math.sin(a) * l * 0.55, 1.5, f + Math.cos(a + b) * l, u + Math.sin(a + b) * l, 0.4], M.horn)
      h.done()
    })
  }
  const cx = h.X(0, D * 0.1)
  const cy = h.Y(0, D * 0.1)
  const R = Math.hypot(o.len * 1.02, o.h * 0.92) * h.s * 0.92
  const ring = (x: number, y: number): number => Math.hypot((x - h.X(c0, c1)) / (o.len * 0.68 * h.s), (y - h.Y(c0, c1)) / (o.h * 0.74 * h.s))
  h.poly(pts, M.accent, (x, y) => { const d = Math.hypot(x - cx, y - cy) / R; const e = ring(x, y); return e > 0.86 ? (y < cy ? 4 : 2) : d > 0.72 ? 3 : d > 0.4 ? 2 : 1 }, false, (x, y) => { const e = ring(x, y); return e > 0.62 && e < 0.84 ? M.accent2 : M.accent })
  if (o.edge === 'bumps') for (const [f, u, a] of seen) h.tube([f, u, 1.9, f + Math.cos(a) * 1.5, u + Math.sin(a) * 1.5, 1.4], M.horn)
  h.done()
  if (o.holes) {
    // Ventanas de la gola: piel más oscura con venas.
    for (const [f, u] of [[c0 - o.len * 0.1, c1 + o.h * 0.16]] as const) {
      const x = h.X(f, u)
      const y = h.Y(f, u)
      const rx = o.len * 0.24 * h.s
      const ry = o.h * 0.24 * h.s
      for (let yy = -Math.ceil(ry); yy <= ry; yy++) for (let xx = -Math.ceil(rx); xx <= rx; xx++) {
        const d = (xx * xx) / (rx * rx) + (yy * yy) / (ry * ry)
        if (d <= 1) h.r.put(x + xx, y + yy, M.accent2, d > 0.65 ? 0 : (xx * 2 + yy) % 5 === 0 ? 2 : 1, true)
      }
    }
  }
}

/** Cuerno curvo: base, largo, ángulo de salida y curvatura (grados). */
export function horn(h: Frame, f: number, u: number, len: number, ang: number, bend: number, r: number, far = false): void {
  const a = (ang * Math.PI) / 180
  const b = ((ang + bend) * Math.PI) / 180
  const mf = f + Math.cos(a) * len * 0.5
  const mu = u + Math.sin(a) * len * 0.5
  h.tube([f, u, r, mf, mu, r * 0.72, mf + Math.cos(b) * len * 0.5, mu + Math.sin(b) * len * 0.5, 0.45], far ? M.farHorn : M.horn)
  h.done()
}

// ---------------------------------------------------------------- 4. pterosaurio y planeador

export interface WingedO {
  /** Medio ancho de ala y cuerda (fondo) del ala. */
  readonly span: number
  readonly chord: number
  readonly body: { readonly len: number; readonly r: number }
  readonly neck: { readonly len: number; readonly ang: number; readonly r: number }
  readonly head: HeadO | undefined
  /** Pico y cresta de pterosaurio (cuando no usa una cabeza común). */
  readonly beak?: { readonly len: number; readonly r: number; readonly crest: 'blade' | 'sailback' | 'none' | 'low'; readonly crestLen: number; readonly teeth: boolean; readonly eye: 1 | 2 | 3 } | undefined
  readonly headAng: number
  readonly tail: { readonly len: number; readonly kind: 'none' | 'vane' | 'fan' | 'twin' | 'frond' }
  readonly wing: 'membrane' | 'feather'
  /** Segundo par de alas en las patas (Microraptor). */
  readonly hind?: boolean | undefined
  readonly fuzz: boolean
  readonly pat?: Pattern | undefined
}

/** Aleteo −1 (abajo) … 1 (arriba) según la fase; parado planea. */
function flapOf(p: Pose): number {
  if (p.wing !== null) return p.wing
  return p.phase < 0 ? 0.54 + p.breathe * 0.12 : Math.cos(p.phase * Math.PI * 2)
}

/**
 * Posado. Los pterosaurios se apoyan a cuatro patas, con el dedo alar plegado hacia atrás; los emplumados, a
 * dos, con las alas recogidas sobre el lomo. El origen del marco queda entre las patas, en el posadero.
 */
function perched(fr: Frame, p: Pose, o: WingedO): void {
  const L = o.body.len
  const R = o.body.r
  const skin = o.wing === 'membrane' && !(o.tail.kind === 'twin')
  const tilt = skin ? 34 : 7
  const leg = skin ? L * 0.62 : L * 0.4 + R * 0.9
  const b = fr.sub(0, leg + R * 0.7, tilt + p.breathe * 0.8)
  const na = (Math.min(72, o.neck.ang + 26) + p.headUp) * (Math.PI / 180)
  const ef = L * 0.46 + Math.cos(na) * o.neck.len
  const eu = Math.sin(na) * o.neck.len + R * 0.2
  const spine = [-L * 0.6, -R * 0.2, R * 0.3, -L * 0.3, 0, R * 0.86, L * 0.12, 0, R * (1.04 + p.breathe * 0.02), L * 0.44, R * 0.14, R * 0.84, L * 0.46 + (ef - L * 0.46) * 0.55, (eu + R * 0.12) * 0.52, (R * 0.7 + o.neck.r) / 2, ef, eu, o.neck.r]
  const hip = fr.from(b, -L * 0.34, -R * 0.45)
  const sho = fr.from(b, L * 0.34, -R * 0.05)
  const foot = (f: number, m: Mat, far: boolean): void => {
    const x = hip[0] + f
    fr.tube([hip[0], hip[1], R * 0.44, hip[0] + L * 0.16, hip[1] * 0.56, R * 0.27, x - L * 0.05, 1.4, R * 0.15], m, { openTo: far ? -1 : 0.3 })
    fr.done()
    for (let i = -1; i <= 3; i++) fr.put(x + i / fr.s, 0.4, M.horn, far ? 2 : 3, false)
  }
  // Ala plegada: brazo hasta el suelo y dedo alar que vuelve hacia arriba y atrás, con la membrana recogida.
  const folded = (far: boolean): void => {
    const d = far ? L * 0.16 : 0
    const m = far ? M.far : M.body
    if (skin) {
      const S = o.span
      const wf = sho[0] + L * 0.2 + d
      const e: [number, number] = [sho[0] - L * 0.12 + d, sho[1] * 0.62]
      const tf = wf - S * 0.72
      const tu = S * 0.5 + (far ? R * 0.5 : 0)
      fr.poly([wf, 2, wf - S * 0.18, S * 0.17, wf - S * 0.44, S * 0.35, tf, tu, tf + S * 0.1, tu - S * 0.15, hip[0] - L * 0.08, hip[1] * 0.74, e[0], e[1] - R * 0.4], far ? M.farSkin : M.skin, (x, y) => {
        const k = (x - fr.X(wf, 2)) / (S * fr.s) + (y - fr.Y(wf, 2)) / (S * fr.s) * 0.8
        return Math.floor((k + 4) * 9) % 2 ? 2 : 1
      })
      fr.done({ ao: !far })
      fr.tube([sho[0] + d * 0.6, sho[1], R * 0.46, e[0], e[1], R * 0.32, wf, 2.2, R * 0.25], m, { openTo: far ? -1 : 0.25 })
      fr.done()
      fr.tube([wf, 2.2, R * 0.25, wf - S * 0.18, S * 0.18, R * 0.22, wf - S * 0.44, S * 0.36, R * 0.17, tf, tu, 0.6], m)
      fr.done()
      for (let i = 0; i < 4; i++) fr.put(wf + i / fr.s, 0.5, far ? M.farHorn : M.horn, 3, false)
      return
    }
    const mm = far ? M.farAccent : M.accent
    const long = o.span * (o.wing === 'feather' ? 0.56 : 0.44)
    const w = 1 / b.s + o.chord * 0.04
    fan(b, L * 0.3, -R * 0.1, -L * 0.12, R * 0.5, 7, long, long * 0.72, 189, 176, w, mm, far ? undefined : M.accent2)
    fan(b, L * 0.34, R * 0.1, -L * 0.05, R * 0.62, 6, long * 0.58, long * 0.44, 186, 178, w * 1.1, mm)
    b.done({ ao: !far })
    b.tube([L * 0.42, R * 0.1, R * 0.5, L * 0.12, R * 0.34, R * 0.62, -L * 0.2, R * 0.42, R * 0.4], m, { openTo: far ? -1 : 0.25 })
    b.done()
  }
  folded(true)
  foot(L * 0.14, M.far, true)
  const t = o.tail
  const tf = -L * 0.52
  if (t.kind === 'fan') fan(b, tf + 1, 1, tf + 1, -1, 7, t.len, t.len, 164, 200, 1.2 / b.s + t.len * 0.05, M.accent, M.accent2)
  else if (t.kind === 'twin') for (const d of [1, -1]) b.tube([tf, d, 1, tf - t.len * 0.5, d - 1 + p.sway * 0.5, 0.8, tf - t.len, d * 2 - 1 + p.sway, 1.8], M.accent)
  else if (t.kind === 'frond') {
    fan(b, tf - t.len, p.sway - 1, tf - 1, 0, 10, t.len * 0.3, t.len * 0.14, 166, 146, 1 / b.s + t.len * 0.022, M.accent, M.accent2)
    fan(b, tf - t.len, p.sway - 1, tf - 1, 0, 10, t.len * 0.3, t.len * 0.14, 194, 214, 1 / b.s + t.len * 0.022, M.accent, M.accent2)
    b.tube([tf - t.len, p.sway - 1, 0.6, tf - t.len * 0.5, p.sway * 0.5, 1, tf + 2, 0, R * 0.36], M.body, { shift: -1 })
  } else if (t.kind === 'vane') {
    // La cola larga se mantiene en horizontal, sin tocar el suelo.
    const c = t.len * 0.46 + p.sway
    b.tube([tf - t.len, c, 0.6, tf - t.len * 0.5, c * 0.42, 0.9, tf + 2, 0, R * 0.3], M.body).done()
    b.poly([tf - t.len + 2, c, tf - t.len - R * 0.3, c + R * 0.75, tf - t.len - R * 1.1, c, tf - t.len - R * 0.3, c - R * 0.75], M.accent, 2)
  }
  b.done()
  if (p.alpha) crest(b, spine, 0.5, 0.95, R * 1.1)
  if (o.fuzz) fuzz(b, spine, 0.12, 0.92, 1.8, M.body, 3)
  b.tube(spine, M.body, { belly: M.belly, bellyAt: 0.1, pat: o.pat, scales: 0.4 })
  b.done()
  foot(0, M.body, false)
  const hd = b.sub(ef, eu, o.headAng - tilt + (skin ? 2 : 8) + p.headUp * 0.6)
  if (o.head) drawHead(hd, o.head, p)
  else if (o.beak) pteroHead(hd, p.alpha ? { ...o.beak, crestLen: o.beak.crestLen * 1.32 } : o.beak, p)
  folded(false)
}

export function winged(fr: Frame, p: Pose, o: WingedO): void {
  if (p.perched) return perched(fr, p, o)
  const flap = flapOf(p)
  const b = fr.sub(0, 0, 10 + flap * 3 + p.lean)
  const L = o.body.len
  const R = o.body.r
  const sway = p.sway + flap * 0.8
  const low = p.low
  const na = lerp(o.neck.ang + p.headUp - low * 55, neckAim(p), p.reach) * (Math.PI / 180)
  const ef = L * 0.5 + Math.cos(na) * o.neck.len
  const eu = Math.sin(na) * o.neck.len + R * 0.2
  const spine = [-L * 0.62, -R * 0.25, R * 0.28, -L * 0.3, -R * 0.05, R * 0.8, L * 0.12, 0, R, L * 0.46, R * 0.12, R * 0.82, L * 0.5 + (ef - L * 0.5) * 0.55, (eu + R * 0.12) * 0.5 - o.neck.len * 0.05, (R * 0.7 + o.neck.r) / 2, ef, eu, o.neck.r]
  wing(b, o, flap, true, p)
  if (o.hind) hindWing(b, o, flap, true)
  b.at(0)
  // Cola.
  const t = o.tail
  if (t.kind !== 'none') {
    const tf = -L * 0.55
    if (t.kind === 'fan') {
      b.at(0, { pair: true, lean: b.spread(tf, 0, 0.8) })
      fan(b, tf + 1, 1, tf + 1, -1, 7, t.len, t.len, 158 + sway * 3, 204 + sway * 3, 1.2 / b.s + t.len * 0.05, M.accent, M.accent2)
      b.done()
    } else if (t.kind === 'twin') {
      for (const d of [1, -1]) {
        b.tube([tf, d, 1, tf - t.len * 0.5, d * 1.5 + sway, 0.7, tf - t.len, d * 3.5 + sway * 2 - 2, 1.8], M.accent)
        b.done()
      }
    } else if (t.kind === 'frond') {
      const tp = [tf - t.len, sway * 2 - 1, 0.6, tf - t.len * 0.5, sway, 1, tf + 2, 0, R * 0.36]
      fan(b, tf - t.len, sway * 2 - 1, tf - 1, 0, 10, t.len * 0.3, t.len * 0.14, 164, 140, 1 / b.s + t.len * 0.022, M.accent, M.accent2)
      fan(b, tf - t.len, sway * 2 - 1, tf - 1, 0, 10, t.len * 0.3, t.len * 0.14, 196, 220, 1 / b.s + t.len * 0.022, M.accent, M.accent2)
      b.tube(tp, M.body, { shift: -1 })
      b.done()
    } else {
      b.tube([tf - t.len, sway * 2, 0.6, tf - t.len * 0.5, sway, 0.9, tf + 2, 0, R * 0.3], M.body)
      b.done()
      b.poly([tf - t.len + 2, sway * 2, tf - t.len - R * 0.3, sway * 2 + R * 0.75, tf - t.len - R * 1.1, sway * 2, tf - t.len - R * 0.3, sway * 2 - R * 0.75], M.accent, 2)
      b.done()
    }
  }
  // Patas recogidas.
  if (!o.hind) for (const far of [true, false]) {
    // Recogidas hacia atrás o, al rozar el suelo en la zambullida, colgando con las garras abiertas.
    const g = p.claw
    b.at(far ? -R * 0.45 : R * 0.45, { girth: 1 })
    const ff = lerp(-L * 0.95, -L * 0.02 + (far ? 4 : 0), g)
    const fu = lerp(-R * 1.05 + (far ? 1 : 0), -R * 1.2 - L * 0.42, g)
    b.tube([-L * 0.34, -R * 0.4, R * 0.34, lerp(-L * 0.52, -L * 0.24, g), lerp(-R * 0.95 - (far ? 0 : 0.6), -R * 1.1 - L * 0.12, g), R * 0.22, ff, fu, R * 0.13], far ? M.far : M.body)
    b.done()
    b.put(ff - L * 0.03 * (1 - g), fu - R * 0.03, M.horn, 2, false)
    if (g > 0.5) for (let i = 0; i < 3; i++) b.r.put(b.X(ff, fu) - 1 - i, b.Y(ff, fu) + 1 + (i & 1), far ? M.farHorn : M.horn, 3, false)
  }
  b.at(0)
  if (p.alpha) crest(b, spine, 0.5, 0.95, R * 1.1)
  if (o.fuzz) fuzz(b, spine, 0.12, 0.92, 1.8, M.body, 3)
  b.tube(spine, M.body, { belly: M.belly, bellyAt: 0.1, pat: o.pat, scales: 0.4 })
  b.done()
  if (p.alpha) flankScars(b, spine, 0.52, R * 1.1)
  if (o.hind) hindWing(b, o, flap, false)
  const hd = b.sub(ef, eu, lerp(o.headAng + p.headUp * 0.6 - low * 30, p.aim, p.reach)).at(0)
  if (o.head) drawHead(hd, o.head, p)
  else if (o.beak) pteroHead(hd, p.alpha ? { ...o.beak, crestLen: o.beak.crestLen * 1.32 } : o.beak, p)
  wing(b, o, flap, false, p)
}

/** Ala: hueso del brazo, dedo largo y membrana (o remeras). */
function wing(b: Frame, o: WingedO, flap: number, far: boolean, p: Pose): void {
  if (b.r.turned) {
    // Al girar, las dos alas se despliegan de verdad a lo ancho (de una vez, con la cercana).
    if (!far) wingspan(b, o, flap)
    return
  }
  const S = o.span
  const L = o.body.len
  const R = o.body.r
  const sf = L * 0.34 + (far ? 5 : 0)
  const su = R * 0.45
  // Vista de tres cuartos: el ala lejana asoma por encima y por delante de la cercana.
  const up = far ? Math.min(1, flap * 0.86 + 0.34) : flap * 0.94 - 0.06
  const k = far ? 0.92 : 1
  // Codo, muñeca y punta: al bajar el ala se estira hacia delante y abajo.
  const ef = sf - S * 0.13 * k
  const eu = su + S * (0.2 * up + 0.06) * k
  const wf = sf + S * (0.09 - 0.05 * up) * k
  const wu = su + S * (0.42 * up + 0.06) * k
  const tf = sf - S * (far ? 0.5 : 0.86) * k
  const tu = su + S * (0.72 * up + 0.06 * (1 - Math.abs(up))) * k
  const hf = -L * 0.5
  const hu = -R * 0.1
  const c = o.chord
  if (o.wing === 'membrane') {
    // Borde de salida festoneado entre la punta, el quinto dedo y la cadera.
    const q1f = tf * 0.36 + hf * 0.64 - c * 0.1
    const q1u = lerp(tu, hu, 0.52) - up * c * 0.18
    const x0 = b.X(wf, wu)
    const y0 = b.Y(wf, wu)
    const span = S * b.s
    b.poly([sf, su, ef, eu, wf, wu, lerp(wf, tf, 0.5) + S * 0.04, lerp(wu, tu, 0.52) + up * S * 0.05, tf, tu, lerp(tf, q1f, 0.5) + c * 0.16, lerp(tu, q1u, 0.5), q1f, q1u, lerp(q1f, hf, 0.5) + c * 0.12, lerp(q1u, hu, 0.55) + up * c * 0.05, hf, hu], far ? M.farSkin : M.skin, (x, y) => {
      const d = Math.hypot(x - x0, y - y0) / span
      const a = Math.atan2(y - y0, x - x0) * 9
      return (d < 0.18 ? 3 : d < 0.62 ? 2 : 1) - (Math.abs(a - Math.round(a)) < 0.12 && d > 0.12 ? 1 : 0)
    })
    b.done({ ao: !far })
    b.tube([sf, su, R * 0.42, ef, eu, R * 0.3, wf, wu, R * 0.26], far ? M.far : M.body, { openTo: far ? -1 : 0.2 })
    b.tube([wf, wu, R * 0.24, lerp(wf, tf, 0.5) + S * 0.04, lerp(wu, tu, 0.52) + up * S * 0.05, R * 0.18, tf, tu, 0.5], far ? M.far : M.body)
    b.done()
    for (let i = 0; i < 3; i++) b.r.put(b.X(wf, wu) - 1 - (i & 1), b.Y(wf, wu) - 1 + i, far ? M.farHorn : M.horn, 3, false)
    return
  }
  // Ala emplumada: secundarias del antebrazo y primarias de la mano, en abanico.
  const m = far ? M.farAccent : M.accent
  const tipA = Math.atan2(tu - wu, tf - wf) * (180 / Math.PI)
  const baseA = 190 + up * -14
  const wrap = tipA < 0 ? tipA + 360 : tipA
  // Secundarias (antebrazo) cortas y anchas; primarias (mano) largas y separadas en la punta.
  const wid = 0.95 / b.s + c * 0.028
  fan(b, ef, eu, sf - 1, su - 1, 7, c * 1.05, c * 0.7, baseA, baseA + 6, wid, m, far ? undefined : M.accent2)
  fan(b, wf, wu, ef, eu, 9, S * 0.82 * k, c * 1.15, wrap, baseA, wid, m, far ? undefined : M.accent2)
  b.done({ ao: !far })
  // Coberteras y brazo.
  b.tube([sf, su, R * 0.56, ef, eu, R * 0.46, wf, wu, R * 0.3], far ? M.far : M.body, { openTo: far ? -1 : 0.25 })
  b.done()
  for (let i = 0; i < 2; i++) b.r.put(b.X(wf, wu) - 2, b.Y(wf, wu) + i * 2 - 1, far ? M.farHorn : M.horn, 3, false)
  void p
}

/**
 * Las dos alas vistas de tres cuartos o de frente. Se dibujan en planta (adelante × hacia la punta) y `warp` las sube o
 * las baja según el aleteo y las lleva a cada lado del cuerpo.
 */
function wingspan(b: Frame, o: WingedO, flap: number): void {
  const r = b.r
  const S = o.span
  const L = o.body.len
  const R = o.body.r
  const c = o.chord
  const g = new Frame(r, r.w * 0.6, r.h - 6, b.s)
  // Con el ala alta el brazo sube más que la mano; al bajarla se arquea.
  const arm = ((flap * 46 + 8) * Math.PI) / 180
  const hand = ((flap * 38 - 4 + (flap < 0 ? 10 : 0)) * Math.PI) / 180
  // De cara, el borde de salida cae un poco: se ve el ala y no solo su canto.
  const pitch = 0.4 * r.facing
  const wrist = S * 0.4
  // De perfil la punta queda atrás; de cara, recta a los lados.
  const sweep = 0.12 + 0.62 * Math.pow(1 - r.facing, 1.6)
  const f0 = L * 0.34
  const u0 = R * 0.4
  const place = (x: number, y: number, out: { x: number; y: number; z: number }): void => {
    const f = f0 + g.F(x, y)
    const s = Math.max(0, g.U(x, y))
    const a = Math.min(s, wrist)
    const h = s - a
    const u = u0 + Math.sin(arm) * a + Math.sin(hand) * h + (f - f0) * pitch
    const back = f - sweep * h
    out.x = b.X(back, u)
    out.y = b.Y(back, u)
    out.z = (R * 0.5 + Math.cos(arm) * a + Math.cos(hand) * h) * b.s
  }
  const hip = -L * 0.84
  g.at(0, { pair: true, girth: 1, thick: 0.6 / b.s })
  r.warp = place
  if (o.wing === 'membrane') {
    const x0 = g.X(S * 0.06, wrist)
    const y0 = g.Y(S * 0.06, wrist)
    const span = S * 0.62 * g.s
    g.poly([0, 0, -S * 0.05, S * 0.18, S * 0.07, wrist, S * 0.05, S * 0.7, 0, S, -c * 0.2, S * 0.82, -c * 0.62, S * 0.6, -c * 0.78, S * 0.4, -c * 0.66, S * 0.22, hip, R * 0.1, hip, 0], M.skin, (x, y) => {
      const d = Math.hypot(x - x0, y - y0) / span
      const a = Math.atan2(y - y0, x - x0) * 7
      return (d < 0.22 ? 3 : d < 0.75 ? 2 : 1) - (Math.abs(a - Math.round(a)) < 0.13 && d > 0.14 ? 1 : 0)
    })
    g.done()
    g.tube([0, 0, R * 0.42, -S * 0.05, S * 0.18, R * 0.3, S * 0.07, wrist, R * 0.26], M.body, { openTo: 0.2 })
    g.tube([S * 0.07, wrist, R * 0.24, S * 0.05, S * 0.7, R * 0.18, 0, S, 0.5], M.body)
    g.done()
    for (let i = 0; i < 3; i++) g.put(S * 0.07 + (1 + i) / g.s, wrist - (i - 1) / g.s, M.horn, 3, false)
  } else {
    const wid = 0.95 / g.s + c * 0.03
    fan(g, -S * 0.04, S * 0.2, -1, S * 0.02, 7, c * 0.95, c * 0.8, 176, 180, wid, M.accent, M.accent2)
    fan(g, S * 0.05, wrist, -S * 0.04, S * 0.2, 9, S * 0.58, c, 98, 174, wid, M.accent, M.accent2)
    g.done()
    g.tube([0, 0, R * 0.56, -S * 0.04, S * 0.2, R * 0.46, S * 0.05, wrist, R * 0.3], M.body, { openTo: 0.25 })
    g.done()
  }
  r.warp = null
  b.at(0)
}

function hindWing(b: Frame, o: WingedO, flap: number, far: boolean): void {
  const L = o.body.len
  const R = o.body.r
  const f0 = -L * 0.34 + (far ? 2 : 0)
  const u0 = -R * 0.3
  const kf = f0 - L * 0.2
  const ku = u0 - R * 1.0 + flap * 1.2
  const af = f0 - L * 0.62
  const au = u0 - R * 1.3 + flap * 2
  const m = far ? M.farAccent : M.accent
  b.at(far ? -R * 0.5 : R * 0.5, { girth: 1, lean: b.spread(f0, u0, 0.75) })
  fan(b, af, au, kf, ku, 7, o.chord * 0.95, o.chord * 0.5, 196 + flap * 8, 226, 1.2 / b.s + o.chord * 0.04, m, far ? undefined : M.accent2)
  b.done()
  b.tube([f0, u0, R * 0.46, kf, ku, R * 0.3, af, au, R * 0.18], far ? M.far : M.body, { openTo: far ? -1 : 0.3 })
  b.done()
  b.put(af - 1, au - 1, M.horn, 3, false)
}

function pteroHead(h: Frame, o: NonNullable<WingedO['beak']>, p: Pose): void {
  const r = o.r
  const B = o.len
  h.at(0, { girth: 0.7, thick: 0.8 / h.s })
  if (o.crest === 'blade') h.tube([-o.crestLen, r * 1.4 + o.crestLen * 0.2, 0.7, -o.crestLen * 0.45, r * 0.9 + o.crestLen * 0.08, r * 0.42, r * 0.4, r * 0.4, r * 0.7], M.accent, { pat: { kind: 'bands', size: 5, amount: 0.35 }, patMat: M.accent2 }).done()
  if (o.crest === 'sailback' || o.crest === 'low') {
    const c = o.crestLen
    const x0 = h.X(r, r * 0.4)
    const y0 = h.Y(r, r * 0.4)
    const R = c * h.s
    h.poly([r + B * 0.42, -r * 0.1, r + B * 0.26, c * 0.62, r * 0.6, c, -r * 0.9, c * 0.86, -r * 1.7, c * 0.42, -r * 0.8, r * 0.2], M.accent, (x, y) => { const d = Math.hypot(x - x0, y - y0) / R; return d > 0.78 ? 3 : d > 0.4 ? 2 : 1 }, false, (x, y) => { const d = Math.hypot(x - x0, y - y0) / R; return d > 0.52 && d < 0.7 ? M.accent2 : M.accent })
    h.done()
  }
  if (p.alpha) for (let i = 0; i < 3; i++) plume(h, -r * 0.5, r * (0.5 - i * 0.4), 150 + i * 16, Math.max(r * 2, 8 / h.s), Math.max(0.9 / h.s, r * 0.16), M.accent, { tip: M.accent2, shift: i % 2, bend: 18 })
  h.done()
  // Mandíbula y pico.
  const gape = p.jaw * 24
  const j = h.sub(r * 0.3, -r * 0.42, -gape)
  if (p.jaw > 0.1) h.poly([0, -r * 0.3, B * 0.7, -r * 0.4, ...h.from(j, B * 0.7, 0)], M.mouth, 1).done()
  j.tube([0, 0, r * 0.4, B * 0.45, r * 0.1, r * 0.26, B * 0.95, r * 0.18, 0.6], M.beak, { shift: -1, openTo: 0.05 }).done()
  h.tube([-r * 0.2, 0, r * 0.94, r * 0.5, 0, r * 0.9, r + B * 0.3, -r * 0.24, r * 0.46, r + B * 0.72, -r * 0.42, r * 0.24, r + B, -r * 0.52, 0.55], M.body, { openTo: 0.08 })
  h.tube([r + B * 0.2, -r * 0.18, r * 0.5, r + B * 0.6, -r * 0.38, r * 0.3, r + B, -r * 0.52, 0.55], M.beak)
  h.done({ ao: true })
  h.at(0, { pair: true, lean: (x) => r * 0.24 * h.s * Math.max(0, 1 - (h.F(x, h.oy) - r) / B), over: 2 })
  if (o.teeth) for (let i = 0; i < 6; i++) h.put(r + B * (0.18 + i * 0.13), -r * (0.62 + i * 0.035), M.tooth, 3, false)
  h.at(0)
  h.put(r + B * 0.3, -r * 0.05, M.beak, 6)
  if (p.alpha) scar(h, r + B * 0.12, r * 0.1, r * 1.1, 118)
  eye(h, r * 0.42, r * 0.16, o.eye, p.blink)
  if (p.food) for (let i = 0; i < 5; i++) for (let k = 0; k < 2; k++) h.r.put(h.X(r + B * 0.8, -r * 0.9) + i, h.Y(r + B * 0.8, -r * 0.9) + k, M.fish, 3 - k, false)
}

// ---------------------------------------------------------------- 5. nadadores

export interface SwimO {
  /** Espina en reposo de cola a hocico: tripletas (adelante, arriba, radio). */
  readonly spine: readonly number[]
  readonly head: HeadO | undefined
  readonly headAng?: number | undefined
  readonly flip: { readonly len: number; readonly w: number; readonly at: readonly number[]; readonly kind: 'paddle' | 'wing' | 'fin' }
  readonly tail: 'none' | 'crescent' | 'drop' | 'shark' | 'leaf' | 'eel'
  readonly tailH: number
  readonly dorsal?: { readonly at: number; readonly h: number; readonly w: number } | undefined
  readonly pat?: Pattern | undefined
  readonly bellyAt?: number | undefined
  readonly gills?: number | undefined
  /** Ondulación del cuerpo (px de diseño). */
  readonly wave: number
  readonly over?: ((fr: Frame, spine: readonly number[], p: Pose) => void) | undefined
  readonly eyeAt?: readonly [number, number, 1 | 2 | 3 | 4] | undefined
  /** Ancho del cuerpo respecto de su alto. */
  readonly wide?: number | undefined
}

export function swimmer(fr: Frame, p: Pose, o: SwimO): void {
  if (p.lean !== 0) fr = fr.sub(0, 0, p.lean)
  const ph = (p.phase < 0 ? p.sway * 0.12 : p.phase) * Math.PI * 2
  const n = o.spine.length / 3
  const s: number[] = []
  const f0 = o.spine[0] ?? 0
  const f1 = o.spine[(n - 1) * 3] ?? 1
  for (let i = 0; i < n; i++) {
    const f = o.spine[i * 3] ?? 0
    const t = (f1 - f) / Math.max(1, f1 - f0)
    // La onda crece hacia la cola; con la cabeza baja, el cuello se hunde.
    const w = Math.sin(ph + t * (3.4 + p.crouch * 1.4)) * o.wave * (0.12 + t * t) * (1 + p.crouch * 1.3)
    const dip = i >= n - 3 ? -p.low * (o.spine[(n - 1) * 3 + 1] ?? 0) * 0.6 * ((i - (n - 4)) / 3) - p.low * 4 * ((i - (n - 4)) / 3) : 0
    const lift = i >= n - 3 ? p.headUp * 0.14 * ((i - (n - 4)) / 3) : 0
    // Lanzado al rival, el cuello se estira y se alinea con el cuerpo.
    const q = i >= n - 3 ? p.reach * ((i - (n - 4)) / 3) : 0
    s.push(f * (1 - p.crouch * 0.06) + q * (f1 - f0) * 0.04, (o.spine[i * 3 + 1] ?? 0) * (1 - q * 0.55) + w + dip + lift, o.spine[i * 3 + 2] ?? 1)
  }
  const stroke = Math.sin(ph)
  const wide = (fr.r.build = o.wide ?? 1)
  const fin = (at: number, far: boolean, idx: number): void => {
    const [f, u, r] = along(s, at)
    // De perfil la lejana va más corta y más atrás; al girar son iguales y baten a la vez.
    const back = far && !fr.r.turned
    const len = o.flip.len * (idx === 0 ? 1 : 0.8) * (back ? 0.86 : 1)
    const a = (o.flip.kind === 'wing' ? -128 : -140) + (back ? -10 : 10) + stroke * (idx % 2 === 0 ? 24 : -24)
    const g = fr.sub(f + (back ? 2.5 : 0), u - r * (back ? 0.45 : 0.55), 0)
    const c = Math.cos((a * Math.PI) / 180)
    const q = Math.sin((a * Math.PI) / 180)
    const w = o.flip.w * (idx === 0 ? 1 : 0.85)
    // Salen de los costados y se abren a los lados.
    g.at((far ? -1 : 1) * r * wide * 0.72, { girth: 0.7 }).swing(0, 0, o.flip.kind === 'wing' ? 52 : 44)
    const fin = o.flip.kind === 'fin'
    const m = far ? (fin && fr.r.turned ? M.farAccent : M.far) : fin ? M.accent : M.body
    g.tube([0, 0, w * 0.62, c * len * 0.4, q * len * 0.4, w, c * len * 0.78 - len * 0.05, q * len * 0.72, w * 0.7, c * len - len * 0.16, q * len * 0.94, w * 0.22], m, { openTo: far ? -1 : 0.08 })
    g.done({ ao: !far })
    if (!far) for (const k of [-0.35, 0.25]) {
      for (let i = 0; i < 5; i++) {
        const t = 0.35 + i * 0.12
        g.r.shade(g.X(c * len * t + k * w, q * len * t), g.Y(c * len * t + k * w, q * len * t), -1)
      }
    }
  }
  o.flip.at.forEach((a, i) => fin(a, true, i))
  // Aleta caudal.
  fr.at(0, { thick: 0.7 })
  const [tf, tu] = [s[0] ?? 0, s[1] ?? 0]
  const yaw = Math.cos(ph) * 0.16
  const h = o.tailH
  const m = M.accent
  const shade = (x: number, y: number): number => (Math.round(x * 0.7 + y * 0.5) % 4 === 0 ? 1 : 2)
  if (o.tail === 'crescent' || o.tail === 'shark') {
    const top = o.tail === 'shark' ? 1.12 : 1
    const bot = o.tail === 'shark' ? 0.72 : 0.95
    fr.poly([tf + h * 0.3, tu + 1, tf - h * 0.2, tu + h * 0.42 * top, tf - h * (0.72 + yaw), tu + h * top, tf - h * (0.42 + yaw), tu + h * 0.22, tf - h * (0.3 + yaw * 0.5), tu, tf - h * (0.4 + yaw), tu - h * 0.22, tf - h * (0.66 + yaw), tu - h * bot, tf - h * 0.16, tu - h * 0.4 * bot, tf + h * 0.3, tu - 1], m, shade)
    fr.done()
  } else if (o.tail === 'drop') {
    // Lóbulo inferior grande (mosasaurios e ictiosaurios).
    fr.poly([tf + h * 0.7, tu + 2, tf - h * (0.1 + yaw), tu + h * 0.72, tf - h * (0.36 + yaw), tu + h * 0.8, tf - h * (0.24 + yaw), tu + h * 0.12, tf - h * (0.86 + yaw), tu - h * 0.82, tf - h * (0.6 + yaw), tu - h * 0.86, tf + h * 0.18, tu - h * 0.3, tf + h * 0.7, tu - 2], m, shade)
    fr.done()
  } else if (o.tail === 'leaf' || o.tail === 'eel') {
    const l = o.tail === 'eel' ? 2.4 : 1.2
    fr.poly([tf + h * l * 0.7, tu + 1, tf + h * 0.1, tu + h * 0.6, tf - h * 0.5, tu + h * 0.42, tf - h * (0.86 + yaw), tu, tf - h * 0.5, tu - h * 0.42, tf + h * 0.1, tu - h * 0.6, tf + h * l * 0.7, tu - 1], m, shade)
    fr.done()
  }
  if (o.dorsal) {
    const d = o.dorsal
    const [f, u, r] = along(s, d.at)
    fr.poly([f + d.w * 0.55, u + r * 0.7, f + d.w * 0.1, u + r + d.h * 0.72, f - d.w * 0.42, u + r + d.h, f - d.w * 0.3, u + r + d.h * 0.34, f - d.w * 0.5, u + r * 0.7], M.accent, shade)
    fr.done()
  }
  fr.at(0)
  if (p.alpha) crest(fr, s, o.dorsal ? 0.68 : 0.34, 0.94, Math.max(...s.filter((_, i) => i % 3 === 2)) * 0.62)
  fr.tube(s, M.body, { belly: M.belly, bellyAt: o.bellyAt ?? 0.18, pat: o.pat, scales: 0.7, seed: Math.round(f1 * 3) })
  fr.done()
  if (p.alpha) flankScars(fr, s, 0.5, (along(s, 0.5)[2] ?? 4) * 1.05)
  o.over?.(fr, s, p)
  fr.at(0)
  if (o.gills) for (let i = 0; i < o.gills; i++) {
    const [f, u, r] = along(s, 0.76 - i * 0.022)
    fr.line(f, u + r * 0.4, f - r * 0.12, u - r * 0.35, M.body, 6)
    fr.r.shade(fr.X(f, u) - 1, fr.Y(f, u), 1)
  }
  o.flip.at.forEach((a, i) => fin(a, false, i))
  const ef = s[(n - 1) * 3] ?? 0
  const eu = s[(n - 1) * 3 + 1] ?? 0
  fr.at(0)
  if (o.head) drawHead(fr.sub(ef, eu, lerp((o.headAng ?? 0) + p.headUp * 0.8 - p.low * 24, p.aim, p.reach)), o.head, p)
  if (o.eyeAt) eye(fr.sub(ef, eu, 0).at(0), o.eyeAt[0], o.eyeAt[1], o.eyeAt[2], p.blink)
}

export { osteoderms, ridge, sail, step, plume }
