import { isSea, type PlayableBiomeId } from '../../game/world/biomes'
import { ISLAND } from '../../game/config'
import { AMBER, ball, bar, barrel, board, cable, crate, DARK_STEEL, GLASS, LIT, OAK, pane, PINE, poly, post, rail, roof, RUST, STEEL, truss, wall, WHITE } from '../art/build'
import { branchCoral, fanCoral, kelp } from '../art/flora'
import { crystals } from '../art/geo'
import { limb, mass, rock } from '../art/nature'
import { hex, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { emblem } from '../Crest'
import { B, CORAL_O, DARK, lantern, PINK, plant, PURPLE, tall, TIP, type Mats } from '../destinations/kit'
import type { Part, Stage } from '../destinations/Stage'
import { motion } from '../Motion'

/**
 * Los sitios fijos de cada isla que no son parajes ni guaridas. El embarcadero es por donde se llega: en tierra, una
 * lancha de seis metros amarrada a un muelle de madera; en la Laguna, su quilla vista desde el fondo, con la cadena, la
 * cesta y la cuna del submarino; en la Sima, un montacargas. El helipuerto es de donde se sube al cielo. Todo a la escala
 * del equipo (35 px por metro).
 */
export type SiteKind = 'harbor' | 'mine' | 'pad' | 'cargo'
export interface Site {
  readonly span: number
  parts(m: Mats, biome: PlayableBiomeId): readonly Part[]
}

const HULL = ramp('#2f7f78', 1, '#10223c', '#dffbf0')
const CREAM = ramp('#ece3cd', 0.95, '#6a6a8e', '#ffffff')
const KEEL = ramp('#a8492f', 1, '#30162a', '#ffc9a0')
const RUBBER = ramp('#3a3a44', 0.9, '#12121e', '#a8b0c0')
const CLOTH = ramp('#b99a5e', 0.95, '#4a3440', '#fff0c8')
const ROPE = rgb('#d8bd86')
const ICE = ramp('#cfe6f5', 0.9, '#5a86b8', '#ffffff')
/** El mar de cada costa. */
const SEA = ramp('#3f9cb4', 0.9, '#174a6e', '#eefcff')
const SEAS: Readonly<Partial<Record<PlayableBiomeId, Ramp>>> = {
  tar_marsh: ramp('#5c7a5e', 0.9, '#1f3638', '#e6f4c8'),
  frost_plateau: ramp('#4f86b0', 0.95, '#1a3a68', '#f2fbff'),
  ash_peaks: ramp('#5d7486', 0.9, '#232a46', '#ffe0c8'),
  ochre_dunes: ramp('#3fb0b0', 0.95, '#125a72', '#f4fff0'),
  mirror_salt: ramp('#8fb8d8', 0.9, '#4a6a9e', '#ffffff'),
  permian_basin: ramp('#4a9aa0', 0.9, '#1c4462', '#fff0dc'),
  golden_grove: ramp('#5f93a8', 0.9, '#24466a', '#fff2d0'),
}

/** Aro de neumático que hace de defensa. */
function tyre(p: Stage, x: number, y: number, r: number): void {
  p.begin()
  p.area(x - r - 1, y - r - 1, x + r + 2, y + r + 2, (px, py) => {
    const d = Math.hypot(px - x, py - y) / r
    return d > 1 || d < 0.42 ? null : tone(RUBBER, 0.35 - (py - y) * 0.06 - (px - x) * 0.03)
  })
  p.end({ ink: 0.5, shadow: 0.15 })
}

/** Cadena de `n` eslabones entre dos puntos. */
function chain(p: Stage, x0: number, y0: number, x1: number, y1: number, n: number, sag: number): void {
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const x = x0 + (x1 - x0) * t
    const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag
    if (i % 2) p.rect(x - 1, y - 1, 2, 3, tone(STEEL, 0.25))
    else for (const [a, b] of [[0, -2], [-1, -1], [1, -1], [-1, 0], [1, 0], [0, 1]] as const) p.put(x + a, y + b, tone(STEEL, b < 0 ? 0.55 : -0.4))
  }
}

// ---------------------------------------------------------------- en tierra

const WATER_Y = B - 21
/** Línea de flotación de la lancha. */
const FLOAT = B - 8

function bay(p: Stage, m: Mats, sea: Ramp): void {
  tall(p, m, 14, B, 92, 5)
  // El agua entra hasta el borde del camino: más clara a lo lejos, con las olas tendidas.
  p.begin()
  p.area(10, WATER_Y, 322, B + 1, (x, y) => {
    const edge = Math.min(x - 10, 322 - x)
    if (y < WATER_Y + Math.max(0, 9 - edge * 0.55)) return null
    const v = (y - WATER_Y) / 22
    const swell = Math.sin(y * 1.9 + p.noise(x * 0.35, y, 9, 4) * 7)
    return tone(sea, 0.75 - v * 0.95 + (swell > 0.72 ? 0.65 : swell < -0.8 ? -0.35 : 0) + (p.noise(x * 0.4, y * 2.6, 6, 8) - 0.5) * 0.7)
  })
  p.end({ ink: 0.25, shadow: 0 })
}

