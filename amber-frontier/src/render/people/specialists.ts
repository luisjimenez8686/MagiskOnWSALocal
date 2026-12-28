import type { PackUniform } from '../../game/packs/PackSchema'
import type { SpecialistId } from '../../game/SpecialistSystem'
import { AMBER, STEEL, WHITE } from '../art/build'
import { Painter, ramp, rgb, tone, type Ramp, type RGB } from '../art/Painter'
import { arm, bones, hand, head, inSkull, leg, nape, revolve, skinRamp, slide, trunk, tube, type Bones, type Mat, type Pose, type Pt } from './Figure'
import {
  airTanks, backpack, binoculars, BLACK, bracer, camera, DARK_LEATHER, dnaCase, flareGun, foldedDrone, foldedTurret, hammer, injector, LEATHER,
  medBag, netRoll, pouch, radio, radioPack, resonator, rifle, ropeCoil, slungRifle, sparks, stethoscopeBell, straps, tablet, tierRamp, wrench,
} from './gear'
import { emoteAir, emoteHands, emoteRank } from './emotes'
import type { Move } from './moves'
import { PLATE, sealOf, studOf } from './seals'
import { divingDome, hairAway, hairBack, hairFront, headwear, headwearAway, visor } from './headwear'
import { toolBehind, toolFront, usesTool } from './fieldTools'
import { COAT, FUR, kitAway, kitBack, kitChest, kitHead, kitHeadAway, NEOPRENE, SILVER, WADER, type Kit } from './kits'

/** Los seis especialistas: su cara, su ropa de campo por niveles y cómo se visten para cada bioma. */
export interface GearTiers {
  gear: number
  outfit: number
  gadget: number
  /** (F5·41) Paleta del chaleco (0 = la propia) y sombrero oculto. */
  palette: number
  hideHat: boolean
  /** Herido: vendas en el brazo, en la rodilla y, si no lleva casco, en la frente. */
  hurt?: boolean
}

/** (F5·41) Paletas del guardarropa: [chaleco, sombra, brillo]; la 0 usa la del especialista. */
export const PALETTES: readonly (readonly [string, string, string] | null)[] = [
  null,
  ['#15803d', '#14532d', '#4ade80'],
  ['#b45309', '#78350f', '#fbbf24'],
  ['#0e7490', '#164e63', '#22d3ee'],
  ['#b91c1c', '#7f1d1d', '#f87171'],
  ['#334155', '#0f172a', '#64748b'],
  ['#a16207', '#713f12', '#fde047'],
  ['#e2e8f0', '#94a3b8', '#ffffff'],
  // (L3·31) Exclusivas de la Tienda de Medallas: Obsidiana y Magma, Hongo Lunar, Medalla de Campo y Ámbar Puro.
  ['#292524', '#0c0a09', '#f97316'],
  ['#6d28d9', '#3b0764', '#67e8f9'],
  ['#166534', '#052e16', '#fbbf24'],
  ['#d97706', '#78350f', '#fef3c7'],
  // (L4·73) Exclusivas de las Subvenciones Científicas: Plumaje, Magma, Genoma, Nidada y Mosaico.
  ['#2458c8', '#17164e', '#5ef0c8'],
  ['#d8441c', '#5c1212', '#ffd24a'],
  ['#0f9a8c', '#0c3f52', '#f0a0f4'],
  ['#ecd9ae', '#9a7448', '#fffdf2'],
  ['#b8327c', '#3c1250', '#8ff0d8'],
]

/** (L5·10) Uniformes de los paquetes cosméticos: van detrás de los del juego. La lista solo crece. */
let packed: readonly PackUniform[] = []
export function setPackUniforms(l: readonly PackUniform[]): void {
  packed = l
}
export function paletteColors(n: number): readonly [string, string, string] | null {
  if (n < PALETTES.length) return PALETTES[n] ?? null
  const u = packed[n - PALETTES.length]
  return u ? [u.main, u.shadow, u.light] : null
}

interface Look {
  readonly skin: Ramp
  readonly hair: Ramp
  readonly iris: Ramp
  readonly shirt: Ramp
  readonly vest: Ramp
  readonly pants: Ramp
  readonly boots: Ramp
}

