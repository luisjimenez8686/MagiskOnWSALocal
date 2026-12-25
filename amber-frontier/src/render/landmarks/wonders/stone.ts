import { ball } from '../../art/build'
import { hanging } from '../../art/geo'
import { limb, mass } from '../../art/nature'
import { clamp, hex, mix, ramp, rgb, tone, type Ramp } from '../../art/Painter'
import { mound, plant, tall, type Mats } from '../../destinations/kit'
import type { Part, Stage } from '../../destinations/Stage'
import { motion } from '../../Motion'
import { hash } from '../../sprites/dino/Raster'
import { beam, boulders, cliff, G, mirror } from './kit'

/** Maravillas de piedra, hielo y cristal: el río de ámbar del Cañón, la catedral de hielo, los cristales gigantes de la Sima y el prisma del salar. */
const FACET = { tilt: 0, crack: false }

// ---------------------------------------------------------------- El Río de Ámbar

const RESIN = ramp('#f0962a', 1.05, '#7a2410', '#fff2a0')

/** Silueta atrapada en la resina: de un celurosaurio con plumas de un metro, entero. */
function captive(p: Stage, x: number, y: number): void {
  const c = ramp('#6a3414', 0.8, '#2c0f0a', '#c8702c')
  const o = { end: { ink: 0.2, shadow: 0 }, bark: 0.5 } as const
  limb(p, [[x + 16, y - 4], [x + 34, y - 9], [x + 52, y - 3]], 5, 1.4, c, 3, o)
  limb(p, [[x - 14, y], [x + 4, y - 4], [x + 18, y - 4]], 11, 8, c, 4, o)
  limb(p, [[x - 13, y - 1], [x - 22, y - 11], [x - 17, y - 21]], 6, 3.6, c, 5, o)
  limb(p, [[x - 19, y - 22], [x - 29, y - 19]], 5.6, 2.2, c, 6, o)
  limb(p, [[x + 6, y], [x + 1, y + 9], [x + 11, y + 15], [x + 6, y + 21]], 4, 1.8, c, 7, o)
  limb(p, [[x + 12, y - 1], [x + 15, y + 8], [x + 24, y + 12], [x + 23, y + 19]], 4, 1.8, c, 8, o)
  limb(p, [[x - 10, y + 3], [x - 15, y + 9], [x - 21, y + 7]], 2.6, 1.4, c, 9, o)
  p.rect(x - 22, y - 22, 1, 1, tone(RESIN, 1))
  // Las plumas del brazo y de la cola, extendidas.
  for (let k = 0; k < 7; k++) p.line(x - 13 + k, y + 6, x - 10 + k * 2, y + 15 - k, 1, tone(c, 0.2 - (k % 2) * 0.4))
  for (let k = 0; k < 8; k++) p.line(x + 32 + k * 2.4, y - 8 + k * 0.6, x + 40 + k * 2.4, y - 14 + k * 0.7 + (k % 2), 1, tone(c, 0.2 - (k % 2) * 0.4))
}

