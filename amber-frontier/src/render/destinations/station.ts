import { AMBER, ball, bar, barrel, cable, CONCRETE, crate, DARK_STEEL, dome, door, GLASS, LIT, pane, poly, post, rail, roof, RUST, STEEL, wall, WHITE } from '../art/build'
import { rock } from '../art/nature'
import { hex, ramp, rgb, tone, type Painter } from '../art/Painter'
import { motion } from '../Motion'
import { B, DARK, flag, plant, tall, type Mats } from './kit'
import { LAMP, RED, ROPE } from './decay'
import type { Part, Stage } from './Stage'

const BLUE = ramp('#3a7fc4', 1, '#14244e', '#e0f4ff')
const CELL = ramp('#28549c', 1, '#0c1838', '#bfe4ff')

function solar(p: Painter, x: number, y: number): void {
  bar(p, x + 8, y, x + 15, y - 15, 1.6, STEEL)
  bar(p, x + 26, y, x + 31, y - 15, 1.6, STEEL)
  poly(p, [[x, y - 1], [x + 11, y - 17], [x + 40, y - 17], [x + 29, y - 1]], (px, py) => {
    const u = px - x - (y - 1 - py) * 0.69
    const v = y - 1 - py
    return u < 1.2 || u > 28 || v < 1 || v > 15 ? tone(STEEL, 0.5) : Math.round(u) % 7 === 0 || v % 5 === 0 ? tone(CELL, 0.75) : tone(CELL, -0.25 + v * 0.03 + ((u + v * 2) % 30 < 6 ? 0.5 : 0))
  })
}

/** Cabina principal y garita. */
function cabin(p: Stage, m: Mats, explored: boolean): void {
  // Cabina de 2,3 m sobre pilotes regulables.
  for (const x of [58, 98, 146, 192] as const) {
    post(p, x, B - 13, B, 4, STEEL)
    p.begin()
    p.rect(x - 5, B - 1, 11, 2, tone(STEEL, 0.3))
    p.end()
  }
  wall(p, 46, 24, 206, B - 11, 'siding', WHITE, { size: 7, eave: 7, wear: RUST, wearAmount: 0.24, seed: 15 })
  p.area(47, B - 36, 205, B - 27, (x, y) => tone(BLUE, (y === B - 36 ? 0.6 : y === B - 28 ? -0.6 : 0.1) - (x - 47) * 0.0018 + (p.noise(x, y, 5, 2) - 0.5) * 0.3))
  for (const x of [46, 203] as const) post(p, x + 1, 24, B - 11, 4, WHITE)
  p.begin()
  p.area(40, 17, 213, 25, (x, y) => tone(DARK_STEEL, y === 17 ? 0.8 : y < 21 ? 0.25 : -0.55 + (x % 12 === 0 ? 0.3 : 0)))
  p.end()
  // Puerta con mirilla y dos peldaños.
  if (explored) {
    p.begin()
    p.area(110, B - 84, 143, B - 10, (x, y) => (x < 113 || x > 139 || y < B - 81 ? tone(DARK_STEEL, 0.2) : tone(LIT, 0.4 - (y - B + 84) * 0.01 + (x > 130 ? -0.25 : 0))))
    p.end()
    poly(p, [[141, B - 82], [154, B - 77], [154, B - 6], [141, B - 11]], (x, y) => tone(DARK_STEEL, 0.05 + ((y - B) % 24 === 0 ? -0.4 : 0) - (x - 141) * 0.03))
  } else {
    door(p, 126, B - 10, 28, 72, DARK_STEEL, { frame: STEEL, kind: 'panel' })
    pane(p, 118, B - 75, 15, 18, { frame: STEEL, broken: 0.42 })
  }
  for (const [x, y, w] of [[104, B - 10, 44], [98, B - 4, 56]] as const) {
    p.begin()
    p.area(x, y, x + w, y + 5, (px, py) => tone(STEEL, py === y ? 0.7 : py === y + 4 ? -0.6 : px % 5 < 2 ? -0.4 : 0.05))
    p.end()
  }
  pane(p, 60, 42, 38, 26, { frame: WHITE, cols: 2, sill: true, lit: explored, broken: explored ? 0 : 0.2 })
  pane(p, 160, 42, 34, 26, { frame: WHITE, cols: 2, sill: true, lit: explored, broken: explored ? 0 : 0.5 })
  // Radomo geodésico y placas solares.
  p.begin()
  p.area(62, 13, 102, 18, (x, y) => tone(STEEL, y === 13 ? 0.6 : -0.2 - (x - 62) * 0.008))
  p.end()
  dome(p, 82, 14, 17, 15, ramp('#e4eaf0', 0.9, '#7a8cb8', '#ffffff'), { ribs: 6, rings: 3, frame: ramp('#b4c0cf', 0.9, '#5a6a94', '#ffffff') })
  solar(p, 116, 18)
  solar(p, 160, 18)
  // Garita meteorológica: persianas blancas a la altura del pecho.
  for (const x of [13, 35] as const) post(p, x, B - 28, B + 1, 3, WHITE)
  bar(p, 14, B - 3, 35, B - 26, 1.6, WHITE)
  p.begin()
  p.area(8, B - 56, 41, B - 27, (x, y) => (x < 11 || x > 37 || y > B - 30 ? tone(WHITE, x < 11 ? 0.6 : -0.2) : tone(WHITE, (y - B + 56) % 4 === 0 ? 0.75 : (y - B + 56) % 4 === 3 ? -0.75 : 0.05 - (x - 11) * 0.008)))
  p.end()
  roof(p, 3, 45, B - 65, B - 56, 13, 'metal', WHITE)
  p.life.push(motion('sparkle', 116, 2, 84, 14, '#dff4ff', { s: 4 }), motion('sparkle', 68, 0, 28, 12, '#ffffff', { s: 8 }))
  for (const [x, s] of [[52, 13], [88, 11], [164, 12], [206, 14]] as const) plant(p, m, x, B + 1, s, x + 2)
}