const cloth = (c: string): Ramp => ramp(c, 1, '#1d1c44', '#fff4d2')
const LOOKS: Readonly<Record<SpecialistId, Look>> = {
  tracker: { skin: skinRamp('#c58450'), hair: ramp('#3b2620', 1, '#120a1c', '#c88a5c'), iris: ramp('#7a4a24'), shirt: cloth('#eee3c8'), vest: cloth('#74a02e'), pants: cloth('#a3906c'), boots: ramp('#7c5236', 1, '#2a1220', '#f0c08a') },
  vet: { skin: skinRamp('#f2c294'), hair: ramp('#b04e2a', 1, '#4a1220', '#ffc080'), iris: ramp('#2f8a4e'), shirt: cloth('#3fbcae'), vest: ramp('#eaeef2', 0.9, '#6474a4', '#ffffff'), pants: cloth('#44567c'), boots: ramp('#5e6e86', 1, '#1a2040', '#dce8f4') },
  photographer: { skin: skinRamp('#fad4a8'), hair: ramp('#e9b440', 1, '#7a3a20', '#fffac8'), iris: ramp('#2f72c8'), shirt: cloth('#f6e8c6'), vest: cloth('#cc7228'), pants: cloth('#5f6880'), boots: ramp('#6a4634', 1, '#241020', '#e8b48a') },
  paleontologist: { skin: skinRamp('#b87e54'), hair: ramp('#5a3826', 1, '#22121c', '#d09a6c'), iris: ramp('#6a4022'), shirt: cloth('#efdcaa'), vest: cloth('#96602e'), pants: cloth('#8f7c5a'), boots: ramp('#6a4630', 1, '#241020', '#e0b080') },
  ranger: { skin: skinRamp('#dca26c'), hair: ramp('#5a3a26', 1, '#1c0e1c', '#d8a070'), iris: ramp('#3a7a40'), shirt: cloth('#dcc68a'), vest: cloth('#5d7190'), pants: cloth('#5c6a50'), boots: ramp('#4c3c3a', 1, '#160e1c', '#c8a890') },
  engineer: { skin: skinRamp('#ad6e48'), hair: ramp('#c2541f', 1, '#4e1222', '#ffc070'), iris: ramp('#1fa898'), shirt: cloth('#f2ab68'), vest: cloth('#229c6c'), pants: cloth('#229c6c'), boots: ramp('#54423c', 1, '#1a0e1c', '#d8b49a') },
}

const SOLE_R = ramp('#3a3640', 1, '#14121e', '#9aa0b4')
const GOLD = tierRamp(5)
const PATCH = ramp('#7d6a4c')
const INK = rgb('#1c1a2a')

function lookOf(id: SpecialistId, t: GearTiers): Look {
  const base = LOOKS[id]
  const c = paletteColors(t.palette)
  if (!c) return base
  const vest = ramp(c[0], 1, c[1], c[2])
  return { ...base, vest, pants: id === 'engineer' ? vest : base.pants }
}

/** ¿La prenda del bioma tapa la ropa propia del torso y los brazos? */
const sealed = (kit: Kit | null): boolean => kit === 'frost_plateau' || kit === 'dive'
/** Casco duro: en la mina y en los pilares del cielo. */
const helmet = (kit: Kit | null): boolean => kit === 'mine' || kit === 'sky'
/** ¿Lleva puesto algo que no deja sitio al sombrero propio? */
const noHat = (kit: Kit | null): boolean => kit === 'frost_plateau' || kit === 'dive' || kit === 'magnolia_vale' || helmet(kit)

// ---------------------------------------------------------------- torso

type Paint = (u: number, d: number, l: number, x: number, y: number) => RGB | null

/** Hebilla del cinturón: del nivel, con marco de platino o con ámbar en el centro. */
const buckle = (tier: number, d: number): RGB => (sealOf(tier) === 1 || (sealOf(tier) > 1 && d < 15.4) ? tone(PLATE, 0.7) : studOf(tier, tone(tierRamp(tier), 0.7), 0.5))

/** Cinturón y pantalón por debajo de la cintura. */
function below(l: Look, d: number, u: number, light: number, tier: number): RGB | null {
  if (d < 14.6) return null
  if (d < 17) return u > 0.2 && u < 0.46 ? buckle(tier, d) : tone(DARK_LEATHER, light + 0.15)
  return tone(l.pants, light - 0.05)
}

/** Camisa con chaleco de campo: solapas, bolsillos con fuelle y ribete. */
function vestPaint(l: Look, t: GearTiers): Paint {
  return (u, d, light) => {
    const w = below(l, d, u, light, t.outfit)
    if (w) return w
    const half = 0.2 + Math.max(0, 5 - d) * 0.05
    const off = Math.abs(u - 0.32)
    if (off < half) {
      if (d < 1.4 && off < half * 0.5) return tone(l.skin, -0.2)
      if (d < 3.4 && off > half - 0.16) return tone(l.shirt, light + 0.45)
      return off < 0.06 ? tone(l.shirt, light - (Math.round(d) % 4 === 0 ? 0.8 : 0.3)) : tone(l.shirt, light + 0.1)
    }
    if (t.outfit < 1) {
      // Sin chaleco: camisa y tirante de cuero.
      return Math.abs(u + 0.32) < 0.13 ? tone(LEATHER, light + 0.1) : tone(l.shirt, light)
    }
    if (off < half + 0.13) return t.outfit >= 5 ? tone(GOLD, 0.5 + light * 0.4) : tone(l.vest, light + 0.5)
    const near = u < 0
    if (near && u > -0.68 && u < -0.06) {
      if (d >= 5 && d < 10) return d < 6 ? tone(l.vest, light + 0.62) : d >= 9 ? tone(l.vest, light - 0.5) : u < -0.58 || u > -0.16 ? tone(l.vest, light - 0.45) : tone(l.vest, light + 0.18)
      if (t.outfit >= 2 && d >= 10.6 && d < 14.2) return d < 11.6 ? tone(l.vest, light + 0.6) : tone(l.vest, light + 0.05)
    }
    if (!near && u > 0.66 && d >= 6 && d < 9) return tone(l.vest, light + (d < 7 ? 0.5 : -0.1))
    return tone(l.vest, light - (d > 13.6 ? 0.35 : 0))
  }
}