function amberRiver(m: Mats): readonly Part[] {
  const s = m.strata ?? [m.rock]
  /** Medio ancho de la colada a cada altura: se ensancha al llegar al suelo. */
  const half = (y: number): number => 54 + Math.pow(y / G, 3) * 48 + Math.sin(y * 0.09) * 5
  return [
    { x: 0, paint: (p) => {
      tall(p, m, 16, G, 88, 7)
      cliff(p, m, 8, 74, 338, 412, 150, 4, m.rock, { facet: 0, strata: s, band: 10, gully: 0.45, to: 200 })
    } },
    { x: 0, paint: (p) => {
      cliff(p, m, 8, 74, 338, 412, 150, 4, m.rock, { facet: 0, strata: s, band: 10, gully: 0.45, from: 200 })
      // Grieta oscura por la que bajó.
      p.area(130, 0, 296, G, (x, y) => (Math.abs(x - 212) < half(y) + 9 + (p.noise(x, y, 7, 5) - 0.5) * 8 ? tone(s[2 % s.length] ?? m.rock, -0.75) : null))
      for (const [x, k] of [[60, 24], [366, 30]] as const) tall(p, m, x, G + 1, k * 2.4, x)
    } },
    { x: 0, paint: (p) => {
      boulders(p, m, [[42, 17, 18], [66, 10, 9], [372, 18, 20], [396, 10, 9]], s[1] ?? m.rock)
      for (const [x, k] of [[20, 17], [404, 18]] as const) plant(p, m, x, G + 1, k, x)
      p.life.push(motion('bird', 20, 12, 380, 22, '#f4ead8', { c2: '#4a3a44', s: 3 }), motion('dust', 30, G - 8, 330, 12, hex(m.soil[5]), { s: 5 }))
    }, light: (p, night) => {
      p.glow(212, 70, 150, 92, rgb('#ffb03a'), night ? 0.42 : 0.26)
      // La colada: resina que se detuvo hace noventa millones de años, en pliegues que aún parecen líquidos.
      p.begin()
      p.area(100, 0, 326, G + 2, (x, y) => {
        const fold = Math.sin(x * 0.17 + Math.sin(y * 0.045 + x * 0.05) * 2.1)
        const lobe = y > G - 22 ? Math.abs(Math.sin(x * 0.11 + 1)) * 5 : 0
        const hw = half(Math.min(G, y + lobe)) + (p.noise(0, y, 10, x < 212 ? 2 : 6) - 0.5) * 9
        const d = (x - 212) / hw
        if (Math.abs(d) > 1) return null
        const z = Math.sqrt(1 - d * d)
        // La luz la atraviesa: más clara en el centro y donde es más fina.
        let l = -0.42 + z * 0.62 + fold * 0.42 - d * 0.36 + (p.fbm(x, y * 0.5, 18, 9) - 0.5) * 1.3
        if (Math.sin(x * 0.17 + Math.sin(y * 0.045 + x * 0.05) * 2.1 + 0.5) > 0.965) l += 0.6
        if (hash(x, y, 4) > 0.992) l += 0.7
        return tone(RESIN, l)
      })
      p.end({ ink: 0.45, shadow: 0.25 })
      captive(p, 206, 62)
      // Otros viajeros: una libélula, hojas y burbujas de aire de otro tiempo.
      const c = rgb('#5a2a12')
      for (const [x, y] of [[254, 96], [170, 104]] as const) {
        p.line(x, y, x + 9, y + 3, 1, c)
        for (const d of [-1, 1] as const) p.line(x + 3, y + 1, x + 3 + d * 2, y + 1 + d * 7, 1, c, 0.7)
      }
      for (let i = 0; i < 16; i++) ball(p, 150 + hash(i, 3) * 122, 12 + hash(i, 4) * 100, 1.6 + hash(i, 5) * 1.6, 1.6 + hash(i, 5) * 1.6, RESIN, { gloss: 0.8, l: 0.35, end: { ink: 0.2, shadow: 0 } })
      // Goterones que cuelgan de los bordes.
      for (const [x, y, w, k] of [[120, 40, 17, 5], [306, 54, 15, 8], [92, 78, 12, 11]] as const) {
        // Otra veta más fina, que rezumó por una grieta de la pared.
        p.begin()
        p.area(x - w, y - 7, x + w + 1, y + 5, (px, py) => {
          const d = Math.abs(px - x) / w
          const half = (1 - d * d) * (3.6 + (p.noise(px, 0, 4, k) - 0.5) * 3)
          return Math.abs(py - y + Math.sin(px * 0.2 + k) * 1.6) > half ? null : tone(RESIN, 0.35 - (py - y) * 0.16 + (p.noise(px, py, 4, k) - 0.5) * 0.7)
        })
        p.end({ ink: 0.6, shadow: 0.3 })
        hanging(p, x - w * 0.7, x + w * 0.7, () => y + 1, 20, RESIN, k, 7)
        p.life.push(motion('glow', x, y + 5, w * 3.4, 36, '#ffb03a', { s: k }))
      }
      p.life.push(
        motion('glow', 212, 66, 230, 180, '#ffb03a', { s: 3 }), motion('glow', 212, G - 8, 280, 60, '#ffa02a', { s: 6 }),
        motion('sparkle', 146, 6, 134, 108, '#fff3c0', { s: 8 }), motion('sparkle', 160, 20, 100, 90, '#ffffff', { s: 15 }),
        motion('shaft', 196, 0, 34, G - 4, '#fff0b8', { s: 2, path: [44, night ? 0.16 : 0.4], z: 2 }), motion('shaft', 128, 0, 20, G - 4, '#fff0b8', { s: 5, path: [44, night ? 0.1 : 0.3], z: 2 }),
        motion('drip', 120, 60, 2, 56, '#ffd070', { s: 3 }), motion('drip', 306, 74, 2, 42, '#ffd070', { s: 8 }),
      )
    } },
  ]
}