function launch(p: Stage, m: Mats, cold: boolean): void {
  // Sombra sobre el agua.
  p.area(108, FLOAT - 1, 300, FLOAT + 6, (x, y) => (Math.hypot((x - 204) / 96, (y - FLOAT) / 6) < 1 ? tone(DARK, -0.1) : null))
  const deck = (x: number): number => B - 33 - Math.pow(Math.max(0, (x - 150) / 150), 2.1) * 15 - Math.max(0, 128 - x) * 0.09
  // Interior de la borda de babor, que asoma por detrás.
  poly(p, [[108, deck(108) - 5], [160, deck(160) - 5], [230, deck(230) - 5], [303, deck(300) - 4], [298, deck(298) + 6], [108, deck(108) + 6]], (x, y) => tone(HULL, -0.75 + (y - deck(x)) * 0.05))
  // Cabina: 1,9 m por dentro, con el puente abierto detrás.
  wall(p, 158, B - 87, 216, B - 34, 'panel', CREAM, { size: 15, seed: 4, end: { ink: 0.55, shadow: 0.25 }, cut: (x, y) => x < 205 + (y - B + 87) * 0.3 })
  pane(p, 164, B - 79, 15, 14, { frame: HULL, glass: GLASS, sill: false })
  pane(p, 185, B - 79, 14, 14, { frame: HULL, glass: GLASS, sill: false })
  p.rect(158, B - 59, 56, 2, tone(AMBER, 0.45))
  p.rect(158, B - 57, 57, 1, tone(HULL, 0.1))
  roof(p, 148, 214, B - 93, B - 87, 3, 'metal', HULL, { seed: 3, ...(cold && m.cap ? { cap: m.cap, capAmount: 0.7 } : {}) })
  // Toldilla de popa sobre dos pies.
  for (const x of [114, 151] as const) post(p, x, B - 82, B - 34, 2, STEEL)
  poly(p, [[108, B - 82], [156, B - 87], [157, B - 82], [109, B - 77]], (x, y) => tone(CLOTH, 0.45 - (y - B + 86) * 0.1 + ((x >> 3) & 1 ? 0.2 : -0.1)))
  // Palo con radar, luz de tope y antena.
  post(p, 184, B - 115, B - 93, 3, STEEL)
  bar(p, 174, B - 104, 195, B - 104, 4, WHITE)
  p.rect(182, B - 117, 5, 3, tone(LIT, 0.5))
  p.line(170, B - 93, 163, B - 116, 1, tone(DARK_STEEL, 0.3))
  // Salvavidas en el costado de la cabina.
  p.begin()
  p.area(193, B - 56, 208, B - 41, (x, y) => {
    const d = Math.hypot(x - 200, y - B + 49)
    if (d > 6.6 || d < 3.2) return null
    const a = Math.floor(((Math.atan2(y - B + 49, x - 200) + Math.PI) / (Math.PI / 2)) * 1) % 2
    return tone(a ? ramp('#d9532f') : WHITE, 0.4 - (y - B + 49) * 0.05)
  })
  p.end({ ink: 0.45, shadow: 0.2 })
  // Carga trincada en proa: cajas bajo lona, y el cabrestante del ancla.
  crate(p, 238, deck(238) + 1, 24, 19, PINE, 3)
  poly(p, [[222, deck(224) - 13], [234, deck(224) - 24], [256, deck(240) - 21], [261, deck(255) - 2], [222, deck(224) + 1]], (x, y) => tone(CLOTH, 0.35 - (x - 240) * 0.022 + p.relief(x, y, 7, 6) * 1.1 - (y - B + 60) * 0.012))
  for (const x of [231, 247] as const) p.line(x, deck(x) - 22, x + 1, deck(x), 1, ROPE)
  ball(p, 275, deck(275) - 3, 5, 4.5, DARK_STEEL)
  // Casco: traca clara, costado verde con la franja ámbar y la obra viva a ras de agua.
  poly(p, [[104, deck(104)], [130, deck(130)], [160, deck(160)], [200, deck(200)], [240, deck(240)], [272, deck(272)], [306, deck(300) - 3], [292, B - 26], [277, FLOAT + 1], [112, FLOAT + 1], [106, B - 17]], (x, y) => {
    const d = y - deck(x)
    const l = 0.3 - (x - 200) * 0.0022 - d * 0.021 + (p.noise(x * 0.5, y, 7, 2) - 0.5) * 0.22
    if (y > FLOAT - 4) return tone(KEEL, l + 0.15)
    if (y > FLOAT - 6) return tone(CREAM, 0.5)
    if (d < 2) return tone(OAK, 0.55)
    if (d < 7) return tone(CREAM, l + 0.4 - (d > 6 ? 0.55 : 0))
    if (d >= 10 && d < 12) return tone(AMBER, l + 0.5)
    return tone(HULL, l + (Math.round(d) % 6 === 0 ? -0.3 : 0))
  }, { end: { ink: 0.62, shadow: 0.2 } })
  emblem(p, 262, B - 31, 6)
  // Barandilla de proa.
  for (const [x, h] of [[222, 13], [250, 14], [276, 14], [299, 13]] as const) p.line(x, deck(x), x + 1, deck(x) - h, 1, tone(STEEL, 0.35))
  for (const h of [13, 7] as const) for (let x = 222; x < 300; x++) p.put(x, deck(x) - h, tone(STEEL, h === 13 ? 0.75 : 0.1))
  // Fueraborda de popa.
  p.begin()
  p.area(95, B - 43, 108, B - 25, (x, y) => (Math.pow(Math.abs(x - 101.5) / 6.4, 3) + Math.pow(Math.abs(y - B + 34) / 9, 3) > 1 ? null : tone(DARK_STEEL, 0.5 - (y - B + 43) * 0.05 - (y > B - 31 && y < B - 28 ? -0.6 : 0))))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.rect(99, B - 26, 4, 20, tone(DARK_STEEL, 0))
  p.rect(99, B - 26, 1, 20, tone(DARK_STEEL, 0.6))
  for (const [x, y] of [[126, 17], [172, 16], [224, 17]] as const) {
    p.line(x, deck(x), x, B - y - 5, 1, ROPE)
    tyre(p, x, B - y, 6)
  }
}

function jetty(p: Stage, m: Mats, frozen: boolean): void {
  const r = PINE
  // Pilotes de atrás, largueros y el tablero.
  for (const x of [34, 66, 98] as const) post(p, x, B - 30, B - 8, 5, OAK, { kind: 'wood' })
  p.begin()
  p.area(14, B - 17, 118, B - 10, (x, y) => {
    const k = Math.floor((x - 14) / 7)
    const j = (x - 14) % 7
    if (y < B - 16 && p.noise(k * 9, 0, 1, 5) > 0.7) return null
    return tone(r, (y < B - 14 ? 0.65 : -0.35) + (j === 0 ? -0.8 : 0) + (p.noise(x * 2, y, 3, k) - 0.5) * 0.5)
  })
  p.end({ ink: 0.55, shadow: 0.35 })
  p.rect(14, B - 10, 104, 3, tone(OAK, -0.6))
  // Pasarela hasta la lancha, con su barandilla de cabo.
  poly(p, [[96, B - 17], [128, B - 33], [131, B - 30], [101, B - 14]], (x) => tone(PINE, (x % 5 === 0 ? -0.5 : 0.55)))
  for (const [x, top, base] of [[24, 38, 3], [58, 36, 2], [110, 40, 1]] as const) {
    post(p, x, B - top, B + 1 - base, 7, OAK, { kind: 'wood', cap: true })
    for (let k = 0; k < 3; k++) p.rect(x - 4, B - top + 8 + k * 2, 9, 2, k % 2 ? ROPE : tone(CLOTH, -0.1))
    if (frozen && m.cap) p.rect(x - 4, B - top - 2, 9, 2, tone(m.cap, 0.6))
  }
  cable(p, 28, B - 30, 55, B - 29, 7, ROPE)
  cable(p, 114, B - 33, 126, B - 37, 5, ROPE)
  // Cabo de proa, desde el poste hasta el cabrestante, por debajo de la borda.
  cable(p.part(null, 1.6, 2.2), 113, B - 30, 118, B - 22, 4, ROPE)
  // Mercancía en el muelle.
  crate(p, 41, B - 17, 21, 17, PINE, 5)
  crate(p, 45, B - 34, 15, 12, OAK, 8)
  barrel(p, 75, B - 16, 13, 20, ramp('#3f8f86'), { hoops: STEEL })
  barrel(p, 87, B - 15, 12, 18, RUST, { hoops: STEEL })
  // Rollo de cabo y bichero.
  for (const [w, h] of [[8, 0], [7, 2], [6, 4]] as const) p.rect(92 - w / 2 + 12, B - 18 - h, w, 2, h % 4 ? ROPE : tone(CLOTH, -0.2))
  limb(p, [[70, B - 17], [64, B - 58]], 1.8, 1.8, PINE, 3)
  // Farola del muelle, y tablón con el ancla.
  post(p, 18, B - 82, B - 12, 3, DARK_STEEL)
  bar(p, 18, B - 80, 30, B - 80, 2, DARK_STEEL)
  p.rect(26, B - 79, 9, 2, tone(DARK_STEEL, 0.4))
  p.rect(27, B - 77, 7, 7, rgb('#fff0b0'))
  p.rect(26, B - 70, 9, 2, tone(DARK_STEEL, -0.2))
  board(p, 3, B - 62, 26, 22, HULL, CREAM)
  for (const [x, y, w, h] of [[15, 57, 2, 12], [12, 54, 8, 2], [10, 48, 2, 4], [20, 48, 2, 4], [11, 46, 10, 2]] as const) p.rect(x, B - y, w, h, tone(CREAM, 0.7))
}