/** Camisa de uniforme del guarda: charreteras, bolsillos y chaleco abierto de red. */
function uniformPaint(l: Look, t: GearTiers): Paint {
  const v = vestPaint(l, t)
  return (u, d, light, x, y) => {
    if (d >= 14.6 || t.outfit >= 1) return v(u, d, light, x, y)
    if (Math.abs(u - 0.32) < 0.07) return tone(l.shirt, light - 0.4)
    if (u > -0.66 && u < -0.08 && d >= 5 && d < 10) return tone(l.shirt, light + (d < 6.4 ? 0.4 : -0.2))
    return tone(l.shirt, light + (d < 1.6 ? 0.3 : 0))
  }
}

/** Mono de taller: peto con bolsillo, tirantes y hebillas. */
function overallPaint(l: Look, t: GearTiers): Paint {
  return (u, d, light) => {
    if (d >= 15 && d < 16.6 && t.outfit >= 1) return u > 0.2 && u < 0.46 ? buckle(t.outfit, d) : tone(DARK_LEATHER, light + 0.1)
    if (d >= 9.6) return tone(l.vest, light + (d > 13 && d < 14.4 && u < 0 ? -0.35 : 0))
    if (u > -0.36 && u < 0.86 && d >= 3.4) {
      if (d < 4.6) return t.outfit >= 5 ? tone(GOLD, 0.6) : tone(l.vest, light + 0.6)
      if (t.outfit >= 1 && u > 0 && u < 0.6 && d >= 5.6 && d < 9) return d < 6.6 ? tone(l.vest, light + 0.55) : tone(l.vest, light - 0.25)
      return tone(l.vest, light + 0.08)
    }
    if ((u > -0.42 && u < -0.14) || (u > 0.66 && u < 0.9)) return d > 2.4 ? tone(tierRamp(t.outfit), 0.6) : tone(l.vest, light + 0.1)
    if (d < 1.4 && Math.abs(u - 0.32) < 0.22) return tone(l.skin, -0.1)
    return tone(l.shirt, light)
  }
}

/** Parka acolchada (bosque boreal) o traje de neopreno (bajo el agua). */
function suitPaint(id: SpecialistId, kit: Kit, t: GearTiers): Paint {
  const c = COAT[id]
  if (kit === 'dive') return (u, d, light) => (Math.abs(u) > 0.62 && d < 15 ? tone(c, light + 0.15) : tone(NEOPRENE, light + (Math.abs(u - 0.32) < 0.06 ? 0.4 : 0)))
  return (u, d, light) => {
    if (Math.abs(u - 0.34) < 0.07) return tone(t.outfit >= 5 ? GOLD : STEEL, 0.3)
    if (d > 16.6 && d < 18) return tone(BLACK, light + 0.2)
    const q = ((d + 40) % 5) / 5
    return tone(c, light + (q < 0.22 ? -0.42 : q < 0.5 ? 0.3 : 0))
  }
}

// ---------------------------------------------------------------- figura completa

/** ¿La mano lejana pasa por delante del cuerpo en esta acción? */
const reaches = (id: SpecialistId, move: Move): boolean => usesTool(move) || emoteRank(move) > 0 || move === 'exam' || (id === 'photographer' && move === 'snap') || (move === 'aim' && (id === 'tracker' || id === 'paleontologist' || id === 'photographer' || id === 'vet')) || ((move === 'work' || move === 'lurk') && (id === 'tracker' || id === 'photographer' || id === 'vet'))

/** Lo que tiene entre las manos en un rato libre: se pinta entre el cuerpo y el brazo cercano. */
export type Prop = (p: Painter, b: Bones) => void