// ---------------------------------------------------------------- Catedral de Hielo

const ICE = ramp('#9fd2f0', 1, '#1f5a9c', '#ffffff')
const DEEP = ramp('#2f86d0', 1, '#0a2460', '#c8f4ff')

/** Boca de la cueva: arco apuntado de más de cinco metros de ancho. */
const inVault = (x: number, y: number, k = 1): number => Math.pow(Math.abs(x - 212) / (118 * k), 2.1) + Math.pow(Math.max(0, G + 1 - y) / (100 * k), 2.1)

function iceVault(m: Mats): readonly Part[] {
  return [
    { x: 0, paint: (p) => {
      tall(p, m, 14, G, 100, 5)
      tall(p, m, 406, G, 94, 11)
      cliff(p, m, 4, 74, 346, 418, 150, 7, ICE, { facet: 17, strata: [ICE, ramp('#b8e0f6', 1, '#3a78b4', '#ffffff'), ramp('#7fbce8', 1, '#1a4c90', '#ffffff')], band: 13, gully: 0.5, to: 206 })
    } },
    { x: 0, paint: (p) => cliff(p, m, 4, 74, 346, 418, 150, 7, ICE, { facet: 17, strata: [ICE, ramp('#b8e0f6', 1, '#3a78b4', '#ffffff'), ramp('#7fbce8', 1, '#1a4c90', '#ffffff')], band: 13, gully: 0.5, from: 206 }) },
    { x: 0, paint: (p) => {
      // Dentro: conchas talladas por el deshielo, del celeste de la boca al añil del fondo.
      p.begin()
      p.area(90, 0, 334, G + 2, (x, y) => {
        const d = inVault(x, y) + (p.noise(x, y, 12, 4) - 0.5) * 0.12
        if (d > 1) return null
        p.facet(x * 0.75, y, 15, 8, FACET)
        const back = clamp(1 - d * 1.05, 0, 1)
        const c = tone(DEEP, FACET.tilt * 0.45 + (FACET.crack ? 0.6 : 0) - 0.05 + (d > 0.84 ? 0.55 : 0) - Math.max(0, (x - 212) / 118) * 0.3)
        return mix(c, rgb('#0b2c6c'), back * 0.55)
      })
      p.end({ ink: 0.4, shadow: 0 })
      // Al fondo, la claridad de otra salida.
      p.glow(228, G - 34, 46, 40, rgb('#a8ecff'), 0.85)
      p.glow(228, G - 28, 20, 26, rgb('#f4ffff'), 0.9)
    } },
    { x: 0, paint: (p) => {
      // Suelo helado: el arroyo que la excavó.
      p.begin()
      p.area(96, G - 15, 330, G + 2, (x, y) => (inVault(x, y) > 1.03 || y < G - 11 - Math.sin(x * 0.05) * 2 ? null : tone(DEEP, 0.35 + (y - G) * 0.02 + (p.noise(x * 0.3, y * 2.8, 7, 6) - 0.5) * 1.3)))
      p.end({ ink: 0.3, shadow: 0 })
      mirror(p, 110, 316, G - 11, G + 1, 0.35, 4, DEEP)
      hanging(p, 112, 312, (x) => G + 1 - 100 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x - 212) / 118, 2.1)), 1 / 2.1), 34, ICE, 9, 10)
      hanging(p, 140, 284, (x) => G + 2 - 100 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x - 212) / 118, 2.1)), 1 / 2.1), 20, ramp('#e4f6ff', 1, '#6aa8d8', '#ffffff'), 15, 13)
      // Agujas que suben a buscar los carámbanos.
      for (const [x, h, w] of [[122, 32, 11], [138, 19, 8], [296, 38, 12], [312, 22, 9], [270, 12, 6], [164, 10, 5]] as const) beam(p, x, G + 1, x + (hash(x, 2) - 0.5) * 5, G - h, w, ICE, x, { milk: 0.5 })
      // Nieve al pie.
      for (const [cx, w, h] of [[62, 62, 17], [364, 58, 19]] as const) mass(p, cx - w, cx + w, (x) => Math.round(G + 1 - mound(x, cx, w, h)), G + 1, m.turf, { relief: 12, seed: cx, end: { ink: 0.35, shadow: 0.15 } })
      for (const [x, k] of [[28, 16], [394, 17]] as const) plant(p, m, x, G + 1, k, x)
      p.life.push(
        motion('sparkle', 70, 6, 290, 60, '#ffffff', { s: 5 }), motion('glint', 126, G - 8, 172, 8, '#ffffff', { s: 3 }), motion('drip', 188, G - 66, 2, 58, '#d8f4ff', { s: 2 }), motion('drip', 244, G - 70, 2, 62, '#d8f4ff', { s: 7 }), motion('drip', 160, G - 58, 2, 50, '#d8f4ff', { s: 12 }),
        motion('dust', 60, 10, 120, 14, '#ffffff', { s: 4 }), motion('dust', 250, 8, 130, 14, '#ffffff', { s: 9 }), motion('mist', 110, G - 22, 200, 14, '#dff4ff', { s: 5, z: 2 }),
      )
    }, light: (p, night) => {
      p.life.push(motion('glow', 226, G - 38, 170, 110, '#7ae0ff', { s: 3 }), motion('glow', 212, G - 20, 230, 70, '#58b8ff', { s: 6 }))
      p.life.push(motion('shaft', 206, G - 92, 26, 88, '#d8f8ff', { s: 3, path: [-34, night ? 0.24 : 0.42] }), motion('shaft', 250, G - 84, 16, 80, '#d8f8ff', { s: 7, path: [-30, night ? 0.18 : 0.32] }))
    } },
  ]
}