function shore(p: Stage, m: Mats, frozen: boolean): void {
  // Playa de los dos extremos: el agua se mete bajo la arena.
  mass(p, 0, 58, (x) => B + 1 - Math.max(0, 9 - Math.pow(x / 24, 2) * 3), B + 1, m.soil, { relief: 7, seed: 4, end: { ink: 0.3, shadow: 0.1 } })
  mass(p, 286, 330, (x) => B + 1 - Math.max(0, 11 - Math.pow((330 - x) / 21, 2) * 4), B + 1, m.soil, { relief: 7, seed: 9, end: { ink: 0.3, shadow: 0.1 } })
  for (const [x, r, h] of [[312, 17, 27], [327, 11, 16], [296, 8, 8], [6, 9, 10]] as const) rock(p, x, B + 2, r, h, m.rock, x, { cap: m.cap, facet: 8 })
  // Boya de amarre.
  p.begin()
  p.area(301, B - 17, 311, B - 6, (x, y) => (Math.hypot(x - 306, (y - B + 11) * 0.95) > 5 ? null : tone(y < B - 11 ? AMBER : WHITE, 0.4 - (x - 306) * 0.09)))
  p.end({ ink: 0.5, shadow: 0 })
  if (frozen) for (const [x, y, w] of [[134, 5, 26], [228, 4, 34], [276, 13, 20]] as const) {
    p.begin()
    p.area(x - w / 2, B - y - 3, x + w / 2, B - y + 3, (px, py) => (Math.abs(px - x) > w / 2 - Math.abs(py - B + y) * 1.6 ? null : tone(ICE, py < B - y ? 0.7 : -0.35)))
    p.end({ ink: 0.3, shadow: 0 })
  }
  plant(p, m, 320, B + 1, 17, 12)
  plant(p, m, 5, B + 1, 14, 5)
}

function port(m: Mats, biome: PlayableBiomeId): readonly Part[] {
  const sea = SEAS[biome] ?? SEA
  const frozen = m.plant === 'pine'
  return [
    { x: 0, paint: (p) => bay(p, m, sea) },
    { x: 0, paint: (p) => launch(p, m, frozen) },
    {
      x: 0,
      paint: (p) => {
        jetty(p, m, frozen)
        shore(p, m, frozen)
        const pale = hex(sea[6])
        p.life.push(
          motion('glint', 130, WATER_Y + 3, 180, 17, pale, { s: 4 }), motion('foam', 116, FLOAT + 2, 172, 2, '#ffffff', { s: 3, z: 1 }), motion('foam', 40, B - 2, 250, 2, pale, { s: 8, z: 1 }),
          motion('crest', 185, B - 115, 1, 11, '#ffffff', { s: 2 }),
        )
        if (m.plant !== 'ash') p.life.push(motion('bird', 60, 6, 220, 26, '#ffffff', { c2: '#5a6a7e', s: 6, z: 2 }))
      },
      light: (p, night) => {
        p.glow(30, B - 73, night ? 40 : 14, night ? 34 : 12, rgb('#ffe08a'), night ? 0.42 : 0.2)
        if (!night) return
        p.glow(184, B - 115, 12, 10, rgb('#ffe9b0'), 0.5)
        p.glow(181, B - 72, 34, 16, rgb('#ffc860'), 0.35)
        p.life.push(motion('glow', 30, B - 73, 60, 50, '#ffcf6a', { s: 3, z: 2 }))
      },
    },
  ]
}

// ---------------------------------------------------------------- bajo el agua