/** Pinta al especialista en una pose. `sway` = vuelo de pelo, capas y faldones (px). */
export function drawSpecialist(p: Painter, id: SpecialistId, t: GearTiers, kit: Kit | null, pose: Pose, move: Move, prop?: Prop): void {
  const l = lookOf(id, t)
  const b = bones(pose)
  const coat = COAT[id]
  const suit = sealed(kit)
  const dive = kit === 'dive'
  /** Pilotando, dentro de la cabina, no hacen falta ni la escafandra ni las botellas. */
  const inside = move === 'pilot'
  const frost = kit === 'frost_plateau'
  const m = tierRamp(t.outfit)
  const sway = move === 'walk' || move === 'hike' || move === 'carry' || move === 'push' || move === 'detect' || move === 'sneak' ? 1.6 + Math.sin(pose.beat * 1.05) * 1.2 : move === 'run' ? 4 + Math.sin(pose.beat * 1.26) * 1.4 : move === 'dig' ? 1 + Math.sin(pose.beat * 0.9) * 1.6 : move === 'cheer' ? [0, 1, -1.5, -1, 0.6, 2, 2.4, 1][pose.beat] ?? 0 : Math.sin((pose.beat / 8) * Math.PI * 2) * 0.9
  const busy = move === 'work' || move === 'aim'
  const tool = !prop && usesTool(move)
  const lab = id === 'vet' && !suit
  // Dándose la vuelta, cada capa se pinta aparte y gira a su manera.
  const turn = pose.turn ?? 0
  const k = Math.max(0, turn)
  /** De espaldas: lo del pecho se va por el borde lejano y, pasada la mitad, se ve lo de detrás. */
  const away = Math.max(0, -turn)
  const behind = away >= 0.5
  const layer = (fn: (q: Painter) => void, move: (q: Painter) => void): void => {
    if (turn === 0) return fn(p)
    const q = new Painter(p.w, p.h)
    fn(q)
    move(q)
  }

  // --- espalda
  const seated = move === 'ride' || move === 'drive' || move === 'pilot' || move === 'sit' || (move === 'fall' && pose.hip[1] > 15) || move === 'glide' || move === 'hang'
  if (!behind) layer((q) => {
    if (dive && !inside) airTanks(q, b, coat)
    if (id === 'tracker' && move !== 'aim' && !seated) slungRifle(q, b, t.gear, dive)
    if (!dive && !seated) back(q, id, t, b, l, frost ? coat : l.vest, pose.beat)
    if (kit) kitBack(q, kit, b, sway, !seated && (t.outfit >= 2 || id === 'engineer') ? 11 : 2)
    if (!noHat(kit) || dive || helmet(kit)) hairBack(q, id, b, l.hair, dive ? 0 : sway)
  }, (q) => slide(p, q, Math.round(k * 8 + away * 6)))

  if (tool) toolBehind(p, b, move, pose, t.gear)

  // --- piernas y brazo lejano
  const pants: Mat = dive ? (_s, q) => (q < -0.3 ? coat : NEOPRENE) : kit === 'tar_marsh' ? (s) => (s < 7 ? l.pants : WADER) : (s, q) => (id !== 'ranger' && s > 11 && s < 16 && q > -0.55 ? (t.outfit >= 2 ? BLACK : PATCH) : kit === 'ash_peaks' && s > 17 && s < 19 ? AMBER : l.pants)
  const boots = dive ? ramp('#c8963c', 1, '#4a2430', '#fff0b0') : frost ? ramp('#8a8f9c', 1, '#2a2c4a', '#ffffff') : kit === 'tar_marsh' ? WADER : l.boots
  const shaft = kit === 'tar_marsh' ? 13 : frost ? 8 : dive ? 4 : t.outfit >= 3 ? 8 : 4.4
  const trim = frost ? FUR : t.outfit >= 3 || kit === 'tar_marsh' ? m : null
  const lo = { pants, boot: boots, shaft, trim, sole: SOLE_R, wide: frost ? 0.4 : 0, front: turn }
  const sleeve = dive ? NEOPRENE : frost ? coat : kit === 'ash_peaks' ? SILVER : lab ? l.vest : l.shirt
  const ao = {
    sleeve,
    len: suit || lab || kit === 'ash_peaks' || kit === 'permian_basin' || kit === 'mirror_salt' || kit === 'ochre_dunes' || kit === 'golden_grove' ? 18 : id === 'engineer' ? 9 : 12.6,
    skin: l.skin,
    cuff: dive ? coat : frost ? FUR : lab ? WHITE : tone2(l.shirt),
    glove: dive ? BLACK : frost ? BLACK : kit === 'ash_peaks' || kit === 'permian_basin' || kit === 'tar_marsh' ? BLACK : id === 'engineer' || helmet(kit) ? LEATHER : null,
    wide: frost ? 1 : lab ? 0.4 : 0,
    patch: id === 'ranger' && !suit ? AMBER : null,
  }
  leg(p, b.hiF, b.knF, b.anF, pose.footF[2], { ...lo, l: -0.32 })
  arm(p, b.shF, b.elF, b.haF, { ...ao, l: -0.3, patch: null })
  farItem(p, id, t, b, move, pose)
  leg(p, b.hiN, b.knN, b.anN, pose.footN[2], lo)
  if (behind) {
    arm(p, b.shN, b.elN, b.haN, ao)
    backView(p, id, t, kit, b, l, sway, seated, pose.beat)
    return
  }

  // --- torso
  layer((q) => {
    torso(q, id, t, kit, b, l, sway, k * 0.6, away * 1.7)
    if (away === 0) chest(q, id, t, b, move, kit, pose.beat)
    if (kit) kitChest(q, kit, b, t.outfit)
  }, (q) => (away > 0 ? slide(p, q, 0) : revolve(p, q, b.chest[0], b.chest[0], k * 2.2, false)))

  // --- cabeza
  const covered = helmet(kit) || (!t.hideHat && !noHat(kit) && (id === 'tracker' || id === 'photographer' || id === 'paleontologist' || id === 'ranger'))
  const hat = !t.hideHat && !noHat(kit)
  layer((q) => {
    head(q, b, { skin: l.skin, hair: l.hair, iris: l.iris, face: pose.face, ...(covered ? { brim: -3 } : {}), beard: id === 'paleontologist' ? l.hair : null })
    hairFront(q, id, b, l.hair, covered)
    if (id === 'engineer') q.rect(Math.round(b.head[0]), Math.round(b.head[1]) + 4, 2, 1, INK, 0.45)
    if (hat) headwear(q, id, b, t.outfit, sway, k)
    if (kit) kitHead(q, kit, id, b, t.outfit, sway, k)
    if (dive && !inside) divingDome(q, b, coat)
  }, (q) => {
    revolve(p, q, b.head[0], b.head[0], k * 3.3 - away * 9, k >= 1)
    if (hat && id === 'tracker' && t.outfit >= 2 && k > 0) visor(p, b, k)
  })

  // --- instrumento, mano lejana por delante y brazo cercano
  const emote = prop ? 0 : emoteRank(move)
  if (prop) prop(p, b)
  else if (emote > 0) emoteHands(p, id, b, emote, pose.beat, t)
  else if (tool) toolFront(p, id, b, move, pose, t.gear)
  else if (away === 0) frontItem(p, id, t, b, move, pose, dive)
  if (prop || reaches(id, move)) hand(p, b.haF, ao.glove ?? l.skin, -0.12)
  if (!tool && emote === 0) nearItem(p, id, t, b, move, pose)
  arm(p, b.shN, b.elN, b.haN, ao)
  if (id === 'engineer') bracer(p, b.elN, b.haN, t.gear, move === 'aim' && pose.beat === 2)
  if (t.hurt) bandages(p, b, kit, covered || dive)
  if (busy) effects(p, id, b, move, pose)
  if (emote > 0) emoteAir(p, id, b, emote, pose.beat)
  if (move === 'thumbs' && pose.beat > 0) thumb(p, b, ao.glove ?? l.skin)
}