function cabinLights(p: Stage, explored: boolean): void {
  // La consola sigue parpadeando tras el cristal.
  p.life.push(motion('glow', 177, 55, 38, 28, explored ? '#ffd27a' : '#6fe0ff', { s: 13 }))
  if (!explored) return
  p.glow(79, 55, 32, 26, LAMP, 0.3)
  p.glow(177, 55, 30, 26, LAMP, 0.3)
  p.glow(126, B - 44, 24, 46, LAMP, 0.28)
}

/** Pasarela aislada y módulo de laboratorio, sobre pilotes como la cabina. */
function annex(p: Stage, m: Mats, explored: boolean): void {
  for (const x of [52, 92, 140, 184] as const) {
    post(p, x, B - 13, B, 4, STEEL)
    p.begin()
    p.rect(x - 5, B - 1, 11, 2, tone(STEEL, 0.3))
    p.end()
  }
  // Fuelle corrugado de 2,2 m de alto, con una ventanilla.
  p.begin()
  p.area(-10, 30, 50, B - 12, (x, y) => tone(ramp('#c9d0d6', 1, '#4a5a84', '#ffffff'), (x % 8 < 3 ? 0.35 : x % 8 < 5 ? -0.1 : -0.6) - (y - 30) * 0.006 + (y < 34 ? 0.4 : 0) - (y > B - 18 ? 0.4 : 0)))
  p.end()
  pane(p, 12, 48, 15, 15, { frame: DARK_STEEL, lit: explored })
  // Módulo: esquinas redondeadas, franja roja y tres ojos de buey.
  p.begin()
  p.area(44, 16, 196, B - 10, (x, y) => {
    const ex = Math.max(0, 54 - x, x - 185)
    const ey = Math.max(0, 27 - y, y - (B - 21))
    if (Math.hypot(ex, ey) > 10.5) return null
    const u = (x - 44) / 152
    const seam = (x - 44) % 38 === 0
    const band = y > B - 40 && y < B - 30
    const n = p.fbm(x, y, 13, 31)
    return tone(n > 0.67 ? RUST : band ? RED : WHITE, 0.3 - u * 0.3 - (y - 16) * 0.004 + (seam ? -0.55 : (x - 44) % 38 === 1 ? 0.3 : 0) + (y < 20 ? 0.4 : 0) - (y > B - 16 ? 0.5 : 0))
  })
  p.end()
  for (const x of [72, 168] as const) {
    p.begin()
    p.area(x - 17, 34, x + 18, 69, (px, py) => {
      const d = Math.hypot(px - x, py - 51)
      if (d > 16.5) return null
      if (d > 12.5) return tone(DARK_STEEL, -((px - x) + (py - 51)) / 40)
      if (explored) return tone(LIT, 0.55 - d * 0.03)
      const s = (px - x + py - 51) / 12
      return p.noise(px, py, 4, x) > (x > 100 ? 0.52 : 0.8) ? tone(DARK, 0.1) : tone(GLASS, -0.45 + (s > -0.9 && s < -0.4 ? 1 : 0))
    })
    p.end({ ink: 0.55, shadow: 0.2 })
  }
  // Esclusa central con escalerilla.
  p.begin()
  p.area(103, B - 84, 138, B - 10, (x, y) => {
    const e = x < 106 || x > 134 || y < B - 81
    if (e) return tone(DARK_STEEL, x < 106 || y < B - 82 ? 0.45 : -0.3)
    return explored ? tone(LIT, 0.45 - (y - B + 81) * 0.01) : tone(BLUE, 0.1 - (x - 106) * 0.018 + ((y - B) % 24 === 0 ? -0.5 : 0) + (Math.hypot(x - 120, y - B + 62) < 6 ? -1 : 0))
  })
  p.end()
  if (!explored) p.rect(129, B - 46, 2, 9, tone(STEEL, 0.8))
  for (const [x, y, w] of [[98, B - 10, 46], [92, B - 4, 58]] as const) {
    p.begin()
    p.area(x, y, x + w, y + 5, (px, py) => tone(STEEL, py === y ? 0.7 : py === y + 4 ? -0.6 : px % 5 < 2 ? -0.4 : 0.05))
    p.end()
  }
  // Cubierta: chimenea de la estufa, claraboya y antena de látigo.
  post(p, 64, 2, 17, 6, STEEL, { bands: 5 })
  p.begin()
  p.rect(59, 0, 11, 3, tone(DARK_STEEL, 0.4))
  p.end()
  dome(p, 120, 17, 15, 9, ramp('#bfe4f0', 1, '#3a6a9a', '#ffffff'), { ribs: 5, rings: 2, frame: STEEL, lit: explored })
  for (const x of [152, 172] as const) bar(p, x, 17, x + 5, -6, 1.2, STEEL)
  if (m.cap && (m.plant === 'pine' || m.plant === 'salt')) for (let i = 0; i < 6; i++) ball(p, 58 + i * 25, 17, 11, 3, m.cap, { end: { ink: 0.3, shadow: 0.2 } })
  // Bombonas y leña bajo el suelo elevado.
  for (let k = 0; k < 3; k++) barrel(p, 206 + k * 10, B + 1, 9, 30, k === 1 ? RED : BLUE, { hoops: STEEL })
  for (const [x, s] of [[4, 13], [34, 11], [156, 12], [196, 13]] as const) plant(p, m, x, B + 1, s, x + 6)
}