function mooring(m: Mats): readonly Part[] {
  return [{
    x: 0,
    paint: (p) => {
      tall(p, m, 18, B, 88, 3)
      tall(p, m, 312, B, 94, 8)
      mass(p, 2, 328, (x) => B + 1 - 8 * (1 - Math.pow((x - 165) / 163, 2)) + (p.noise(x, 0, 12, 5) - 0.5) * 2.4, B + 1, m.soil, { relief: 9, seed: 6, end: { ink: 0.4, shadow: 0.2 } })
      // La lancha, vista desde abajo: quilla, pala del timón y hélice bajo el espejo del agua.
      poly(p, [[74, 0], [296, 0], [286, 6], [262, 12], [120, 15], [92, 12], [78, 5]], (x, y) => tone(y < 3 ? HULL : KEEL, 0.05 - y * 0.05 + (x % 34 === 0 ? -0.5 : 0) + (p.noise(x * 0.5, y, 6, 3) - 0.5) * 0.4))
      poly(p, [[128, 13], [246, 11], [238, 18], [134, 20]], (x, y) => tone(KEEL, -0.35 - (y - 13) * 0.06 + (p.noise(x, y, 5, 8) - 0.5) * 0.3))
      p.rect(97, 11, 5, 12, tone(DARK_STEEL, 0.1))
      for (const [y, w] of [[20, 2], [23, 3], [26, 2]] as const) p.rect(88, y, 10, w, tone(AMBER, y === 23 ? 0.1 : 0.55))
      // Escalera de buceo y cabo guía con sus testigos.
      for (const x of [262, 276] as const) p.line(x, 8, x, 62, 1, tone(STEEL, 0.5))
      for (let y = 14; y < 62; y += 8) p.rect(262, y, 15, 2, tone(STEEL, 0.25))
      p.line(300, 0, 306, B - 5, 1, ROPE)
      for (let k = 0; k < 4; k++) p.rect(300 + k * 1.6, 18 + k * 24, 3, 4, tone(LIT, 0.6))
      // Cadena hasta el muerto de hormigón, con el ancla apoyada.
      chain(p, 214, 14, 182, B - 21, 32, 6)
      crate(p, 178, B - 1, 32, 21, ramp('#9a978f', 0.95, '#2c2c48', '#fffaf0'), 2)
      ball(p, 178, B - 22, 4, 3, STEEL)
      bar(p, 208, B - 24, 219, B - 5, 3, STEEL)
      limb(p, [[208, B - 5], [213, B - 1], [221, B - 2], [227, B - 9]], 3, 2.4, STEEL, 3, { bark: 0 })
      // Cesta de provisiones, a medio bajar.
      const net = p.part(null, 3.4, 0.6)
      net.line(138, 18, 138, 48, 1, tone(DARK_STEEL, 0.5))
      net.line(138, 48, 122, 58, 1, ROPE)
      net.line(138, 48, 154, 58, 1, ROPE)
      crate(net, 138, 82, 28, 18, PINE, 4)
      crate(net, 133, 65, 13, 9, HULL, 6)
      net.begin()
      net.area(121, 58, 156, 86, (x, y) => ((x + y) % 7 === 0 || (x - y + 70) % 7 === 0 || y > 83 ? tone(STEEL, y > 83 ? -0.2 : 0.35) : null))
      net.end({ ink: 0.3, shadow: 0 })
      // Cuna del submarino: dos horquillas almohadilladas y su baliza.
      for (const x of [42, 96] as const) {
        poly(p, [[x - 14, B - 30], [x - 9, B - 32], [x - 3, B - 17], [x + 3, B - 17], [x + 9, B - 32], [x + 14, B - 30], [x + 6, B - 8], [x + 11, B + 1], [x - 11, B + 1], [x - 6, B - 8]], DARK_STEEL, { l: 0.15 })
        for (const s of [-1, 1] as const) p.line(x + s * 11, B - 31, x + s * 5, B - 18, 3, tone(RUBBER, 0.25))
      }
      bar(p, 42, B - 8, 96, B - 8, 3, STEEL)
      post(p, 69, B - 50, B - 7, 3, STEEL)
      p.rect(66, B - 57, 7, 7, rgb('#bff6ff'))
      emblem(p, 69, B - 25, 7)
      crate(p, 246, B + 1, 24, 18, PINE, 9)
      barrel(p, 270, B + 1, 14, 22, HULL, { hoops: STEEL })
      branchCoral(p, 24, B + 1, 20, CORAL_O, TIP, 4)
      fanCoral(p, 292, B, 18, PURPLE, 7)
      branchCoral(p, 160, B + 1, 13, PINK, TIP, 9)
      for (const [x, h] of [[8, 58], [320, 50]] as const) kelp(p.front, x, B + 1, h, m.leaf, x)
      plant(p, m, 228, B + 1, 12, 6)
      p.life.push(
        motion('beam', 90, 0, 170, 96, '#dffcff', { s: 3 }), motion('bubbles', 262, B - 30, 30, 80, '#ecfff8', { s: 4 }), motion('bubbles', 90, 60, 18, 36, '#ecfff8', { s: 9 }),
        motion('fish', 20, 34, 230, 46, '#ffb03a', { c2: '#fff4d8', s: 5, z: 2 }), motion('glint', 60, 0, 250, 7, '#e8ffff', { s: 6 }),
      )
    },
    light: (p, night) => {
      p.glow(69, B - 54, night ? 40 : 18, night ? 32 : 14, rgb('#9feeff'), night ? 0.5 : 0.25)
      for (let k = 0; k < 4; k++) p.glow(302 + k * 1.6, 20 + k * 24, night ? 14 : 7, night ? 12 : 6, rgb('#ffe08a'), night ? 0.5 : 0.25)
      p.life.push(motion('glow', 69, B - 54, 44, 38, '#8fe8ff', { s: 2, z: 2 }))
    },
  }]
}

// ---------------------------------------------------------------- bajo tierra

function hoist(m: Mats): readonly Part[] {
  return [{
    x: 0,
    paint: (p) => {
      tall(p, m, 18, B, 84, 3)
      tall(p, m, 316, B, 70, 9)
      mass(p, 2, 328, (x) => B + 1 - 7 * (1 - Math.pow((x - 165) / 163, 2)) + (p.noise(x, 0, 11, 5) - 0.5) * 2.4, B + 1, m.soil, { relief: 9, seed: 6, moss: m.turf, end: { ink: 0.45, shadow: 0.2 } })
      rock(p, 52, B + 1, 34, 52, m.rock, 5, { facet: 11 })
      rock(p, 284, B + 1, 36, 60, m.rock, 9, { facet: 12 })
      crystals(p, 34, B + 1, 30, m.leaf, 4, 5)
      // Losa y torre de guías: suben hasta la boca de la sima.
      wall(p, 104, B - 7, 240, B + 1, 'concrete', ramp('#8a8792', 0.95, '#241f3c', '#fff6f0'), { seed: 3 })
      truss(p, 118, 0, 118, B - 7, 9, 9, STEEL, 12)
      truss(p, 226, 0, 226, B - 7, 9, 9, STEEL, 12)
      for (const y of [4, 30] as const) bar(p, 116, y, 228, y, 3, DARK_STEEL)
      // Cables y contrapeso.
      for (const x of [166, 172, 178] as const) p.line(x, 0, x, B - 92, 1, tone(DARK_STEEL, 0.5))
      p.line(140, 0, 140, 34, 1, tone(DARK_STEEL, 0.4))
      crate(p, 140, 58, 14, 24, DARK_STEEL, 7)
      // Jaula de 2,4 m con la reja abierta, luz dentro y la carga lista.
      wall(p, 132, B - 88, 212, B - 9, 'sheet', ramp('#4a4760', 0.95, '#17142e', '#d8d0f0'), { size: 5, seed: 2, l: -0.45 })
      p.rect(166, B - 85, 12, 3, rgb('#fff2c0'))
      crate(p, 194, B - 9, 26, 21, PINE, 4)
      crate(p, 198, B - 30, 17, 13, HULL, 6)
      barrel(p, 172, B - 9, 14, 24, RUST, { hoops: STEEL })
      p.begin()
      for (const x of [130, 212] as const) p.rect(x, B - 90, 4, 82, tone(AMBER, x === 130 ? 0.3 : -0.1))
      p.rect(130, B - 92, 86, 5, tone(AMBER, 0.4))
      p.rect(130, B - 11, 86, 4, tone(AMBER, -0.2))
      p.end({ ink: 0.55, shadow: 0.3 })
      for (let x = 134; x < 216; x += 10) for (let k = 0; k < 5; k++) p.put(x + k, B - 11 + (k % 4), tone(DARK, 0))
      // Reja plegada a un lado y barandilla de seguridad.
      for (let k = 0; k < 4; k++) p.line(135 + k * 4, B - 86, 135 + k * 4 + (k % 2 ? -3 : 3), B - 12, 1, tone(STEEL, 0.25))
      rail(p, 76, 116, B - 34, 34, STEEL, 13)
      rail(p, 232, 262, B - 34, 34, STEEL, 13)
      // Cuadro de mandos con sus pilotos.
      board(p, 236, B - 62, 20, 26, DARK_STEEL, STEEL)
      post(p, 246, B - 36, B, 4, STEEL)
      for (const [x, y, c] of [[240, 57, AMBER], [246, 57, HULL], [240, 50, LIT], [246, 50, KEEL]] as const) p.rect(x, B - y, 4, 4, tone(c, 0.7))
      p.line(256, B - 58, 270, B - 40, 1, tone(DARK, 0.2))
      emblem(p, 173, B - 65, 8)
      lantern(p, 92, B - 4)
      crate(p, 66, B, 26, 20, PINE, 11)
      crystals(p, 312, B + 1, 24, m.leaf, 8, 4)
      plant(p, m, 12, B + 1, 16, 4)
      plant(p, m, 324, B + 1, 14, 7)
      p.life.push(motion('sparkle', 20, B - 30, 40, 28, '#bff4ff', { s: 3 }))
    },
    light: (p, night) => {
      p.glow(172, B - 70, night ? 60 : 44, night ? 50 : 38, rgb('#ffdc8a'), night ? 0.42 : 0.3)
      p.glow(92, B - 11, 22, 18, rgb('#ffd27a'), 0.35)
      p.life.push(motion('glow', 172, B - 78, 90, 60, '#ffcf6a', { s: 5, z: 1 }), motion('glow', 92, B - 10, 34, 28, '#ffc45a', { s: 12, z: 2 }))
    },
  }]
}