const GAUZE = ramp('#efe6d6', 1, '#8a7a78', '#fffdf6')

/** Venda enrollada alrededor de un hueso, entre dos puntos de su recorrido (0–1): vueltas de gasa con su sombra. */
function wrap(p: Painter, a: Pt, b: Pt, from: number, to: number, r: number): void {
  const at = (k: number): readonly [number, number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, r]
  tube(p, [at(from), at((from + to) / 2), at(to)], (s, q) => (Math.floor(s + q * 1.2) % 3 === 0 ? GAUZE_FOLD : GAUZE), { l: 0.1, end: { ink: 0.5, shadow: 0.2 } })
}
const GAUZE_FOLD = ramp('#cfc3b4', 1, '#8a7a78', '#efe6d6')

/** Primeros auxilios: el brazo, la rodilla y la frente. */
function bandages(p: Painter, b: Bones, kit: Kit | null, covered: boolean): void {
  const thick = kit === 'frost_plateau' ? 1 : 0
  wrap(p, b.shN, b.elN, 0.42, 0.92, 3.3 + thick)
  wrap(p, b.hiN, b.knN, 0.72, 1.02, 4.1)
  if (covered) return
  const x = Math.round(b.head[0])
  const y = Math.round(b.head[1])
  for (let dx = -6; dx <= 6; dx++) for (let dy = -5; dy <= -3; dy++) if (inSkull(dx, dy, 0.6)) p.put(x + dx, y + dy - (dx > 2 ? 0 : 1), tone(dy === -3 ? GAUZE_FOLD : GAUZE, 0.35 - dx * 0.04))
}

