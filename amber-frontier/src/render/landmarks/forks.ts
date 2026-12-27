import { ISLAND, laneY, SIDE_FORK } from '../../game/config'
import { AMBER, ball, bar, board, crate, DARK_STEEL, GLASS, OAK, PINE, poly, post, STEEL } from '../art/build'
import { branchCoral, fanCoral } from '../art/flora'
import { rock } from '../art/nature'
import { clamp, hex, mix, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { B, CORAL_O, DARK, plant, PURPLE, tall, TIP, type Mats } from '../destinations/kit'
import type { Part, Stage } from '../destinations/Stage'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'

/**
 * (L5·28) Los dos desvíos del camino, a la escala del equipo (35 px por metro): un crestón con una veta de ámbar, que se va
 * quedando sin él según la pican, y un mirador de campaña con escalera, tarima a un metro del suelo y anteojo.
 */
const GOLD = rgb('#ffd98a')
const HOT = rgb('#ffb84a')
const CREAM = ramp('#ece3cd', 0.95, '#6a6a8e', '#ffffff')
const HULL = ramp('#2f7f78', 1, '#10223c', '#dffbf0')
const BRASS = ramp('#d8a03c', 1, '#4a2a26', '#fff3c0')

// ------------------------------------------------------------------ veta de ámbar

const VC = ISLAND.fork.vein / 2
/** Fases de la veta: intacta, dos a medio picar y agotada. */
export const VEIN_STAGES = 4

/** Lentejones de ámbar: centro (desde el eje, hacia arriba del suelo), radios y en qué fase ya no están. */
const LUMPS: readonly (readonly [number, number, number, number, number])[] = [
  [-37, 13, 10, 6, 1], [38, 42, 9, 6, 1], [-17, 22, 8, 6, 2], [31, 17, 6, 4, 2], [6, 32, 13, 9, 3], [-8, 40, 5, 4, 1], [24, 33, 6, 5, 2],
]

/** Altura de la veta en cada columna y su medio grueso. */
const seamY = (p: Stage, x: number): number => 21 + (x - VC) * 0.42 + Math.sin(x * 0.11) * 4 + (p.noise(x, 3, 9, 5) - 0.5) * 7
const seamW = (p: Stage, x: number): number => 3.4 + p.noise(x, 9, 7, 8) * 4.4

const FACE = { tilt: 0, crack: false }
/** Ámbar visto a contraluz: claro por donde entra la luz, espeso y tostado por el canto de abajo. */
function lump(p: Stage, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  p.begin()
  p.area(cx - rx - 2, cy - ry - 2, cx + rx + 3, cy + ry + 3, (x, y) => {
    const a = Math.atan2(y - cy, x - cx)
    const wob = 1 + (p.noise(Math.cos(a) * 9 + 40, Math.sin(a) * 9 + 40, 5, seed) - 0.5) * 0.36
    const dx = (x - cx) / (rx * wob)
    const dy = (y - cy) / (ry * wob)
    const d = Math.hypot(dx, dy)
    if (d > 1) return null
    // La luz entra por arriba a la izquierda y se junta abajo a la derecha, como en una lente; las caras rotas la parten.
    const lens = Math.max(0, 1 - Math.hypot((dx - 0.36) * 1.2, (dy - 0.42) * 1.6) * 1.35)
    p.facet(x, y, Math.max(4, rx * 0.62), seed + 30, FACE)
    return tone(AMBER, -0.2 + FACE.tilt * 0.42 - dy * 0.3 - dx * 0.12 + lens * 0.95 - (d > 0.82 ? 0.5 : 0) - (FACE.crack ? 0.3 : 0))
  })
  p.end({ ink: 0.6, shadow: 0.25 })
  p.rect(cx - rx * 0.5, cy - ry * 0.6, Math.max(2, rx * 0.35), 1, rgb('#fff6d0'))
  p.put(cx - rx * 0.62, cy - ry * 0.28, rgb('#ffe7a0'))
}

/** Hueco de donde se ha sacado un lentejón: sombra arriba, borde claro abajo y unas esquirlas que se quedaron. */
function socket(p: Stage, m: Mats, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  p.area(cx - rx - 2, cy - ry - 2, cx + rx + 3, cy + ry + 3, (x, y) => {
    if (!p.has(x, y)) return null
    const d = Math.hypot((x - cx) / (rx + 0.6), (y - cy) / (ry + 0.6)) + (p.noise(x, y, 3, seed) - 0.5) * 0.3
    if (d > 1.12) return null
    if (d > 0.88) return tone(m.rock, y > cy ? 0.75 : -0.35)
    return hash(x, y, seed) > 0.95 ? tone(AMBER, hash(y, x, seed) - 0.4) : mix(tone(m.rock, -0.8), tone(DARK, 0), clamp(0.55 - (y - cy) / (ry * 2.2), 0.15, 0.85))
  })
}

function veinParts(m: Mats, stage: number): readonly Part[] {
  const wet = m.plant === 'reef'
  const left = LUMPS.filter((l) => l[4] > stage)
  return [
    { x: 0, paint: (p) => tall(p, m, 116, B, 80, 3) },
    {
      x: 0,
      paint: (p) => {
        // El crestón: tres peñas que asoman de lado, la de en medio más alta.
        rock(p, VC + 34, B + 1, 27, 62, m.rock, 14, { cap: m.cap, facet: 10, sharp: 1.7 })
        rock(p, VC - 33, B + 1, 26, 34, m.rock, 11, { cap: m.cap, facet: 9, sharp: 1.6 })
        rock(p, VC + 2, B + 1, 34, 54, m.rock, 5, { cap: m.cap, facet: 12, sharp: 1.5 })
        // La veta cruza las tres de lado a lado; agotada, queda la roza oscura con algún hilo.
        for (let x = VC - 58; x < VC + 58; x++) {
          const cy = B - seamY(p, x)
          const w = seamW(p, x)
          for (let y = Math.floor(cy - w); y <= cy + w; y++) {
            if (!p.has(x, y) || !p.has(x - 1, y) || !p.has(x + 1, y)) continue
            const v = (y - cy) / w
            if (stage === VEIN_STAGES - 1 && p.noise(x, y, 4, 17) < 0.72) {
              p.put(x, y, Math.abs(v) > 0.8 ? tone(m.rock, v > 0 ? 0.6 : -0.5) : mix(tone(m.rock, -0.75), tone(DARK, 0), 0.4))
              continue
            }
            if (Math.abs(v) > 0.86) p.put(x, y, tone(AMBER, v > 0 ? -0.75 : -0.45))
            else p.put(x, y, tone(AMBER, -0.1 - v * 0.4 + (p.noise(x, y, 5, 21) - 0.5) * 1.5 + (p.noise(x * 0.6, y * 2, 3, 2) > 0.76 ? 0.6 : 0)))
          }
        }
        LUMPS.forEach(([dx, h, rx, ry, gone], i) => {
          const keep = gone > stage
          if (keep) lump(p, VC + dx, B - h, rx, ry, i + 3)
          else socket(p, m, VC + dx, B - h, rx, ry, i + 3)
          // El mosquito de siempre, en el lentejón grande.
          if (keep && i === 4) {
            const c = rgb('#4a1f10')
            for (const [a, b] of [[-3, 2], [-2, 1], [-1, 1], [0, 0], [1, 0], [2, -1], [3, -1]] as const) p.put(VC + dx + a, B - h + b, c)
            for (const [a, b] of [[-1, 3], [1, 2], [3, 1], [4, 0]] as const) p.put(VC + dx + a, B - h + b, c, 0.65)
            for (const [a, b] of [[-3, -1], [-2, -2], [-1, -2], [0, -2], [-1, -1], [0, -1]] as const) p.put(VC + dx + a, B - h + b, rgb('#fff1c4'), 0.7)
          }
        })
      },
      light: (p, night) => {
        for (const [dx, h, rx] of left) p.glow(VC + dx, B - h, rx * (night ? 2.2 : 1.7), rx * (night ? 1.9 : 1.5), HOT, night ? 0.24 : 0.12)
        if (night) left.forEach(([dx, h, rx], i) => {
          if (i % 2 === 0) p.life.push(motion('glow', VC + dx, B - h, rx * 3.6, rx * 3.2, '#ffb84a', { s: i * 3 + 2, z: 2 }))
        })
        if (left.length > 0) p.life.push(motion('twinkle', VC - 8, B - 46, 26, 26, hex(GOLD), { s: 3, z: 2 }))
      },
    },
    {
      x: 0,
      paint: (p) => {
        // Escombro al pie: cada vez más según se pica, con esquirlas de ámbar.
        const n = 4 + stage * 5
        for (let i = 0; i < n; i++) {
          const x = VC - 54 + ((i * 47) % 108)
          const s = 2 + ((i * 7) % 4)
          if (i % 4 === 1) poly(p, [[x - 2, B + 1], [x - 1, B - 2], [x + 1, B - 3], [x + 3, B - 1], [x + 3, B + 1]], AMBER, { l: 0.05 })
          else rock(p, x, B + 1, s * 1.5, s * 1.5, m.rock, i + 2, { facet: 3 })
        }
        plant(p, m, 6, B + 1, 13, 4)
        plant(p, m, VC + 61, B + 1, 10, 7)
        if (wet) {
          branchCoral(p, VC + 22, B + 1, 15, CORAL_O, TIP, 6)
          p.life.push(motion('bubbles', VC - 16, B - 58, 12, 56, '#dffbff', { s: 3 }))
        }
      },
    },
  ]
}

// ------------------------------------------------------------------ mirador

const D = SIDE_FORK.deck
const LC = ISLAND.fork.lookout / 2
const FOOT = LC + D.foot
const TOP = LC + D.top
const END = LC + D.end
/** Fila en la que pisan los de arriba. */
const DECK = Math.round(B + laneY(D.z) - D.h)
/** Peldaños de la escalera y alto de la baranda (92 cm). */
const STEPS = 5
const RAIL = 32
const SILL = DECK + 2
const stairY = (x: number): number => B + 1 - ((x - FOOT) / (TOP - FOOT)) * (B + 1 - DECK)

/** Nieve o sal que se posa en lo alto de lo que esté pintado entre `x0` y `x1`, por encima de `y1`. */
function settle(p: Stage, m: Mats, x0: number, x1: number, y1: number): void {
  if (!m.cap || (m.plant !== 'pine' && m.plant !== 'salt')) return
  for (let x = Math.round(x0); x <= x1; x++) for (let y = 4; y < y1; y++) if (p.has(x, y)) {
    if (p.noise(x, 5, 6, 12) > 0.34) p.rect(x, y - 1, 1, 2, tone(m.cap, 0.55))
    break
  }
}

/** Saurópodo de perfil para el tablón: cuello, lomo, cola y patas en cuatro trazos. */
function sauropod(p: Stage, x: number, y: number, c: ReturnType<typeof rgb>): void {
  for (const [a, b, w] of [[1, 0, 4], [0, 1, 5], [3, 2, 2], [4, 3, 2], [4, 4, 3], [5, 5, 3], [6, 6, 10], [6, 7, 13], [7, 8, 14], [8, 9, 17], [8, 10, 11], [20, 10, 6], [8, 11, 3], [12, 11, 2], [16, 11, 3], [8, 12, 2], [12, 12, 2], [16, 12, 2], [8, 13, 2], [16, 13, 2]] as const) p.rect(x + a, y + b, w, 1, c)
}

function lookoutParts(m: Mats): readonly Part[] {
  const wet = m.plant === 'reef'
  const beam: Ramp = wet ? STEEL : m.plant === 'salt' || m.plant === 'dry' ? OAK : PINE
  const kind = wet ? 'metal' as const : 'wood' as const
  const lines = !wet
  return [
    { x: 0, paint: (p) => tall(p, m, 158, B, 84, 6) },
    {
      x: 0,
      paint: (p) => {
        // Bajo la tarima: sombra, pies derechos con sus cruces y lo que se guarda a cubierto.
        p.area(TOP + 1, SILL + 5, END - 2, B + 1, (x, y) => mix(tone(m.soil, -0.95), tone(DARK, 0), clamp(0.75 - (y - SILL - 5) / 46 + (p.noise(x, y, 6, 3) - 0.5) * 0.2, 0.2, 0.85)))
        for (const x of [TOP + 4, LC + 20, END - 5] as const) post(p, x, SILL + 3, B + 2, 5, beam, { kind })
        for (const [a, b] of [[TOP + 6, LC + 18], [LC + 22, END - 7]] as const) {
          bar(p, a, SILL + 6, b, B - 1, 2, beam, { ink: 0.45, shadow: 0.1 })
          bar(p, b, SILL + 6, a, B - 1, 2, beam, { ink: 0.45, shadow: 0.1 })
        }
        crate(p, LC + 62, B + 1, 15, 12, wet ? DARK_STEEL : OAK, 3)
        crate(p, LC + 45, B + 1, 20, 17, wet ? HULL : PINE, 6)
        // Tablón con el animal de la zona, colgado de la viga.
        for (const x of [LC - 19, LC + 7] as const) p.rect(x, SILL + 5, 1, 4, tone(DARK_STEEL, 0.4))
        board(p, LC - 25, SILL + 8, 38, 19, HULL, CREAM)
        sauropod(p, LC - 20, SILL + 11, tone(CREAM, 0.75))
        // Baranda del fondo, con cuerda de lado a lado.
        for (const x of [TOP + 2, LC + 2, LC + 38, END - 3] as const) post(p, x, DECK - RAIL - 1, DECK, 3, beam, { kind, cap: true })
        bar(p, TOP, DECK - RAIL + 1, END, DECK - RAIL + 1, 2.4, beam)
        bar(p, TOP, DECK - RAIL * 0.48, END, DECK - RAIL * 0.48, 1.8, beam, { ink: 0.45, shadow: 0.1 })
        // Tarima: el canto de los tablones y la viga que la remata.
        p.begin()
        p.area(TOP - 4, DECK - 2, END + 3, SILL + 5, (x, y) => {
          if (y <= SILL) return tone(beam, 0.55 - (y - DECK) * 0.12 - ((x - TOP + 60) % 8 === 0 && lines ? 0.85 : 0) + (p.noise(x, y * 3, 4, 7) - 0.5) * 0.45)
          return tone(beam, y === SILL + 1 ? 0.3 : -0.35 - (y - SILL) * 0.08 + (p.noise(x * 0.4, y, 4, 9) - 0.5) * 0.3)
        })
        p.end({ ink: 0.6, shadow: 0.3 })
        // Escalera: dos zancas y cinco peldaños de veinte centímetros.
        for (const dy of [6, 3] as const) bar(p, FOOT + 1, B + dy - 4, TOP + 1, DECK + dy + 2, 3.4, beam)
        for (let i = 0; i < STEPS; i++) {
          const x = FOOT + ((i + 0.5) / STEPS) * (TOP - FOOT)
          const y = Math.round(stairY(x))
          p.begin()
          p.rect(x - 5, y - 1, 11, 2, tone(beam, 0.6))
          p.rect(x - 5, y + 1, 11, 1, tone(beam, -0.2))
          p.rect(x + 4, y + 2, 2, 4, tone(beam, -0.65))
          p.end({ ink: 0.55, shadow: 0.2 })
        }
        // Pasamanos del fondo de la escalera.
        post(p, FOOT + 3, B - RAIL + 1, B + 1, 3, beam, { kind, cap: true })
        bar(p, FOOT + 3, B - RAIL + 2, TOP + 2, DECK - RAIL + 2, 2.2, beam)
        // Anteojo de latón en su pie, a la altura de los ojos.
        for (const s of [-1, 0, 1] as const) p.line(LC + 39, DECK - 40, LC + 39 + s * 8, DECK - 1, 1, tone(DARK_STEEL, 0.2 - s * 0.4))
        poly(p, [[LC + 26, DECK - 45], [LC + 40, DECK - 48], [LC + 52, DECK - 52], [LC + 53, DECK - 46], [LC + 41, DECK - 43], [LC + 27, DECK - 41]], BRASS)
        p.rect(LC + 52, DECK - 52, 2, 7, tone(GLASS, 0.7))
        p.rect(LC + 24, DECK - 45, 3, 4, tone(DARK_STEEL, 0.1))
        ball(p, LC + 39, DECK - 42, 2.4, 2.4, DARK_STEEL)
        // Asta con su banderín, en la esquina de levante.
        post(p, END - 1, DECK - 74, DECK, 2, STEEL)
        ball(p, END - 1, DECK - 75, 1.8, 1.8, BRASS)
        p.life.push(motion('flag', END + 1, DECK - 73, 25, 15, hex(AMBER[4]), { c2: hex(AMBER[2]), s: 2 }))
        settle(p, m, FOOT, END, DECK - 6)
      },
      light: (p, night) => {
        const x = TOP + 2
        p.rect(x - 1, DECK - RAIL - 8, 4, 5, night ? rgb('#fff0b0') : tone(GLASS, 0.4))
        p.rect(x - 2, DECK - RAIL - 9, 6, 1, tone(DARK_STEEL, 0.3))
        if (!night) return
        p.glow(x, DECK - RAIL - 5, 34, 30, rgb('#ffdc90'), 0.5)
        p.life.push(motion('glow', x, DECK - RAIL - 5, 58, 46, wet ? '#9feeff' : '#ffd888', { s: 4, z: 2 }))
      },
    },
    {
      x: 0,
      paint: (p) => {
        plant(p, m, END + 6, B + 1, 14, 5)
        plant(p, m, TOP + 12, B + 1, 9, 8)
        plant(p, m, LC + 32, B + 1, 8, 4)
        if (wet) {
          fanCoral(p, END - 8, B + 1, 15, PURPLE, 4)
          p.life.push(motion('fish', 20, 34, 130, 30, '#ffb03a', { c2: '#fff4d8', s: 4, z: 0 }), motion('bubbles', LC + 58, B - 26, 10, 74, '#dffbff', { s: 6 }))
        }
      },
    },
  ]
}

/** Baranda de este lado: va por delante de quien esté arriba, así que se dibuja aparte. */
function railParts(m: Mats): readonly Part[] {
  const wet = m.plant === 'reef'
  const beam: Ramp = wet ? STEEL : m.plant === 'salt' || m.plant === 'dry' ? OAK : PINE
  const kind = wet ? 'metal' as const : 'wood' as const
  return [{
    x: 0,
    paint: (p) => {
      for (const x of [TOP - 1, LC + 20, END] as const) post(p, x, SILL - RAIL, SILL + 3, 3, beam, { kind, cap: true })
      bar(p, TOP - 2, SILL - RAIL + 2, END + 1, SILL - RAIL + 2, 2.2, beam)
      bar(p, TOP - 2, SILL - RAIL * 0.46, END + 1, SILL - RAIL * 0.46, 1.8, beam, { ink: 0.45, shadow: 0.1 })
      post(p, FOOT, B + 3 - RAIL, B + 3, 3, beam, { kind, cap: true })
      bar(p, FOOT, B + 5 - RAIL, TOP - 1, SILL - RAIL + 2, 2.2, beam)
      settle(p, m, FOOT, END, SILL - 6)
    },
  }]
}

export type ForkArt = 'vein' | 'vein1' | 'vein2' | 'vein3' | 'lookout0' | 'rail'
export const FORK_ART: Readonly<Record<ForkArt, { readonly span: number; parts(m: Mats): readonly Part[] }>> = {
  vein: { span: ISLAND.fork.vein, parts: (m) => veinParts(m, 0) },
  vein1: { span: ISLAND.fork.vein, parts: (m) => veinParts(m, 1) },
  vein2: { span: ISLAND.fork.vein, parts: (m) => veinParts(m, 2) },
  vein3: { span: ISLAND.fork.vein, parts: (m) => veinParts(m, 3) },
  lookout0: { span: ISLAND.fork.lookout, parts: lookoutParts },
  rail: { span: ISLAND.fork.lookout, parts: railParts },
}