function annexLights(p: Stage, explored: boolean): void {
  p.life.push(motion('glow', 72, 51, 30, 30, explored ? '#ffd27a' : '#6fe0ff', { s: 9 }))
  if (!explored) return
  p.life.push(motion('smoke', 64, 0, 10, 22, '#c0c6d0', { c2: '#9aa2b0', s: 3 }))
  for (const x of [72, 120, 168] as const) p.glow(x, 54, 28, 26, LAMP, 0.26)
}

/** Torre del radar: radomo de 2,6 m sobre celosía. */
function radome(p: Stage, m: Mats): void {
  rock(p, 104, B + 2, 26, 26, m.strata?.[1] ?? m.rock, 12, { cap: m.cap })
  for (const x of [16, 78] as const) wall(p, x - 9, B - 9, x + 10, B + 1, 'concrete', CONCRETE, { size: 12, dirt: 0.7, dirtRamp: m.turf, seed: x })
  for (const [a, b] of [[16, 28], [78, 66]] as const) bar(p, a, B - 9, b, 56, 4, STEEL)
  for (const [y0, y1] of [[B - 12, 84], [84, 58]] as const) {
    const at = (y: number, s: number): number => 47 + s * (19 + ((y - 56) / (B - 65)) * 12)
    bar(p, at(y0, -1), y0, at(y1, 1), y1, 1.8, STEEL)
    bar(p, at(y0, 1), y0, at(y1, -1), y1, 1.8, STEEL)
    bar(p, at(y1, -1), y1, at(y1, 1), y1, 2.2, STEEL)
  }
  for (const x of [43, 51] as const) bar(p, x, 58, x, B, 1.4, WHITE, { ink: 0.5, shadow: 0 })
  for (let y = 62; y < B; y += 6) p.rect(43, y, 9, 1, tone(WHITE, 0.4))
  p.begin()
  p.area(12, 50, 83, 57, (x, y) => tone(DARK_STEEL, y === 50 ? 0.7 : y < 54 ? (x % 5 < 2 ? -0.4 : 0.1) : -0.7))
  p.end()
  rail(p, 14, 80, 50, 13, STEEL, 11)
  ball(p, 47, 24, 27, 26, ramp('#e8edf2', 0.9, '#7a8cb8', '#ffffff'), {
    tex: (x, y) => ((x * 0.87 + y * 0.5) % 13 < 1 || (x * 0.87 - y * 0.5 + 200) % 13 < 1 ? -0.3 : (p.fbm(x, y, 11, 5) - 0.5) * 0.4),
    color: (x, y) => (Math.hypot((x - 60) / 8, (y - 32) / 6) + (p.noise(x, y, 4, 9) - 0.5) * 0.8 < 0.9 ? DARK : null),
  })
  p.life.push(motion('beacon', 47, -1, 22, 22, '#ff5a4a', { c2: '#ffe0d0', s: 4 }), motion('beacon', 60, 32, 12, 12, '#6fe0ff', { c2: '#ffffff', s: 1 }))
  for (const [x, s] of [[2, 14], [34, 11], [66, 12]] as const) plant(p, m, x, B + 1, s, x + 14)
}