/** Lo que viste el torso. `slip`: cuánto se han corrido hacia el lado lejano la botonadura y los bolsillos (de espaldas, 1,7). */
function torso(p: Painter, id: SpecialistId, t: GearTiers, kit: Kit | null, b: Bones, l: Look, sway: number, wide: number, slip: number): void {
  const slid = (f: Paint): Paint => (slip === 0 ? f : (u, d, light, x, y) => f(u - slip, d, light, x, y))
  if (sealed(kit)) {
    trunk(p, b, slid(suitPaint(id, kit as Kit, t)), kit === 'frost_plateau' ? { wide: 1.2, long: 3, flare: 0.6 } : { wide })
    return
  }
  trunk(p, b, slid(id === 'engineer' ? overallPaint(l, t) : id === 'ranger' ? uniformPaint(l, t) : id === 'vet' ? scrubs(l) : vestPaint(l, t)), { wide })
  if (id === 'vet') fieldCoat(p, b, l, t, sway, slip)
}

/** De espaldas: la ropa por detrás, la nuca con su pelo y su sombrero, y lo que lleve a la espalda. */
function backView(p: Painter, id: SpecialistId, t: GearTiers, kit: Kit | null, b: Bones, l: Look, sway: number, seated: boolean, beat: number): void {
  const dive = kit === 'dive'
  torso(p, id, t, kit, b, l, sway, 0.6, 1.7)
  const x = Math.round(b.chest[0])
  const y = Math.round(b.chest[1])
  if (!sealed(kit)) {
    if (id === 'engineer') {
      // Tirantes cruzados del mono.
      for (let i = 0; i < 10; i++) for (const s of [-1, 1] as const) p.rect(x + s * (5 - i * 0.7) - 1, y + i, 2, 1, tone(l.vest, 0.3 - i * 0.03))
      p.rect(x - 1, y + 7, 3, 2, tone(tierRamp(t.outfit), 0.6))
    } else if (t.outfit >= 1 || id === 'vet') {
      // Canesú y costura de la espalda.
      p.rect(x - 6, y + 3, 13, 1, tone(l.vest, -0.35))
      p.rect(x, y + 4, 1, id === 'vet' ? 18 : 9, tone(l.vest, -0.2))
    }
  }
  if (kit) kitAway(p, kit, b, sway)
  if (!seated || dive) {
    const q = new Painter(p.w, p.h)
    if (dive) airTanks(q, b, COAT[id])
    else back(q, id, t, b, l, kit === 'frost_plateau' ? COAT[id] : l.vest, beat)
    slide(p, q, 9)
  }
  const hat = !t.hideHat && !noHat(kit)
  const covered = helmet(kit) || hat && (id === 'tracker' || id === 'photographer' || id === 'paleontologist' || id === 'ranger')
  nape(p, b, l.skin)
  if (kit !== 'frost_plateau') hairAway(p, id, b, l.hair, covered || dive, dive ? 0 : sway)
  if (hat) headwearAway(p, id, b, t.outfit, sway)
  if (kit) kitHeadAway(p, kit, id, b, t.outfit, sway)
}

const TINT = new Map<Ramp, Ramp>()
/** La misma tela un punto más clara (puños). */
function tone2(r: Ramp): Ramp {
  let v = TINT.get(r)
  if (!v) TINT.set(r, (v = [r[1], r[2], r[3], r[4], r[5], r[6], r[6]]))
  return v
}

/** Pijama clínico bajo la bata. */
function scrubs(l: Look): Paint {
  return (u, d, light) => {
    if (d >= 15) return tone(l.pants, light)
    const off = Math.abs(u - 0.32)
    if (d < 5 && off < 0.3 - d * 0.06) return tone(l.skin, -0.05)
    return tone(l.shirt, light + (d < 5 && off < 0.42 - d * 0.06 ? 0.5 : 0))
  }
}

/** Bata de campo por la rodilla, abierta, con bolsillos y fonendoscopio. */
function fieldCoat(p: Painter, b: Bones, l: Look, t: GearTiers, sway: number, slip = 0): void {
  trunk(p, b, (v, d, light, x, y) => {
    const u = v - slip
    const open = d < 9 ? 0.3 - Math.max(0, d - 2) * 0.012 : 0.2 + (d - 9) * 0.02
    const off = u - 0.34
    if (Math.abs(off) < open) return null
    if (Math.abs(off) < open + 0.15) return tone(l.vest, light + (d < 9 ? 0.4 : 0.12))
    if (d > 26 && t.outfit >= 3) return tone(tierRamp(t.outfit), light + 0.3)
    if (u > -0.74 && u < -0.14 && d >= 14 && d < 20) return tone(l.vest, light + (d < 15 ? 0.4 : -0.22))
    if (u > -0.6 && u < -0.1 && d >= 5 && d < 9) return d < 6 ? tone(l.shirt, 0.2) : tone(l.vest, light - 0.16)
    return tone(l.vest, light + (p.noise(x, y * 0.4, 3, 8) - 0.5) * 0.3)
  }, { long: 10, flare: 2.4, swing: sway * 1.4, wide: 0.5 })
  if (slip > 0) return
  const x = Math.round(b.chest[0])
  const y = Math.round(b.chest[1])
  for (const [dx, dy] of [[-1, 0], [-1, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 6], [5, 0], [5, 1], [5, 2], [4, 3], [4, 4], [3, 5], [3, 6], [2, 7], [2, 8]] as const) p.put(x + dx, y + dy, tone(BLACK, 0.35))
  p.rect(x + 2, y + 9, 2, 2, tone(STEEL, 0.8))
}