// ---------------------------------------------------------------- la bocamina

const TIMBER = ramp('#9a6c42', 1, '#2a1826', '#ffe6b8')
/** Centro del pozo. */
const PIT = ISLAND.mine.w / 2

/** Castillete de madera de 3 m sobre el pozo: dos caballetes, riostras, tornapunta hacia la caseta y tejadillo para la polea. */
function headframe(p: Stage, wet: boolean): void {
  const r = wet ? STEEL : TIMBER
  const kind = wet ? 'metal' : 'wood'
  // Tornapuntas de atrás.
  bar(p, PIT + 30, B - 100, PIT + 96, B, 5, r)
  bar(p, PIT + 18, B - 100, PIT + 80, B, 4, r)
  for (const t of [0.35, 0.7] as const) bar(p, PIT + 30 + 66 * t, B - 100 + 100 * t, PIT + 18 + 62 * t, B - 100 + 100 * t, 2, r)
  for (const s of [-1, 1] as const) {
    // Las patas dejan paso a la jaula y abren un poco hacia abajo.
    bar(p, PIT + s * 63, B - 98, PIT + s * 67, B + 1, 8, r)
    p.begin()
    p.rect(PIT + s * 67 - 8, B - 5, 17, 6, tone(ramp('#aaa79f', 0.95, '#2c2c48', '#fffaf0'), 0))
    p.rect(PIT + s * 67 - 8, B - 5, 17, 1, tone(WHITE, 0.4))
    p.end({ ink: 0.55, shadow: 0.2 })
    bar(p, PIT + s * 62, B - 72, PIT + s * 38, B - 95, 4, r)
    for (const y of [30, 66] as const) p.rect(PIT + s * 65 - 5, B - y, 11, 3, tone(DARK_STEEL, 0.15))
  }
  // Puente de arriba, con barandilla y el eje de la polea.
  bar(p, PIT - 72, B - 97, PIT + 72, B - 97, 7, r)
  bar(p, PIT - 22, B - 104, PIT + 22, B - 104, 4, DARK_STEEL)
  for (const s of [-1, 1] as const) post(p, PIT + s * 20, B - 114, B - 97, 4, r, { kind })
  rail(p, PIT - 68, PIT - 28, B - 100, 11, wet ? STEEL : PINE, 10)
  rail(p, PIT + 28, PIT + 66, B - 100, 11, wet ? STEEL : PINE, 10)
}

/** Vagoneta aparcada sobre su vía, y el montón de lo que se ha ido sacando. */
function dump(p: Stage, m: Mats): void {
  mass(p, 0, 62, (x) => B + 1 - 34 * Math.pow(Math.max(0, Math.sin(((x + 14) / 80) * Math.PI)), 0.8) - (p.noise(x, 0, 6, 3) - 0.5) * 5, B + 1, m.rock, { relief: 6, seed: 12, end: { ink: 0.5, shadow: 0.2 } })
  for (const [x, y, c] of [[16, 26, AMBER], [33, 29, ramp('#8fd0ff')], [44, 17, AMBER], [25, 13, ramp('#c08af0')]] as const) ball(p, x, B - y, 2.4, 2, c, { gloss: 1 })
  for (const [x, r, h] of [[54, 9, 11], [8, 10, 14]] as const) rock(p, x, B + 1, r, h, m.rock, x, { cap: m.cap, facet: 6 })
  limb(p, [[42, B - 22], [50, B - 56]], 1.8, 1.8, PINE, 3)
  poly(p, [[40, B - 24], [46, B - 22], [44, B - 10], [38, B - 13]], STEEL)
}

/** Caseta del torno: tablas, ventana encendida, chimenea y el cartel del pico. */
function engineHouse(p: Stage, m: Mats, frozen: boolean): void {
  const x0 = 214
  const x1 = 266
  wall(p, x0, B - 58, x1, B + 1, 'plank', OAK, { seed: 5, size: 5, eave: 5, dirt: 0.6 })
  post(p, x1 - 11, B - 91, B - 66, 7, DARK_STEEL, { bands: 7, cap: true })
  roof(p, x0 - 7, x1 + 6, B - 78, B - 57, 9, 'metal', RUST, { seed: 8, ...(frozen && m.cap ? { cap: m.cap, capAmount: 0.7 } : {}) })
  pane(p, x0 + 7, B - 46, 16, 14, { frame: CREAM, lit: true })
  p.begin()
  p.rect(x0 + 29, B - 45, 18, 46, tone(ramp('#2f7f78', 1, '#10223c', '#dffbf0'), -0.1))
  for (let x = 0; x < 18; x += 6) p.rect(x0 + 29 + x, B - 45, 1, 46, tone(HULL, -0.7))
  p.rect(x0 + 29, B - 45, 18, 2, tone(HULL, 0.6))
  p.rect(x0 + 43, B - 22, 2, 3, tone(AMBER, 0.6))
  p.end({ ink: 0.55, shadow: 0.2 })
}

/** Cartel de la mina: dos picos cruzados. */
function pickSign(p: Stage, x: number, y: number): void {
  board(p, x, y, 26, 21, HULL, CREAM)
  for (const s of [-1, 1] as const) {
    p.line(x + 13 - s * 7, y + 16, x + 13 + s * 5, y + 6, 2, tone(PINE, 0.35))
    for (const [a, b] of [[-3, 3], [-1, 1], [1, 0], [3, 0], [5, 2], [7, 4]] as const) p.rect(x + 12 + s * (a + 3), y + 4 + b, 2, 2, tone(STEEL, 0.6))
  }
}

