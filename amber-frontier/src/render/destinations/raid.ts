import { RAID } from '../../game/config'
import { AMBER, ball, bar, barrel, board, cable, CONCRETE, crate, DARK_STEEL, dome, door, GLASS, LIT, OAK, pane, PINE, poly, post, rail, roof, RUST, STEEL, truss, wall, WHITE } from '../art/build'
import { limb, mass, rock } from '../art/nature'
import { ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import type { RaidKind } from '../../game/endgame/Challenge'
import { motion } from '../Motion'
import { crack, HAZARD, hazard, LAMP, RED, ROPE, RUBBER, stain } from './decay'
import { B, DARK, plant, tall, type Mats } from './kit'
import { BLEED, type Part, type Stage } from './Stage'

/** (L4·74–75) Escenarios de las incursiones, a 35 px por metro: la Arena de Contención (18 m) y el Pozo de la Sima (17,7 m). */

const NAVY = ramp('#2f4a6a', 1, '#0d1430', '#cfe6ff')
const COPPER = ramp('#c87840', 1, '#4a1c24', '#ffe0b0')
const VOID = ramp('#141026', 0.5, '#04030c', '#3a2c5a')
/** Piel del animal que espera en la penumbra de la reja. */
const BEAST = ramp('#4c3f72', 1, '#1c1636', '#b7a4e6')
const COLD = rgb('#5fe3f4')
const HOT = rgb('#ff9a4a')

/** Pilotos del marcador de la Arena y escala del medidor del Pozo, en coordenadas de su módulo. */
const LAMPS = { x: 36, y: 85, gap: 13 } as const
const SCALE = { x: 424, y: 12, gap: 6, marks: 15 } as const

/** Media anchura de cada fila de un piloto de 9 px. */
const DISC: readonly number[] = [2, 3, 4, 4, 4, 4, 4, 3, 2]

function lamp(ctx: CanvasRenderingContext2D, x: number, y: number, col: string, shine: string): void {
  ctx.fillStyle = col
  for (let k = 0; k < 9; k++) {
    const h = DISC[k] ?? 0
    ctx.fillRect(x - h, y - 4 + k, h * 2 + 1, 1)
  }
  ctx.fillStyle = shine
  ctx.fillRect(x - 2, y - 3, 3, 2)
}

/**
 * Lo que marca la incursión en curso, sobre el dibujo horneado: en la Arena, un piloto verde por Jefe vencido y uno
 * ámbar que parpadea por el que está fuera; en el Pozo, la aguja en la oleada y una raya dorada en el récord.
 * `x`, `y` = esquina del destino.
 */
export function drawRaidGauge(ctx: CanvasRenderingContext2D, kind: RaidKind, wave: number, cleared: number, record: number, x: number, y: number, a: number, time: number): void {
  ctx.globalAlpha = a
  if (kind === 'rush') {
    for (let i = 0; i < RAID.rushBosses; i++) {
      const lx = x + LAMPS.x + i * LAMPS.gap
      if (i < cleared) lamp(ctx, lx, y + LAMPS.y, '#4ccf6c', '#d6ffe0')
      else if (i === wave - 1 && time % 0.8 < 0.55) lamp(ctx, lx, y + LAMPS.y, '#ffb02e', '#fff0c0')
    }
  } else {
    // La ventana del medidor abarca 15 oleadas y baja con el equipo.
    const base = Math.floor((wave - 1) / SCALE.marks) * SCALE.marks
    const best = record - base
    if (best > 0 && best <= SCALE.marks) {
      ctx.fillStyle = '#fde047'
      ctx.fillRect(x + SCALE.x + 11, y + SCALE.y + best * SCALE.gap - 1, 28, 2)
    }
    const ny = y + SCALE.y + (wave - base) * SCALE.gap + (time % 2 < 1 ? 0 : 1)
    for (let k = 0; k < 9; k++) {
      const w = 2 + (4 - Math.abs(k - 4)) * 4
      ctx.fillStyle = k < 4 ? '#ff8a5a' : '#d8362e'
      ctx.fillRect(x + SCALE.x + 40 - w, ny - 4 + k, w, 1)
    }
  }
  ctx.globalAlpha = 1
}

/** Reja del suelo con su canal de desagüe. */
function apron(p: Painter, x0: number, x1: number, seed: number): void {
  p.begin()
  p.area(x0, B - 4, x1, B + 1, (x, y) => tone(CONCRETE, (y === B - 4 ? 0.6 : 0) - ((x - x0) % 46 === 0 ? 0.9 : 0) + (p.noise(x, y, 5, seed) - 0.5) * 0.6))
  p.end({ ink: 0.35, shadow: 0 })
}

/** Rotativo de emergencia sobre su soporte. */
function siren(p: Stage, x: number, y: number, s: number): void {
  p.begin()
  p.rect(x - 4, y, 9, 3, tone(DARK_STEEL, 0.3))
  p.end()
  ball(p, x, y - 3, 3.4, 4, ramp('#ff5a3c', 1, '#7a1020', '#ffe0d0'), { base: y })
  p.life.push(motion('beacon', x, y - 3, 34, 30, '#ff5a3c', { c2: '#ffe6d8', s }))
}

/** Puesto de mando blindado: ventanal corrido, consolas encendidas y el marcador de rondas. */
function bunker(p: Stage, m: Mats): void {
  apron(p, 0, 170, 3)
  wall(p, 10, 22, 160, B - 3, 'concrete', CONCRETE, { size: 30, dirt: 0.5, dirtRamp: m.turf, seed: 21 })
  // Contrafuertes inclinados.
  for (const x of [10, 150] as const) {
    const s = x === 10 ? -1 : 1
    const a = x === 10 ? x : x + 10
    poly(p, [[a, 34], [a + s * 11, B - 3], [a, B - 3]], (px, py) => tone(CONCRETE, (s < 0 ? 0.45 : -0.45) + (p.noise(px, py, 5, 2) - 0.5) * 0.4))
  }
  // Losa volada con franja de peligro.
  p.begin()
  p.area(2, 13, 168, 23, (x, y) => tone(DARK_STEEL, y === 13 ? 0.8 : y < 16 ? 0.35 : -0.3 + (x % 14 === 0 ? 0.35 : 0)))
  p.end()
  hazard(p, 3, 167, 18, 4)
  // Ventanal blindado de 3 m con dos operadores al otro lado.
  p.begin()
  p.area(24, 32, 132, 66, (x, y) => {
    if (x < 27 || x > 128 || y < 35 || y > 62) return tone(DARK_STEEL, x < 27 || y < 35 ? 0.45 : -0.35)
    if ((x - 27) % 34 < 2) return tone(DARK_STEEL, 0.1)
    const g = (x + y * 1.4) % 46
    return g < 5 ? tone(GLASS, 0.7) : tone(LIT, 0.15 - (y - 35) * 0.024 + (g > 24 && g < 27 ? 0.3 : 0))
  })
  p.end()
  for (const [x, c] of [[50, RED], [98, NAVY]] as const) {
    p.begin()
    p.area(x - 8, 46, x + 9, 63, (px, py) => (Math.hypot((px - x) / 8.5, (py - 63) / 13) < 1 ? tone(c, -0.35 - (px - x) * 0.03) : null))
    p.area(x - 4, 38, x + 5, 48, (px, py) => (Math.hypot((px - x) / 4.2, (py - 43) / 5) < 1 ? tone(ramp('#d79a6c'), -0.1 - (px - x) * 0.05) : null))
    p.area(x - 5, 37, x + 6, 42, (px, py) => (Math.hypot((px - x) / 5, (py - 42) / 5) < 1 ? tone(HAZARD, 0.1 - (px - x) * 0.05) : null))
    p.end({ ink: 0.5, shadow: 0 })
  }
  // Alféizar con pantallas.
  p.begin()
  p.area(22, 63, 134, 69, (x, y) => tone(STEEL, y === 63 ? 0.7 : y > 66 ? -0.5 : 0.05 + (x % 34 === 0 ? -0.5 : 0)))
  p.end()
  for (const x of [70, 118] as const) p.life.push(motion('glow', x, 58, 26, 18, '#6fe0ff', { s: x % 7 }))
  // Marcador de 5 rondas, apagado: los pilotos los enciende `drawRaidGauge`.
  board(p, 26, 75, 74, 20, NAVY, DARK_STEEL)
  for (let i = 0; i < RAID.rushBosses; i++) {
    p.begin()
    p.area(LAMPS.x + i * LAMPS.gap - 5, LAMPS.y - 6, LAMPS.x + i * LAMPS.gap + 6, LAMPS.y + 6, (x, y) => (Math.hypot(x - LAMPS.x - i * LAMPS.gap, y - LAMPS.y) < 4.6 ? tone(DARK_STEEL, -0.1 - (y - LAMPS.y) * 0.08) : null))
    p.end({ ink: 0.5, shadow: 0 })
  }
  door(p, 138, B - 3, 27, 73, DARK_STEEL, { frame: HAZARD, kind: 'panel' })
  crack(p, 106, 72, 20, 4, CONCRETE)
  stain(p, 18, 24, 10, 34, '#4a3a34')
  siren(p, 22, 13, 2)
  // Foco sobre mástil inclinado hacia el portón.
  bar(p, 150, 13, 156, -2, 2.4, STEEL)
}

/** Portón principal: 7 m de luz por 2,9 m de alto, barrotes de acero y algo que respira detrás. */
function gate(p: Stage, m: Mats): void {
  apron(p, 0, 300, 9)
  // Hueco oscuro.
  p.area(36, 16, 264, B - 3, (x, y) => tone(VOID, -0.4 + Math.max(0, 1 - Math.abs(x - 150) / 120) * 0.35 + (y > B - 22 ? (y - B + 22) * 0.02 : 0)))
  // Silueta enorme al fondo: lomo y cabeza de un carnívoro de 2,6 m.
  p.area(70, 20, 262, B - 3, (x, y) => {
    const back = 44 + Math.pow(Math.abs(x - 196) / 62, 2) * 20
    const body = x > 142 && y > back
    const neck = x > 112 && x <= 156 && y > 34 + Math.pow((x - 128) / 26, 2) * 8 && y < 70 + (x - 112) * 0.7
    const head = Math.hypot((x - 112) / 31, (y - 46) / 15) < 1 && !(x < 108 && y > 50 && y < 53)
    const legs = y > 84 && ((x > 168 && x < 186) || (x > 214 && x < 234))
    if (!body && !neck && !head && !legs) return null
    const top = body && !neck && y < back + 3 ? 0.8 : head && y < 36 ? 0.55 : 0
    return tone(BEAST, -0.25 + top - (y - 40) * 0.008 + (p.noise(x, y, 6, 3) - 0.5) * 0.5 + (body && (x + Math.round(p.noise(x, y, 8, 5) * 9)) % 17 < 5 && y < 74 ? -0.4 : 0))
  })
  // Dientes en la boca entreabierta.
  for (let k = 0; k < 6; k++) p.area(85 + k * 4, 50, 88 + k * 4, 53, (x, y) => (x - 85 - k * 4 < 3 - (y - 50) ? tone(WHITE, -0.4) : null))
  p.life.push(motion('glint', 104, 41, 5, 4, '#ffcf4a', { s: 3 }), motion('glow', 104, 41, 18, 14, '#ff8a2a', { s: 6 }), motion('smoke', 82, 52, 12, 14, '#9a8fb0', { c2: '#6a5f88', s: 5 }))
  // Barrotes de 12 cm y travesaños.
  for (let x = 48; x < 260; x += 21) post(p, x, 14, B - 3, 5, STEEL, { bands: 26 })
  for (const y of [40, 78] as const) {
    p.begin()
    p.area(37, y, 263, y + 6, (x, yy) => tone(DARK_STEEL, yy === y ? 0.75 : yy === y + 5 ? -0.7 : (x - 37) % 21 === 10 ? 0.7 : 0))
    p.end()
  }
  // Jambas de hormigón con guías y pistones hidráulicos.
  for (const s of [0, 1] as const) {
    const x = s === 0 ? 8 : 262
    wall(p, x, 6, x + 30, B - 3, 'concrete', CONCRETE, { size: 28, dirt: 0.4, dirtRamp: m.turf, seed: 30 + s })
    hazard(p, s === 0 ? x + 23 : x + 2, s === 0 ? x + 29 : x + 8, 8, B - 12)
    const px = s === 0 ? x + 11 : x + 19
    post(p, px, 24, B - 26, 9, HAZARD, { bands: 40 })
    post(p, px, 10, 40, 4, WHITE)
    p.begin()
    p.rect(px - 7, B - 28, 15, 9, tone(DARK_STEEL, 0.2))
    p.rect(px - 7, B - 28, 15, 1, tone(DARK_STEEL, 0.9))
    p.end()
  }
  // Dintel de celosía con el riel del portón.
  truss(p, 4, 7, 296, 7, 13, 13, STEEL, 15)
  board(p, 104, 0, 92, 14, HAZARD, RUBBER)
  for (let k = 0; k < 5; k++) p.area(116 + k * 15, 3, 128 + k * 15, 11, (x, y) => (Math.abs(x - 122 - k * 15) + (y - 3) * 0.75 < 6 && Math.abs(x - 122 - k * 15) + (y - 3) * 0.75 > 3 ? tone(RUBBER, -0.2) : null))
  siren(p, 24, 6, 5)
  siren(p, 276, 6, 9)
  // Marcas de garras en el travesaño y en el suelo.
  for (let k = 0; k < 4; k++) p.line(214 + k * 6, 40, 206 + k * 6, 60, 1.2, tone(WHITE, 0.5), 0.75)
}

/** Diana de contrachapado con forma de carnívoro, agujereada y sobre su pie. */
function dummy(p: Painter, x: number, s: number, seed: number): void {
  for (const d of [-0.3, 0.32] as const) limb(p, [[x + d * 60 * s, B - 18 * s], [x + d * 82 * s, B]], 3, 3, PINE, seed, { bark: 0.4 })
  const pts: (readonly [number, number])[] = [[-44, -56], [-40, -66], [-24, -70], [-12, -62], [4, -52], [28, -50], [58, -62], [34, -40], [22, -32], [22, -12], [12, -12], [10, -28], [-4, -28], [-6, -12], [-16, -12], [-14, -34], [-20, -46], [-38, -50]]
  poly(p, pts.map(([a, b]) => [x + a * s, B + b * s] as const), (px, py) => {
    const d = Math.hypot(px - x - 4 * s, py - B + 42 * s)
    if (d < 10 * s) return tone(d < 3.4 * s ? RED : d < 6.8 * s ? WHITE : RED, 0.25)
    if (p.noise(px, py, 4, seed) > 0.86) return tone(DARK, 0)
    return tone(PINE, 0.25 - (py - B + 70 * s) * 0.006 + (Math.round(py) % 9 === 0 ? -0.35 : 0))
  })
  p.rect(x - 32 * s, B - 63 * s, 3, 3, tone(DARK, 0))
}

/** Campo de tiro y grada: dianas, valla electrificada, neumáticos y focos. */
function range(p: Stage, m: Mats): void {
  apron(p, 0, 176, 5)
  tall(p, m, 176, B, 84, 4)
  // Grada de tres filas con cubierta de lona.
  for (let k = 0; k < 3; k++) {
    const y = B - 24 - k * 15
    const x0 = 84 + k * 13
    p.begin()
    p.area(x0, y, 178, y + 4, (x, yy) => tone(PINE, yy === y ? 0.7 : yy === y + 3 ? -0.6 : (x - x0) % 31 === 0 ? -0.7 : 0.05))
    p.end()
    for (let x = x0 + 5; x < 178; x += 24) bar(p, x, y + 4, x, B, 1.8, STEEL)
  }
  for (const x of [88, 172] as const) post(p, x, 12, B, 3, STEEL)
  roof(p, 78, 182, 2, 15, 10, 'canvas', RED)
  // Valla de seguridad entre la grada y el campo.
  rail(p, 70, 178, B, 30, STEEL, 12, undefined, 2)
  for (const x of [70, 118, 166] as const) {
    p.begin()
    p.rect(x - 1, B - 34, 4, 4, tone(HAZARD, 0.4))
    p.end()
    p.life.push(motion('spark', x + 1, B - 32, 12, 8, '#bff4ff', { c2: '#ffffff', s: x % 9 }))
  }
  dummy(p, 38, 0.92, 7)
  // Neumáticos apilados y cajas de dardos.
  for (const [x, n] of [[108, 3], [124, 2]] as const) for (let k = 0; k < n; k++) ball(p, x, B - 4 - k * 8, 10, 4.6, RUBBER, { tex: (px, py) => (Math.hypot((px - x) / 5, (py - B + 6 + k * 8) / 2) < 1 ? -1.2 : (px + py) % 4 === 0 ? 0.4 : 0) })
  crate(p, 146, B + 1, 26, 18, OAK, 3)
  crate(p, 149, B - 17, 18, 13, HAZARD, 5)
  // Mástil con dos focos.
  post(p, 64, 4, B, 4, STEEL, { bands: 24 })
  for (const d of [-7, 7] as const) {
    p.begin()
    p.rect(64 + d - 5, 1, 11, 8, tone(DARK_STEEL, 0.2))
    p.rect(64 + d - 4, 3, 9, 5, tone(LIT, 0.8))
    p.end()
  }
  for (const [x, s] of [[4, 12], [92, 10], [170, 13]] as const) plant(p, m, x, B + 1, s, x + 3)
}

export function arenaParts(m: Mats): readonly Part[] {
  return [
    { x: 452, paint: (p) => range(p, m), light: (p, night) => { if (night) for (const d of [-7, 7] as const) p.life.push(motion('beam', 64 + d, 7, 40, 100, '#ffe9b0', { s: d + 9 })) } },
    { x: 160, paint: (p) => gate(p, m) },
    { x: 0, paint: (p) => bunker(p, m), light: (p) => { p.glow(78, 50, 62, 30, LAMP, 0.28) } },
  ]
}

// ---------------------------------------------------------------- Pozo de la Sima

/** Pared de basalto con vetas que brillan: el borde de la Sima. */
function rim(p: Stage, m: Mats): void {
  const W = p.w - BLEED
  mass(p, 0, W, (x) => 46 + Math.pow(Math.abs(x - 300) / 300, 1.5) * -34 + (p.noise(x, 0, 14, 4) - 0.5) * 12 + (x < 26 ? (26 - x) * 2.6 : 0), B + 1, m.rock, { relief: 10, seed: 14, gully: 0.5, end: { ink: 0.6, shadow: 0 } })
  // Columnas de basalto.
  p.glaze(0, 0, W, B, rgb('#1a1230'), (x, y) => (p.has(x, y) ? ((x + Math.round(p.noise(x, 1, 9, 6) * 6)) % 15 < 2 ? 0.34 : 0) : 0))
  for (const [x, y, n] of [[34, 30, 40], [120, 48, 34], [478, 40, 44], [566, 26, 50]] as const) {
    let px = x
    for (let k = 0; k < n; k++) {
      px += (p.noise(k, x, 3, 2) - 0.5) * 2.6
      if (!p.has(px, y + k)) continue
      p.put(px, y + k, COLD)
      p.put(px + 1, y + k, rgb('#1f8fb4'))
    }
    p.life.push(motion('glow', x, y + n / 2, 26, 50, '#3fd6ee', { s: x % 11 }))
  }
}

/** Boca del pozo, de 7 m: el resplandor sube del fondo y la escalera de caracol se pierde en él. */
function mouth(p: Stage): void {
  p.area(0, 34, 250, B + 1, (x, y) => {
    const e = Math.abs(x - 125) / (118 - Math.max(0, 52 - y) * 1.5)
    if (e >= 1) return null
    const d = (y - 34) / (B - 34)
    const n = (p.noise(x, y, 9, 8) - 0.5) * 0.35
    const deep = tone(VOID, 0.1 - d * 0.5 + n)
    const lum = Math.max(0, d - 0.35) * Math.max(0, 1 - e * 0.8) * 1.1
    return [deep[0] + (COLD[0] - deep[0]) * lum * 0.55, deep[1] + (COLD[1] - deep[1]) * lum * 0.8, deep[2] + (COLD[2] - deep[2]) * lum * 0.85]
  })
  // Anillos de entibación que se cierran con la profundidad.
  for (let k = 0; k < 4; k++) {
    const y = 52 + k * 15
    const half = 108 - k * 17
    p.begin()
    p.area(125 - half, y - 5, 125 + half + 1, y + 9, (x, py) => {
      const u = (x - 125) / half
      const c = y + Math.sqrt(Math.max(0, 1 - u * u)) * 6 - 3
      return Math.abs(py - c) < 1.7 - k * 0.2 ? tone(DARK_STEEL, 0.55 - k * 0.32 - u * 0.4 + (Math.round(Math.abs(x - 125)) % 17 === 0 ? 0.5 : 0)) : null
    })
    p.end({ ink: 0.5, shadow: 0 })
    for (const s of [-1, 1] as const) {
      const lx = 125 + s * (half - 10)
      p.rect(lx - 1, y + 1, 3, 3, tone(LIT, 0.8))
      p.glow(lx, y + 2, 9, 8, LAMP, 0.4)
    }
  }
  // Peldaños tallados en la pared izquierda.
  for (let k = 0; k < 9; k++) {
    p.begin()
    p.area(24 + k * 7, 54 + k * 7, 40 + k * 7 - k, 58 + k * 7, (_x, y) => tone(STEEL, y === 54 + k * 7 ? 0.6 - k * 0.1 : -0.3 - k * 0.08))
    p.end({ ink: 0.4, shadow: 0 })
  }
  p.life.push(
    motion('glow', 125, B - 6, 190, 74, '#3fd6ee', { s: 2 }), motion('glow', 125, B, 90, 40, '#c8fbff', { s: 5 }),
    motion('ember', 60, 40, 130, 74, '#7cf2ff', { c2: '#d8ffff', s: 4 }), motion('smoke', 96, B - 26, 60, 50, '#5a8ab0', { c2: '#3a5a88', s: 7 }),
  )
}

/** Castillete de extracción: caballetes, polea y la jaula que cuelga sobre el vacío. */
function headframe(p: Stage): void {
  // Brocal de hormigón a los dos lados.
  for (const [x, w] of [[-6, 34], [222, 38]] as const) {
    wall(p, x, B - 16, x + w, B + 1, 'concrete', CONCRETE, { size: 18, seed: x + 9 })
    hazard(p, x, x + w, B - 19, 4)
  }
  for (const [a, b] of [[8, 96], [28, 112], [244, 156], [226, 140]] as const) bar(p, a, B - 18, b, 10, 4, HAZARD)
  for (const t of [0.3, 0.62] as const) {
    const y = B - 18 - (B - 28) * t
    bar(p, 8 + 88 * t, y, 28 + 84 * t, y, 2, STEEL)
    bar(p, 226 - 86 * t, y, 244 - 88 * t, y, 2, STEEL)
  }
  truss(p, 84, 8, 168, 8, 10, 10, HAZARD, 12)
  // Rueda de polea y cables.
  p.life.push(motion('sheave', 126, 12, 11, 11, '#dfe8f2', { c2: '#8a98ac', s: 1 }))
  const cage = p.part(null, 1.4, 2.6)
  for (const d of [-7, 7] as const) cable(cage, 126 + d, 16, 126 + d, 40, 0, rgb('#dfe8f2'))
  // Jaula de 1,6 × 2,1 m, encendida.
  cage.begin()
  cage.area(98, 38, 155, 98, (x, y) => {
    if (y < 43 || y > 92) return tone(HAZARD, y === 38 || y === 93 ? 0.7 : y > 95 ? -0.6 : 0)
    if (x < 101 || x > 151) return tone(DARK_STEEL, x < 101 ? 0.6 : -0.2)
    if ((x - 98) % 9 === 0) return tone(STEEL, 0.2)
    return y < 60 ? tone(LIT, 0.35 - (y - 43) * 0.03) : tone(OAK, -0.1 - (y - 60) * 0.012 + (y % 8 === 0 ? -0.4 : 0))
  })
  cage.end()
  cage.life.push(motion('glow', 126, 56, 50, 40, '#ffd27a', { s: 8 }))
}

/** Limnímetro: columna graduada de 2,8 m con la aguja del récord, y la caseta del cabrestante. */
function winch(p: Stage, m: Mats): void {
  apron(p, 0, 196, 8)
  // Caseta de chapa con ventana y chimenea.
  wall(p, 52, 34, 158, B - 3, 'sheet', COPPER, { size: 5, wear: RUST, wearAmount: 0.3, seed: 12 })
  roof(p, 45, 165, 18, 35, 9, 'metal', DARK_STEEL)
  pane(p, 64, 46, 30, 24, { frame: WHITE, cols: 2, lit: true, sill: true })
  door(p, 130, B - 3, 28, 72, NAVY, { frame: STEEL, kind: 'panel', lit: true })
  post(p, 146, 2, 24, 6, DARK_STEEL)
  p.life.push(motion('smoke', 146, 0, 12, 22, '#b8b4c8', { c2: '#8a86a4', s: 6 }))
  // Tambor de cable en el alero.
  for (const d of [-13, 13] as const) ball(p, 78 + d, B - 17, 4, 15, HAZARD)
  p.begin()
  p.area(68, B - 27, 89, B - 7, (x, y) => tone(STEEL, 0.7 - Math.abs(y - B + 20) * 0.08 + ((x + y) % 3 === 0 ? -0.5 : 0)))
  p.end()
  // Medidor de profundidad: escala y marcas cada 5; la aguja la mueve `drawRaidGauge`.
  board(p, 8, 4, 34, B - 8, NAVY, STEEL)
  for (let k = 0; k <= SCALE.marks; k++) {
    const y = SCALE.y + k * SCALE.gap
    p.rect(13, y, k % 5 === 0 ? 12 : 6, 1, tone(k % 5 === 0 ? AMBER : WHITE, 0.5))
    if (k % 5 === 0) p.rect(28, y - 2, 7, 5, tone(AMBER, 0.3 - k * 0.03))
  }
  // Bombonas, faroles y un carro de mineral.
  for (const [x, r] of [[170, RED], [181, WHITE]] as const) barrel(p, x, B + 1, 10, 32, r as Ramp, { hoops: STEEL })
  for (const [x, s] of [[48, 13], [160, 12], [192, 15]] as const) plant(p, m, x, B + 1, s, x + 1)
}

/** Lado izquierdo: pasarela de acceso, generador y el cartel de aviso. */
function landing(p: Stage, m: Mats): void {
  apron(p, 0, 178, 6)
  tall(p, m, 12, B, 86, 5)
  rock(p, 26, B + 2, 26, 30, m.rock, 9)
  // Generador sobre patines, con su tubo de escape.
  wall(p, 58, B - 44, 124, B - 6, 'panel', HAZARD, { size: 22, eave: 4, seed: 6 })
  p.area(64, B - 38, 88, B - 14, (_x, y) => tone(DARK_STEEL, (y - B + 38) % 4 < 2 ? 0.2 : -0.6))
  pane(p, 98, B - 38, 18, 11, { frame: DARK_STEEL, lit: true })
  for (const x of [62, 118] as const) p.rect(x - 4, B - 6, 11, 5, tone(DARK_STEEL, 0))
  bar(p, 112, B - 44, 112, B - 60, 4, DARK_STEEL)
  p.life.push(motion('smoke', 112, B - 62, 10, 22, '#a8a4bc', { c2: '#7a7694', s: 2 }))
  cable(p, 122, B - 30, 186, B - 12, 8, rgb('#2a2638'))
  // Baliza con cúpula y barandilla junto al borde.
  rail(p, 128, 178, B - 3, 34, STEEL, 10, undefined, 2)
  dome(p, 148, B - 37, 7, 7, ramp('#ffb04a', 1, '#8a3a14', '#fff0c0'), { ribs: 3, rings: 1, frame: DARK_STEEL, lit: true })
  p.life.push(motion('beacon', 148, B - 41, 30, 26, '#ffb04a', { c2: '#fff0c8', s: 7 }))
  // Cartel triangular de peligro.
  post(p, 40, B - 62, B, 3, STEEL)
  poly(p, [[40, B - 92], [22, B - 60], [58, B - 60]], (x, y) => {
    const e = Math.min(y - (B - 92) - Math.abs(x - 40) * 1.78, B - 60 - y)
    return tone(e < 3 ? RUBBER : HAZARD, 0.3)
  })
  p.rect(39, B - 80, 3, 10, tone(RUBBER, -0.2))
  p.rect(39, B - 67, 3, 3, tone(RUBBER, -0.2))
  cable(p, 124, B - 38, 200, 30, 10, ROPE, 0.6)
  for (const [x, s] of [[4, 13], [54, 11]] as const) plant(p, m, x, B + 1, s, x + 6)
}

export function shaftParts(m: Mats): readonly Part[] {
  return [
    { x: 0, paint: (p) => rim(p, m) },
    { x: 172, paint: (p) => mouth(p) },
    { x: 172, paint: (p) => headframe(p) },
    { x: 0, paint: (p) => landing(p, m), light: (p) => p.glow(107, B - 32, 22, 16, LAMP, 0.3) },
    { x: 424, paint: (p) => winch(p, m), light: (p) => { p.glow(79, 58, 30, 24, LAMP, 0.32); p.glow(27, 62, 20, 40, HOT, 0.16) } },
  ]
}