/** Mochilas y aparatos a la espalda, según atuendo y gadget. */
function back(p: Painter, id: SpecialistId, t: GearTiers, b: Bones, l: Look, clothR: Ramp, beat: number): void {
  if (id === 'ranger' && t.gadget >= 3) {
    radioPack(p, b, t.gadget, beat)
    return
  }
  if (id === 'engineer') {
    foldedTurret(p, b, t.gadget)
    return
  }
  if (t.outfit >= 2) backpack(p, b, { cloth: id === 'vet' ? l.shirt : clothR, tier: t.outfit, roll: t.outfit >= 4 ? COAT[id] : null })
  if (id === 'tracker' && t.gadget >= 3) netRoll(p, b, t.gadget)
  if (id === 'photographer' && t.gadget >= 1) foldedDrone(p, b, t.gadget)
}

/** Lo que cuelga del cinturón y del pecho. */
function chest(p: Painter, id: SpecialistId, t: GearTiers, b: Bones, move: Move, kit: Kit | null, beat: number): void {
  const x = Math.round(b.chest[0])
  const y = Math.round(b.chest[1])
  const hx = Math.round(b.hip[0])
  const hy = Math.round(b.hip[1])
  const suit = sealed(kit)
  if (!suit && (t.outfit >= 2 || id === 'engineer')) straps(p, b, id === 'engineer' ? BLACK : DARK_LEATHER, t.outfit)
  if (t.gear >= 2) pouch(p, hx + 2, hy - 1, 5, 6, LEATHER, t.gear)
  if (id === 'tracker') {
    if (t.gadget >= 1) pouch(p, hx - 8, hy, 7, 8, DARK_LEATHER, t.gadget)
    if (move !== 'work' && move !== 'lurk') {
      if (!suit) p.line(x + 1, y, x + 2, y + 6, 1, tone(DARK_LEATHER, 0.2))
      binoculars(p, x + 2, y + 8, t.gear, false)
    }
  }
  if (id === 'photographer') {
    if (t.gear >= 1) pouch(p, hx - 7, hy, 6, 7, BLACK, t.gear)
    if (!suit) for (let i = 0; i < 8; i++) p.rect(x - 3 + i * 0.7, y + i, 2, 1, tone(i % 3 ? BLACK : AMBER, 0.4))
  }
  if (id === 'paleontologist' && !suit) {
    // Pinceles y lápiz en el bolsillo del pecho.
    for (const [dx, r] of [[-4, AMBER], [-2, WHITE]] as const) p.rect(x + dx, y + 3, 1, 3, tone(r, 0.7))
  }
  if (id === 'ranger') {
    if (t.gadget >= 1) ropeCoil(p, hx - 6, hy + 4, t.gadget)
    if (!suit) {
      // Placa y radio de hombro con cable rizado.
      p.begin()
      p.rect(x - 3, y + 3, 3, 3, tone(GOLD, 0.8))
      p.end({ ink: 0.55, shadow: 0 })
    }
    if (move !== 'work') radio(p, hx + 6, hy + 2, t.gear, beat % 4 === 1)
  }
  if (id === 'engineer' && !suit && t.gear >= 1) p.rect(x + 1, y + 6, 1, 3, tone(ramp('#f2c02c'), 0.6))
  if (t.gear >= 4) p.rect(hx + 2, hy + 4, 5, 1, sealOf(t.gear) >= 1 ? tone(PLATE, 0.8) : tone(tierRamp(t.gear), 0.8))
  // Insignia (gadget 2+) y parche de radio en el hombro (gadget 4+).
  if (t.gadget >= 2 && id !== 'ranger' && !suit) {
    p.begin()
    p.rect(x - 4, y + 3, 2, 2, tone(tierRamp(t.gadget), 0.8))
    p.end({ ink: 0.5, shadow: 0 })
    if (sealOf(t.gadget) >= 1) p.put(x - 4, y + 3, studOf(t.gadget, tone(PLATE, 1), 0.8))
  }
}