function pithead(m: Mats): readonly Part[] {
  const frozen = m.plant === 'pine'
  return [
    {
      x: 0,
      paint: (p) => {
        tall(p, m, 10, B, 90, 6)
        tall(p, m, 262, B, 96, 4)
        headframe(p, false)
      },
    },
    {
      x: 0,
      paint: (p) => {
        dump(p, m)
        engineHouse(p, m, frozen)
        pickSign(p, PIT - 90, B - 62)
        post(p, PIT - 77, B - 41, B + 1, 4, TIMBER, { kind: 'wood' })
        lantern(p, PIT + 73, B - 1)
        crate(p, 206, B + 1, 20, 16, PINE, 7)
        plant(p, m, 4, B + 1, 13, 3)
        plant(p, m, 268, B + 1, 14, 8)
        p.life.push(motion('smoke', 258, B - 94, 12, 26, '#a8a4b0', { c2: '#d8d4dc', s: 3 }))
      },
      light: (p, night) => {
        p.glow(229, B - 39, night ? 44 : 20, night ? 34 : 16, rgb('#ffd27a'), night ? 0.5 : 0.2)
        p.glow(PIT + 73, B - 8, night ? 30 : 14, night ? 24 : 12, rgb('#ffd27a'), night ? 0.5 : 0.25)
        if (night) p.life.push(motion('glow', 229, B - 38, 60, 46, '#ffc860', { s: 4, z: 2 }), motion('glow', PIT + 73, B - 8, 40, 32, '#ffc45a', { s: 12, z: 2 }))
      },
    },
  ]
}

/** En la Laguna, el pozo es la boca de una gruta: pórtico de acero cubierto de coral y globos de luz. */
function grotto(m: Mats): readonly Part[] {
  return [{
    x: 0,
    paint: (p) => {
      tall(p, m, 12, B, 92, 4)
      tall(p, m, 258, B, 84, 7)
      headframe(p, true)
      mass(p, 0, 70, (x) => B + 1 - 26 * Math.pow(Math.max(0, Math.sin(((x + 10) / 84) * Math.PI)), 0.8) - (p.noise(x, 0, 7, 3) - 0.5) * 5, B + 1, m.rock, { relief: 7, seed: 5, end: { ink: 0.5, shadow: 0.2 } })
      rock(p, 240, B + 1, 30, 46, m.rock, 6, { facet: 10 })
      crystals(p, 218, B + 1, 26, ramp('#5fb6f0', 1, '#143a7a', '#f0fdff'), 5, 4)
      branchCoral(p, 24, B - 20, 22, CORAL_O, TIP, 4)
      fanCoral(p, 48, B - 14, 20, PURPLE, 7)
      branchCoral(p, 252, B - 34, 20, PINK, TIP, 9)
      fanCoral(p, PIT - 60, B - 96, 11, PINK, 3)
      branchCoral(p, PIT + 58, B - 98, 12, CORAL_O, TIP, 6)
      pickSign(p, PIT - 90, B - 60)
      post(p, PIT - 77, B - 39, B + 1, 4, STEEL)
      for (const x of [PIT - 67, PIT + 67] as const) ball(p, x, B - 80, 5, 5.5, ramp('#bff6ff', 0.8, '#2a7aa8', '#ffffff'), { gloss: 1, l: 0.3 })
      // Botellas de aire de repuesto en su jaula.
      for (const [x, c] of [[206, AMBER], [216, HULL], [226, AMBER]] as const) barrel(p, x, B + 1, 9, 26, c, { hoops: STEEL })
      kelp(p.front, 266, B + 1, 52, m.leaf, 3)
      kelp(p.front, 5, B + 1, 44, m.leaf, 8)
      p.life.push(motion('bubbles', PIT - 30, B - 10, 60, 90, '#ecfff8', { s: 4 }), motion('fish', 30, 26, 200, 40, '#7fe0ff', { c2: '#ffffff', s: 8, z: 2 }))
    },
    light: (p, night) => {
      for (const x of [PIT - 67, PIT + 67] as const) {
        p.glow(x, B - 80, night ? 34 : 16, night ? 30 : 14, rgb('#9feeff'), night ? 0.5 : 0.25)
        p.life.push(motion('glow', x, B - 80, 40, 36, '#8fe8ff', { s: x % 7, z: 2 }))
      }
    },
  }]
}

// ---------------------------------------------------------------- el helipuerto

/** Centro de la diana, donde queda la cabina. */
const DIANA = ISLAND.pad.w / 2
const PAD_RED = ramp('#c8452f', 1, '#3a1226', '#ffd0b0')

/** Plataforma de aterrizaje de 7 m: tablones sobre vigas (o chapa), borde ámbar y negro y luces a ras de suelo. */
function deck(p: Stage, r: Ramp, wood: boolean): void {
  const x0 = DIANA - 124
  const x1 = DIANA + 124
  p.begin()
  p.area(x0, B - 6, x1, B + 1, (x, y) => {
    const edge = Math.min(x - x0, x1 - 1 - x)
    if (edge < 6 - (y - B + 6) && y < B - 3) return null
    if (y < B - 4) {
      // El tablero, casi de canto: la diana y las marcas se leen como trazos.
      const d = Math.abs(x - DIANA)
      if ((d > 44 && d < 52) || d < 4) return tone(CREAM, 0.75)
      if (d > 104 && d < 112) return tone(AMBER, 0.55)
      return tone(r, 0.6 + (p.noise(x * 2, y, 3, 4) - 0.5) * 0.5 - (wood && x % 9 === 0 ? 0.9 : 0))
    }
    return Math.floor((x + (y - B) * 1.4) / 9) % 2 ? tone(AMBER, 0.35 - (y - B + 4) * 0.12) : tone(DARK_STEEL, -0.2)
  })
  p.end({ ink: 0.6, shadow: 0.3 })
  for (const x of [x0 + 9, x1 - 10] as const) ball(p, x, B - 8, 3, 3, LIT, { gloss: 1 })
}

/** Manga de viento a franjas en su mástil de 3 m: la mece la brisa. */
function windsock(p: Stage, x: number, r: Ramp): void {
  post(p, x, B - 104, B + 1, 3, STEEL)
  for (const s of [-1, 1] as const) p.line(x, B - 70, x + s * 13, B, 1, tone(DARK_STEEL, 0.3))
  bar(p, x - 5, B - 104, x + 5, B - 104, 2, STEEL)
  const q = p.part(null, 1.8, 2.4)
  q.begin()
  q.area(x + 1, B - 108, x + 42, B - 82, (px, py) => {
    const u = (px - x - 1) / 41
    const mid = B - 102 + u * u * 15
    const half = 6.6 - u * 3.4
    if (Math.abs(py - mid) > half) return null
    return tone(Math.floor(u * 5) % 2 ? CREAM : r, 0.45 - ((py - mid) / half) * 0.6 + (p.noise(px, py, 6, 4) - 0.5) * 0.4)
  })
  q.end({ ink: 0.5, shadow: 0 })
}

/** Cartel del helipuerto: un helicóptero visto de lado. */
function heliSign(p: Stage, x: number, y: number): void {
  board(p, x, y, 30, 22, HULL, CREAM)
  const c = tone(CREAM, 0.7)
  p.rect(x + 6, y + 5, 19, 1, c)
  p.rect(x + 16, y + 6, 1, 2, c)
  for (const [a, b, w] of [[13, 8, 9], [12, 9, 12], [6, 10, 18], [5, 9, 2], [13, 11, 11], [14, 12, 8], [12, 15, 13]] as const) p.rect(x + a, y + b, w, 1, c)
  p.rect(x + 15, y + 13, 1, 2, c)
  p.rect(x + 21, y + 13, 1, 2, c)
}