// ---------------------------------------------------------------- Bosque de Cristal

const SELENITE = ramp('#c6c4ee', 1, '#4a3a8e', '#ffffff')
const SELENITE_B = ramp('#8f86cc', 1, '#2a2060', '#e0dcff')

function crystalHall(m: Mats): readonly Part[] {
  return [
    { x: 0, paint: (p) => {
      mass(p, 6, 414, (x) => Math.round(G + 1 - mound(x, 212, 206, 26) + (p.noise(x, 0, 10, 4) - 0.5) * 8), G + 1, m.rock, { facet: 10, relief: 10, seed: 5, end: { ink: 0.55, shadow: 0.2 } })
      // Los de atrás, ya en penumbra.
      for (const [a, b, c, d, w] of [[60, G, 128, -14, 20], [182, G, 142, -14, 24], [250, G, 330, -14, 22], [366, G, 300, 4, 18], [220, G, 236, -14, 18]] as const) beam(p, a, b, c, d, w, SELENITE_B, a, { milk: 0.6 })
    } },
    { x: 0, paint: (p) => {
      // Vigas de hasta once metros y más de un metro de grueso que cruzan la gruta de lado a lado.
      beam(p, 396, G + 1, 214, -30, 30, SELENITE, 3, { milk: 1.1 })
      beam(p, 34, G + 1, 268, 6, 34, SELENITE, 7, { milk: 1.1 })
    } },
    { x: 0, paint: (p) => {
      beam(p, 176, G + 1, 92, -24, 38, SELENITE, 11, { milk: 1.2 })
      beam(p, 292, G + 1, 356, 26, 28, SELENITE, 15, { milk: 1 })
      for (const [x, h, w, l] of [[62, 42, 17, -14], [118, 34, 14, 12], [226, 52, 20, -8], [252, 30, 13, 14], [328, 36, 15, -16], [372, 46, 17, 10], [146, 20, 10, -9], [202, 22, 10, 9]] as const) beam(p, x, G + 2, x + l, G - h, w, SELENITE, x, { milk: 0.8 })
      boulders(p, m, [[26, 17, 16], [98, 11, 9], [274, 12, 10], [398, 16, 15]])
      for (const [x, k] of [[12, 22], [44, 15], [190, 13], [350, 17], [412, 21]] as const) plant(p, m, x, G + 1, k, x)
      p.life.push(motion('sparkle', 40, 4, 340, 112, '#ffffff', { s: 5 }), motion('sparkle', 80, 10, 260, 100, '#e8dcff', { s: 12 }), motion('drip', 150, 30, 2, 70, '#d8f0ff', { s: 4 }))
    }, light: (p) => {
      // La luz les corre por dentro.
      p.life.push(
        motion('glow', 134, 60, 150, 170, '#b8a0ff', { s: 2 }), motion('glow', 300, 56, 160, 170, '#8ad8ff', { s: 5 }), motion('glow', 214, 92, 260, 90, '#c8b0ff', { s: 8 }),
        motion('moth', 40, 24, 150, 70, '#a8f0ff', { c2: '#ffffff', s: 3, z: 2 }), motion('moth', 200, 20, 170, 70, '#d8b0ff', { c2: '#ffffff', s: 7, z: 2 }), motion('moth', 120, 50, 200, 50, '#a8f0ff', { c2: '#ffffff', s: 11, z: 2 }),
      )
    } },
  ]
}