/** Lo que lleva en la mano lejana. */
function farItem(p: Painter, id: SpecialistId, t: GearTiers, b: Bones, move: Move, pose: Pose): void {
  if (id === 'paleontologist' && t.gadget >= 1 && (move === 'idle' || move === 'turn' || move === 'walk' || move === 'hike' || move === 'run')) dnaCase(p, b.haF, t.gadget)
  if (id === 'vet' && (move === 'work' || move === 'lurk')) tablet(p, b.haF[0] + 5, b.haF[1] - 3, -0.35, pose.beat, t.gadget)
}

/** Instrumento que se sujeta con las dos manos o a la altura de los ojos. */
function frontItem(p: Painter, id: SpecialistId, t: GearTiers, b: Bones, move: Move, pose: Pose, dive: boolean): void {
  const ex = Math.round(b.head[0])
  const ey = Math.round(b.head[1])
  const out = dive ? 7 : 0
  if (id === 'tracker') {
    if (move === 'work' || move === 'lurk') binoculars(p, ex + 9 + out * 0.6, ey + 1, t.gear, true, pose.beat === 4)
    if (move === 'aim') rifle(p, b.haN[0], b.haN[1] - 1, pose.beat === 2 ? -0.09 : -0.02, t.gear, dive)
  } else if (id === 'photographer') {
    const shot = (move === 'work' && pose.beat === 3) || (move === 'snap' && pose.beat === 4) || (move === 'lurk' && pose.beat === 5) || (move === 'aim' && pose.beat === 2)
    if (move === 'work' || move === 'aim' || move === 'snap' || move === 'lurk') camera(p, ex + 10 + out * 0.6, ey + 1, t.gear, shot)
    else camera(p, b.chest[0] + 1.5, b.chest[1] + 9, t.gear, false, 0.62 + (pose.turn ?? 0) * 0.5)
  } else if (id === 'paleontologist' && move === 'aim') resonator(p, b.haN[0] + 3, b.haN[1] - 2, t.gear, pose.beat === 2)
}

/** Lo que lleva en la mano cercana. */
function nearItem(p: Painter, id: SpecialistId, t: GearTiers, b: Bones, move: Move, pose: Pose): void {
  const kick = pose.beat === 2 ? -0.25 : 0
  switch (id) {
    case 'vet':
      if (move === 'aim') injector(p, b.haN[0] + 1, b.haN[1] - 1, kick, t.gear)
      else if (move === 'work' || move === 'exam') {
        tube(p, [[b.chest[0] + 3, b.chest[1] + 9, 0.6], [b.haN[0] - 3, b.haN[1] + 3, 0.6], [b.haN[0] + 2, b.haN[1] + 1, 0.6]], BLACK, { end: { ink: 0, shadow: 0 } })
        stethoscopeBell(p, b.haN[0] + 4, b.haN[1] + 1)
      } else if (move !== 'ride' && move !== 'drive' && move !== 'pilot' && move !== 'lurk' && move !== 'fall') medBag(p, b.haN, t.gear, COAT.vet)
      return
    case 'paleontologist':
      if (move === 'work') hammer(p, b.haN, [-1.15, -1.5, -0.4, 0.35, 0.35, 0.25, -0.4, -1][pose.beat] ?? 0, t.gear)
      else if (move === 'idle' || move === 'turn' || move === 'walk' || move === 'hike' || move === 'run') hammer(p, b.haN, 1.25, t.gear)
      return
    case 'ranger':
      if (move === 'work') radio(p, b.haN[0] + 1.6, b.haN[1], t.gear, pose.beat % 2 === 0)
      else if (move === 'aim') flareGun(p, b.haN[0] + 1, b.haN[1] - 1, kick - 0.12, t.gear)
      return
    case 'engineer':
      if (move === 'idle' || move === 'turn' || move === 'walk' || move === 'hike' || move === 'run') wrench(p, b.haN, 1.2, t.gear)
      else if (move === 'work') wrench(p, b.haN, 0.3, t.gear)
      return
    default:
      return
  }
}

/** El pulgar hacia arriba, sobre el puño cercano. */
function thumb(p: Painter, b: Bones, r: Ramp): void {
  p.begin()
  p.rect(Math.round(b.haN[0]) - 1, Math.round(b.haN[1]) - 6, 2, 5, tone(r, 0.5))
  p.end({ ink: 0.55, shadow: 0 })
}

/** Chispas, polvo y destellos de la acción. */
function effects(p: Painter, id: SpecialistId, b: Bones, move: Move, pose: Pose): void {
  if (move === 'work' && id === 'paleontologist' && pose.beat >= 3 && pose.beat <= 5) sparks(p, b.haN[0] + 11, b.haN[1] + 5, pose.beat, ramp('#d8b888'))
  if (move === 'work' && id === 'engineer' && pose.beat % 4 !== 3) sparks(p, b.haN[0] + 9, b.haN[1] + 3, pose.beat, AMBER)
}