/** Aerogenerador de 2,8 m de diámetro que nadie ha parado, y jardín de instrumentos con el globo sonda. */
function instruments(p: Stage, m: Mats, explored: boolean): void {
  rock(p, 288, B + 2, 24, 22, m.strata?.[0] ?? m.rock, 5, { cap: m.cap })
  tall(p, m, 292, B, 70, 8)
  // Mástil de instrumentos arriostrado: veleta y anemómetro de cazoletas.
  for (const x of [222, 274] as const) cable(p, 248, 34, x, B, 0, rgb('#8a94a4'))
  post(p, 248, 6, B + 1, 3, WHITE, { bands: 18 })
  bar(p, 232, 14, 264, 14, 1.6, STEEL)
  for (const [x, c] of [[233, RED], [263, WHITE]] as const) {
    bar(p, x, 14, x, 6, 1.4, STEEL)
    p.life.push(motion('cups', x, 5, 6, 5, hex(c[4]), { c2: hex(c[2]), s: x % 5 }))
  }
  p.life.push(motion('vane', 249, 25, 10, 8, hex(AMBER[4]), { c2: hex(AMBER[2]), s: 2 }))
  // Aerogenerador: torre cónica y góndola; las palas giran aparte.
  post(p, 190, 44, B + 1, 6, WHITE, { bands: 30 })
  p.begin()
  p.area(182, 38, 206, 48, (x, y) => (Math.abs(y - 42.5) > 5.5 - Math.max(0, x - 198) * 0.6 ? null : tone(WHITE, 0.4 - (y - 38) * 0.1)))
  p.end()
  p.life.push(motion('fan', 184, 43, 40, 40, hex(WHITE[5]), { c2: hex(WHITE[3]), z: 2 }))
  // Pluviómetro y globo sonda.
  post(p, 222, B - 18, B + 1, 3, STEEL)
  barrel(p, 222, B - 17, 11, 17, STEEL)
  barrel(p, 268, B + 1, 11, 34, RED, { hoops: WHITE })
  if (explored) {
    const probe = p.part(B - 32, 5, 2.7)
    ball(probe, 282, 32, 17, 20, ramp('#f4ead0', 0.9, '#8a7ab0', '#ffffff'), { gloss: 1 })
    poly(probe, [[279, 52], [285, 52], [283, 56], [281, 56]], ramp('#f4ead0'))
    cable(probe, 282, 56, 276, 86, 3, ROPE)
    crate(probe, 276, 96, 12, 10, RED, 3)
    cable(probe, 276, 96, 268, B - 32, 2, ROPE)
  } else {
    p.begin()
    p.area(256, B - 11, 299, B + 1, (x, y) => (Math.hypot((x - 280) / 19, (y - B) / 10) + (p.noise(x, y, 7, 3) - 0.5) * 0.4 < 1 ? tone(ramp('#e0d2b0'), p.relief(x, y, 7, 5) * 2 + 0.1) : null))
    p.end()
  }
  for (const [x, s] of [[206, 13], [236, 12], [300, 14]] as const) plant(p, m, x, B + 1, s, x + 2)
  if (explored) flag(p, 236, B)
}

/** Estación Meteorológica: cabina, laboratorio, torre del radar y jardín de instrumentos; 20 m de instalaciones. */
export function stationParts(m: Mats, explored: boolean): readonly Part[] {
  return [
    { x: 206, paint: (p) => annex(p, m, explored), light: (p) => annexLights(p, explored) },
    { x: 0, paint: (p) => cabin(p, m, explored), light: (p) => cabinLights(p, explored) },
    { x: 436, paint: (p) => radome(p, m) },
    { x: 384, paint: (p) => instruments(p, m, explored), light: (p) => p.life.push(motion('beacon', 248, 4, 24, 24, '#ff5a4a', { c2: '#ffe0d0', s: 1 })) },
  ]
}