/** Depósito de combustible en su cuna, con la manguera enrollada. */
function fuelTank(p: Stage, x: number, r: Ramp): void {
  for (const k of [10, 52] as const) poly(p, [[x + k - 4, B - 12], [x + k + 4, B - 12], [x + k + 7, B + 1], [x + k - 7, B + 1]], DARK_STEEL, { l: 0.1 })
  p.begin()
  p.area(x, B - 40, x + 62, B - 9, (px, py) => {
    const cap = Math.max(0, 7 - Math.min(px - x, x + 61 - px))
    const v = (py - B + 24.5) / (15.4 - (cap * cap) / 9)
    if (Math.abs(v) > 1) return null
    const band = px === x + 20 || px === x + 42
    return py > B - 29 && py < B - 24 ? tone(AMBER, 0.45 - v * 0.6) : tone(r, 0.35 - v * 0.75 - (band ? 0.5 : 0) + (p.noise(px * 0.5, py, 6, 3) - 0.5) * 0.25)
  })
  p.end({ ink: 0.6, shadow: 0.3 })
  p.rect(x + 28, B - 44, 7, 4, tone(DARK_STEEL, 0.3))
  // Surtidor y manguera.
  p.rect(x + 63, B - 33, 7, 34, tone(PAD_RED, 0.2))
  p.rect(x + 63, B - 33, 2, 34, tone(PAD_RED, 0.6))
  p.rect(x + 64, B - 29, 5, 6, tone(CREAM, 0.5))
  for (let k = 0; k < 3; k++) p.area(x + 58 - k, B - 20 - k, x + 78 + k, B + 1, (px, py) => (Math.abs(Math.hypot((px - x - 68) * 0.95, py - B + 9) - 5.5 - k * 1.6) < 0.7 ? tone(RUBBER, 0.1 + k * 0.2) : null))
}

/** Puesto de radio al aire libre: mesa plegable, equipo encendido, toldo y antena. */
function radioDesk(p: Stage, x: number): void {
  for (const k of [0, 47] as const) p.rect(x + k, B - 64, 2, 65, tone(PINE, 0.2))
  poly(p, [[x - 9, B - 60], [x + 4, B - 70], [x + 47, B - 73], [x + 59, B - 62], [x + 57, B - 58], [x - 8, B - 56]], (px, py) => tone(CLOTH, 0.5 - (py - B + 72) * 0.05 + p.relief(px, py, 9, 6) * 0.8 - (px > x + 46 ? 0.35 : 0)))
  bar(p, x + 4, B - 27, x + 45, B - 27, 3, PINE)
  p.line(x + 9, B - 26, x + 20, B, 2, tone(PINE, -0.1))
  p.line(x + 40, B - 26, x + 29, B, 2, tone(PINE, -0.35))
  crate(p, x + 8, B - 28, 19, 14, DARK_STEEL, 5)
  p.rect(x + 11, B - 39, 8, 5, rgb('#8ff0c0'))
  for (const k of [0, 3, 6] as const) p.rect(x + 11 + k, B - 32, 2, 2, tone(k ? LIT : AMBER, 0.7))
  p.rect(x + 31, B - 34, 10, 6, tone(CREAM, 0.5))
  p.line(x + 33, B - 32, x + 39, B - 32, 1, tone(HULL, 0.1))
  p.line(x + 49, B - 60, x + 54, B - 112, 1, tone(DARK_STEEL, 0.35))
  ball(p, x + 54, B - 113, 1.6, 1.6, PAD_RED)
}

function helipad(m: Mats): readonly Part[] {
  const cold = m.plant === 'pine'
  return [
    {
      x: 0,
      paint: (p) => {
        tall(p, m, 6, B, 94, 9)
        tall(p, m, 308, B, 82, 4)
        fuelTank(p, 26, cold ? CREAM : HULL)
        radioDesk(p, 214)
      },
    },
    {
      x: 0,
      paint: (p) => {
        windsock(p, 292, PAD_RED)
        deck(p, PINE, true)
        heliSign(p, 104, B - 62)
        post(p, 119, B - 40, B - 4, 4, TIMBER, { kind: 'wood' })
        for (const [x, r] of [[2, RUST], [15, AMBER]] as const) barrel(p, x + 8, B + 1, 13, 22, r, { hoops: STEEL })
        crate(p, 270, B + 1, 22, 17, PINE, 4)
        crate(p, 274, B - 16, 15, 11, OAK, 8)
        plant(p, m, 306, B + 1, 14, 5)
        plant(p, m, 2, B + 1, 12, 8)
      },
      light: (p, night) => {
        for (const x of [DIANA - 115, DIANA + 114] as const) p.glow(x, B - 8, night ? 26 : 10, night ? 20 : 8, rgb('#9ff5d0'), night ? 0.55 : 0.3)
        p.glow(228, B - 36, night ? 26 : 12, night ? 20 : 10, rgb('#8ff0c0'), night ? 0.4 : 0.18)
        if (night) p.life.push(motion('glow', DIANA - 115, B - 8, 40, 28, '#8ff5c8', { s: 3, z: 2 }), motion('glow', DIANA + 114, B - 8, 40, 28, '#8ff5c8', { s: 7, z: 2 }))
      },
    },
  ]
}

/** En la Laguna el helicóptero espera seco bajo una cúpula: aquí van su cimiento, los pilotes con luces y las bombonas de flotación. */
function domeBase(m: Mats): readonly Part[] {
  return [{
    x: 0,
    paint: (p) => {
      tall(p, m, 4, B, 88, 4)
      tall(p, m, 314, B, 96, 7)
      mass(p, 0, 316, (x) => B + 1 - 7 * (1 - Math.pow((x - DIANA) / 158, 2)) + (p.noise(x, 0, 11, 5) - 0.5) * 2, B + 1, m.soil, { relief: 9, seed: 6, end: { ink: 0.4, shadow: 0.2 } })
      for (const s of [-1, 1] as const) {
        post(p, DIANA + s * 148, B - 74, B, 4, STEEL)
        ball(p, DIANA + s * 148, B - 78, 5, 5.5, ramp('#bff6ff', 0.8, '#2a7aa8', '#ffffff'), { gloss: 1, l: 0.3 })
        barrel(p, DIANA + s * 134, B + 1, 11, 24, s > 0 ? AMBER : HULL, { hoops: STEEL })
      }
      heliSign(p, 276, B - 50)
      deck(p, STEEL, false)
      branchCoral(p, 30, B + 1, 20, CORAL_O, TIP, 4)
      fanCoral(p, 298, B + 1, 18, PURPLE, 7)
      plant(p, m, 14, B + 1, 12, 6)
      p.life.push(motion('fish', 20, 30, 260, 40, '#ffb03a', { c2: '#fff4d8', s: 5, z: 2 }), motion('beam', 80, 0, 150, 100, '#dffcff', { s: 6 }))
    },
    light: (p, night) => {
      for (const s of [-1, 1] as const) {
        p.glow(DIANA + s * 148, B - 78, night ? 36 : 16, night ? 30 : 14, rgb('#9feeff'), night ? 0.5 : 0.25)
        p.life.push(motion('glow', DIANA + s * 148, B - 78, 42, 38, '#8fe8ff', { s: s + 3, z: 2 }))
      }
    },
  }]
}