// ---------------------------------------------------------------- El Prisma

const HALITE = ramp('#dbe6f4', 0.95, '#6a86b8', '#ffffff')
const ROSE = ramp('#efc0d4', 1, '#8a4a94', '#ffffff')

/** Cubo de sal gema en escuadra: caras escalonadas hacia dentro, como crecen de verdad. */
function cube(p: Stage, cx: number, base: number, s: number, r: Ramp, seed: number): void {
  const a = s * 0.62
  const slope = 0.36
  const h = s * 0.92
  p.begin()
  p.area(cx - a - 1, base - h - a * slope * 2 - 1, cx + a + 2, base + 1, (x, y) => {
    const u = (x - cx) / a
    if (Math.abs(u) > 1) return null
    // Arista de abajo y de arriba de las dos caras que se ven, y la tapa en rombo.
    const low = base - Math.abs(u) * a * slope
    const mid = low - h
    const top = base - h - a * slope * 2 + Math.abs(u) * a * slope
    if (y > low || y < top) return null
    if (y <= mid) {
      const e = Math.min(mid - y, y - top)
      return tone(r, 0.82 - (Math.floor(e / 3.4) % 2 ? 0.34 : 0) + (p.noise(x, y, 5, seed) - 0.5) * 0.25)
    }
    const v = (low - y) / h
    const w = u < 0 ? u + 1 : 1 - u
    const inner = Math.min(v, 1 - v, w, 1 - w)
    const ring = Math.floor(inner * s * 0.16)
    return tone(r, (u < 0 ? 0.22 : -0.42) - (ring % 2 ? 0.26 : 0) - ring * 0.05 + (inner * s < 1.4 ? 0.5 : 0) + (p.fbm(x, y, 9, seed) - 0.5) * 0.6)
  })
  p.end({ ink: 0.5, shadow: 0.25 })
}

function prism(m: Mats): readonly Part[] {
  const clear = ramp('#bfe8f6', 1, '#3a78b8', '#ffffff')
  return [
    { x: 0, paint: (p) => {
      for (const [x, s, r, k] of [[44, 34, ROSE, 3], [118, 52, HALITE, 5], [306, 48, HALITE, 9], [384, 32, ROSE, 14], [80, 44, HALITE, 21], [350, 40, HALITE, 26]] as const) cube(p, x, G - 9, s, r, k)
    } },
    { x: 0, paint: (p) => {
      // El Prisma: tres metros largos de halita limpia como el agua.
      beam(p, 190, G - 4, 196, -8, 58, clear, 4, { milk: 0.8 })
      beam(p, 232, G - 3, 250, 34, 34, clear, 9, { milk: 0.7 })
      beam(p, 154, G - 3, 138, 48, 26, clear, 14, { milk: 0.7 })
      cube(p, 262, G - 5, 26, ROSE, 31)
      cube(p, 120, G - 4, 24, ROSE, 35)
      cube(p, 214, G - 2, 20, HALITE, 39)
    } },
    { x: 0, paint: (p) => {
      // El espejo: dos dedos de agua sobre la costra, que lo repite todo.
      p.begin()
      p.area(8, G - 9, 412, G + 2, (x, y) => {
        const d = Math.abs(x - 210) / (202 + (p.noise(x, y, 9, 3) - 0.5) * 10)
        if (d > 1 || y < G - 8 + Math.pow(d, 6) * 8 || (y < G - 4 && p.has(x, y))) return null
        p.facet(x, y * 3, 19, 6, FACET)
        return tone(HALITE, 0.25 - (y - G) * 0.02 + (FACET.crack ? 0.6 : 0))
      })
      p.end({ ink: 0.25, shadow: 0 })
      mirror(p, 16, 404, G - 5, G + 1, 0.55, 5, HALITE)
      for (const [x, k] of [[18, 17], [402, 18], [330, 12]] as const) plant(p, m, x, G + 1, k, x)
      p.life.push(motion('sparkle', 60, 8, 300, 100, '#ffffff', { s: 5 }), motion('sparkle', 140, 6, 130, 90, '#ffffff', { s: 13 }), motion('glint', 24, G - 7, 370, 8, '#ffffff', { s: 3 }), motion('dust', 30, G - 14, 340, 10, '#ffffff', { s: 7 }))
    }, light: (p, night) => {
      // El rayo entra blanco y sale en siete colores.
      p.life.push(
        motion('shaft', 60, 0, 13, 62, night ? '#d8e8ff' : '#fffbe8', { s: 1, path: [112, night ? 0.4 : 0.75] }),
        motion('prism', 204, 60, 210, 74, '#ffffff', { s: 2, path: [58], z: 2 }), motion('prism', 176, 70, 120, 34, '#ffffff', { s: 6, path: [70], z: 1 }),
        motion('glow', 194, 58, 120, 130, night ? '#a8c8ff' : '#fff4d8', { s: 4 }), motion('glow', 194, 56, 40, 50, '#ffffff', { s: 2, z: 2 }),
      )
      if (night) p.life.push(motion('twinkle', 20, G - 8, 370, 8, '#ffffff', { s: 5 }))
    } },
  ]
}

export const STONES = { amberRiver, iceVault, crystalHall, prism } as const