/** En la Sima, repisa de acero anclada a la roca, con focos que marcan la chimenea por la que se sale. */
function ledge(m: Mats): readonly Part[] {
  return [{
    x: 0,
    paint: (p) => {
      tall(p, m, 4, B, 86, 3)
      rock(p, 30, B + 1, 36, 50, m.rock, 5, { facet: 11 })
      rock(p, 300, B + 1, 26, 56, m.rock, 9, { facet: 12 })
      crystals(p, 52, B + 1, 26, m.leaf, 4, 5)
      fuelTank(p, 62, HULL)
      radioDesk(p, 214)
      for (const x of [16, 276] as const) {
        truss(p, x, B - 90, x, B + 1, 7, 9, STEEL, 12)
        // Foco hacia arriba.
        poly(p, [[x - 8, B - 104], [x + 9, B - 108], [x + 6, B - 92], [x - 4, B - 91]], DARK_STEEL, { l: 0.2 })
        p.rect(x - 7, B - 106, 15, 3, rgb('#fff2c0'))
      }
      deck(p, STEEL, false)
      heliSign(p, 104, B - 62)
      post(p, 119, B - 40, B - 4, 4, STEEL)
      plant(p, m, 296, B + 1, 15, 6)
    },
    light: (p, night) => {
      for (const x of [16, 276] as const) {
        p.glow(x, B - 106, 30, 26, rgb('#ffeab0'), night ? 0.5 : 0.35)
        p.life.push(motion('glow', x, B - 108, 46, 40, '#ffe2a0', { s: x % 5, z: 2 }))
      }
    },
  }]
}

/** (L5·29) Lo que trae la línea de suministro: bultos sobre palés, sacos y la percha con los dos gallardetes de las islas unidas. */
function cargo(m: Mats, wet: boolean): readonly Part[] {
  return [{
    x: 0,
    paint: (p) => {
      // Percha de señales, detrás de los bultos: 2,6 m.
      post(p, 89, B - 92, B, 3, wet ? STEEL : PINE, wet ? {} : { kind: 'wood' })
      for (const [y, r] of [[90, AMBER], [76, HULL]] as const) pennant(p, 91, B - y, r)
      // Dos palés: el de atrás, con cajas y su lona; el de delante, con bidones.
      const box = wet ? STEEL : PINE
      const lid = wet ? HULL : OAK
      pallet(p, 6, 56)
      crate(p, 21, B - 5, 27, 21, box, 3)
      crate(p, 46, B - 5, 22, 18, lid, 7)
      crate(p, 27, B - 26, 24, 18, lid, 11)
      // Dos cinchas ámbar: la marca de la línea.
      for (const [x, y, h] of [[21, 26, 21], [27, 44, 18]] as const) p.area(x - 2, B - y, x + 1, B - y + h, (px, py) => (p.has(px, py) ? tone(AMBER, 0.5 - (px - x) * 0.25 - (py - B + y) * 0.02) : null))
      pallet(p, 60, 84)
      barrel(p, 66, B - 4, 12, 21, HULL, { hoops: STEEL })
      barrel(p, 78, B - 4, 12, 21, RUST, { hoops: STEEL })
      if (wet) {
        // Bajo el mar los bultos bajan colgados de un globo de flotación.
        for (const s of [-1, 0, 1] as const) p.line(27 + s * 8, B - 64, 27 + s * 11, B - 44, 1, ROPE)
        ball(p, 27, B - 76, 13, 14, AMBER, { l: 0.25, gloss: 0.8 })
        p.life.push(motion('bubbles', 50, B - 24, 14, 60, '#e8fbff', { s: 3 }))
      } else for (const [x, y, w, h, s] of [[12, 1, 17, 9, 0.35], [28, 1, 16, 9, 0.15], [20, 8, 17, 9, 0.5]] as const) sack(p, x, B + 1 - y, w, h, s)
      lantern(p, 72, B - 24)
      plant(p, m, 98, B + 1, 13, 4)
    },
    light: (p, night) => {
      p.glow(72, B - 29, night ? 26 : 9, night ? 22 : 8, rgb('#ffdf90'), night ? 0.55 : 0.2)
      if (night) p.life.push(motion('glow', 72, B - 29, 40, 34, '#ffd070', { s: 5, z: 2 }))
    },
  }]
}

function pallet(p: Stage, x0: number, x1: number): void {
  p.begin()
  p.area(x0, B - 5, x1, B + 1, (x, y) => {
    const foot = (x - x0) % Math.floor((x1 - x0 - 5) / 2) < 5
    return y < B - 3 ? tone(PINE, (y === B - 5 ? 0.65 : 0.1) + (p.noise(x, 0, 5, x0) - 0.5) * 0.5) : foot ? tone(OAK, -0.35) : tone(DARK, -0.2)
  })
  p.end({ ink: 0.5, shadow: 0.3 })
}

function sack(p: Stage, cx: number, base: number, w: number, h: number, l: number): void {
  p.begin()
  p.area(cx - w / 2 - 1, base - h, cx + w / 2 + 2, base + 1, (x, y) => {
    const u = (x - cx) / (w / 2)
    const v = (y - base + h / 2) / (h / 2)
    if (Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(v), 2.6) > 1) return null
    return tone(CLOTH, l - v * 0.4 - u * 0.25 + (p.noise(x, y, 3, cx) - 0.5) * 0.35)
  })
  p.end({ ink: 0.5, shadow: 0.25 })
  p.rect(cx + w / 2 - 3, base - h + 2, 1, 3, ROPE)
}

/** Gallardete de dos puntas, que cuelga hacia la derecha. */
function pennant(p: Stage, x: number, y: number, r: Ramp): void {
  p.begin()
  p.area(x, y, x + 13, y + 10, (px, py) => {
    const u = px - x
    const v = Math.abs(py - y - 4.5)
    if (v > 4.6 - u * 0.1 || (u > 8 && v < (u - 8) * 0.9)) return null
    return tone(r, 0.45 - v * 0.05 + Math.sin(u * 0.8) * 0.25)
  })
  p.end({ ink: 0.5, shadow: 0 })
}

export const SITES: Readonly<Record<SiteKind, Site>> = {
  harbor: { span: ISLAND.harbor.w, parts: (m, biome) => (isSea(biome) ? mooring(m) : biome === 'geothermal_rift' ? hoist(m) : port(m, biome)) },
  mine: { span: ISLAND.mine.w, parts: (m, biome) => (isSea(biome) ? grotto(m) : pithead(m)) },
  cargo: { span: ISLAND.cargo.w, parts: (m, biome) => cargo(m, isSea(biome)) },
  pad: { span: ISLAND.pad.w, parts: (m, biome) => (isSea(biome) ? domeBase(m) : biome === 'geothermal_rift' ? ledge(m) : helipad(m)) },
}
