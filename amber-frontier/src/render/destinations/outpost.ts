import type { PlayableBiomeId } from '../../game/world/biomes'
import { hash } from '../sprites/dino/Raster'
import { AMBER, ball, bar, barrel, board, cable, CONCRETE, crate, DARK_STEEL, GLASS, LIT, OAK, pane, PINE, poly, post, roof, RUST, STEEL, truss, wall, WHITE } from '../art/build'
import { fernBush, treeFern } from '../art/flora'
import { clamp, hex, ramp, rgb, tone, type Painter } from '../art/Painter'
import { motion } from '../Motion'
import { B, DARK, flag, ivy, lantern, plant, skull, tall, type Mats } from './kit'
import { boarded, BRICK, crack, dishArt, GREEN, HAZARD, hazard, LAMP, RED, RUBBER, stain } from './decay'
import type { Part, Stage } from './Stage'

/** Laboratorio principal, con su caseta del generador. */
function lab(p: Stage, m: Mats, biome: PlayableBiomeId, explored: boolean): void {
  // Caseta del generador, de chapa.
  wall(p, 3, 48, 58, B + 1, 'sheet', GREEN, { size: 5, wear: RUST, wearAmount: 0.42, dirt: 0.7, seed: 5 })
  roof(p, 0, 58, 42, 48, 2, 'metal', DARK_STEEL, { seed: 3 })
  post(p, 16, 22, 43, 5, RUST, { bands: 6 })
  p.begin()
  p.rect(12, 20, 9, 3, tone(RUST, 0.4))
  p.end()
  p.begin()
  p.area(12, 60, 46, 86, (x, y) => (x < 14 || x > 43 || y < 62 || y > 83 ? tone(DARK_STEEL, x < 14 || y < 62 ? 0.4 : -0.4) : tone(DARK_STEEL, (y - 62) % 4 < 2 ? -0.9 : 0.15)))
  p.end()
  hazard(p, 4, 57, B - 9, 7)
  bar(p, 46, 92, 60, 92, 3.4, RUST)
  // Cuerpo principal.
  wall(p, 54, 27, 238, B + 1, 'concrete', CONCRETE, { size: 30, eave: 9, wear: BRICK, wearAmount: 0.34, dirt: 0.75, dirtRamp: m.plant === 'reef' ? m.leaf : m.turf, seed: 8 })
  for (const [x, y, h] of [[70, 76, 24], [96, 76, 18], [190, 76, 26], [212, 76, 20], [126, 40, 14]] as const) stain(p, x, y, 6, h, '#5a4a44')
  crack(p, 108, 34, 40, 3, CONCRETE)
  crack(p, 226, 44, 50, 9, CONCRETE)
  // Azotea: losa, climatizador y depósito sobre bastidor.
  p.begin()
  p.area(47, 20, 246, 28, (x, y) => tone(CONCRETE, y === 20 ? 0.75 : y < 24 ? 0.2 - (x - 47) * 0.0015 + (p.noise(x, y, 7, 2) - 0.5) * 0.5 : -0.65))
  p.end()
  for (const x of [80, 122] as const) post(p, x, 12, 20, 3, DARK_STEEL)
  p.begin()
  p.area(72, -1, 131, 14, (x, y) => {
    const e = Math.min(x - 72, 130 - x)
    const c = e < 5 ? 5 - e : 0
    const v = (y - 6) / 7.5
    if (Math.abs(y - 6) > 7.5 - c * 0.7) return null
    return tone(p.noise(x, y, 6, 4) > 0.68 ? RUST : STEEL, -v * 0.75 + (e % 18 === 8 ? -0.5 : 0) + 0.1)
  })
  p.end()
  wall(p, 184, 7, 210, 20, 'panel', WHITE, { size: 13, wear: RUST, wearAmount: 0.25 })
  ball(p, 197, 13, 5, 5, DARK_STEEL, { l: -0.2, end: { ink: 0.4, shadow: 0 } })
  p.life.push(motion('fan', 197, 13, 4, 4, hex(WHITE[4]), { c2: hex(WHITE[2]) }))
  // Ventanas: la izquierda con persiana o tablones; la derecha rota.
  pane(p, 66, 48, 36, 26, { frame: STEEL, cols: 3, sill: true, lit: explored, broken: explored ? 0 : 0.35 })
  if (!explored) boarded(p, 66, 48, 36, 26)
  pane(p, 182, 48, 36, 26, { frame: STEEL, cols: 3, rows: 2, sill: true, lit: explored, broken: explored ? 0 : 0.52 })
  // Puerta doble: una hoja abierta deja ver el laboratorio.
  p.begin()
  p.area(118, B - 77, 164, B + 1, (x, y) => {
    if (x < 121 || x > 160 || y < B - 74) return tone(DARK_STEEL, x < 121 || y < B - 75 ? 0.35 : -0.35)
    if (explored) return tone(LIT, 0.35 - (y - B + 74) * 0.012 + (y > B - 6 ? -0.5 : 0))
    return y > B - 7 ? tone(CONCRETE, -0.9) : (x + y) % 23 === 0 ? tone(DARK, 0.5) : tone(DARK, -0.4)
  })
  p.end()
  // Estantería al fondo.
  for (const y of [B - 52, B - 34, B - 16] as const) {
    p.rect(122, y, 17, 2, explored ? tone(OAK, 0) : tone(DARK, 0.3))
    for (let k = 0; k < 4; k++) p.rect(124 + k * 4, y - 6 + (k % 2), 2, 6 - (k % 2), explored ? tone([GLASS, RED, AMBER, GREEN][k] ?? GLASS, 0.2) : tone(DARK, 0.6))
  }
  // Hoja derecha, de acero, entornada; la izquierda cuelga de una bisagra.
  wall(p, 140, B - 74, 161, B + 1, 'panel', DARK_STEEL, { size: 21, wear: RUST, wearAmount: 0.3, seed: 6 })
  pane(p, 146, B - 64, 9, 15, { frame: STEEL, lit: explored, broken: explored ? 0 : 0.4 })
  p.rect(143, B - 40, 2, 7, tone(STEEL, 0.7))
  poly(p, [[121, B - 74], [106, B - 68], [107, B + 1], [121, B - 1]], (x, y) => tone(DARK_STEEL, -0.35 + ((x + 200) % 7 === 0 ? -0.3 : 0) + (p.noise(x, y, 8, 5) > 0.66 ? 0.35 : 0)), { end: { ink: 0.6, shadow: 0.35 } })
  // Placa con la doble hélice.
  board(p, 116, B - 88, 50, 10, AMBER, OAK)
  for (let k = 0; k < 40; k++) {
    const s = Math.sin(k * 0.38)
    p.put(121 + k, B - 83 + s * 2.6, rgb('#5a2410'))
    p.put(121 + k, B - 83 - s * 2.6, rgb('#8a3a14'))
    if (k % 4 === 0 && Math.abs(s) > 0.3) for (let q = -Math.abs(s) * 2; q <= Math.abs(s) * 2; q++) p.put(121 + k, B - 83 + q, rgb('#8a3a14'))
  }
  // Bajante, escala y cableado.
  post(p, 174, 28, B + 1, 4, RUST, { bands: 22 })
  for (const x of [230, 237] as const) bar(p, x, 6, x, B, 1.4, STEEL, { ink: 0.5, shadow: 0.25 })
  for (let y = 9; y < B; y += 6) p.rect(230, y, 8, 1, tone(STEEL, 0.4))
  cable(p, 58, 40, 118, 34, 9, rgb('#20202e'))
  cable(p, 164, 34, 248, 30, 9, rgb('#20202e'))
  // El tendido hace corto junto a la puerta y el alero sigue goteando.
  p.life.push(motion('zap', 166, 36, 7, B - 38, '#8fe8ff', { c2: '#3aa8ff', s: 2 }), motion('drip', 111, 30, 1, B - 33, '#bfe8f4', { s: 3 }), motion('drip', 214, 30, 1, B - 33, '#bfe8f4', { s: 5 }))
  // La naturaleza se cobra el edificio.
  for (let i = 0; i < 12; i++) ivy(p, 56 + i * 15 + hash(i, 3) * 7, 22, 12 + hash(i, 6) * (i % 3 === 0 ? 62 : 26), m.leaf, i + 40)
  for (let i = 0; i < 8; i++) ball(p, 58 + i * 25 + hash(i, 2) * 9, 21, 7, 3.2, m.plant === 'pine' || m.plant === 'salt' ? (m.cap ?? m.leaf) : m.leaf, { tex: (x, y) => (hash(x, y, 4) - 0.5) * 0.9, end: { ink: 0.4, shadow: 0.2 } })
  // Delante: vallado vencido, bidones, cajas y una torre de luz caída.
  barrel(p, 216, B + 1, 17, 26, RUST, { hoops: STEEL })
  barrel(p, 234, B + 1, 17, 26, GREEN, { hoops: STEEL })
  for (const [x, s] of [[62, 15], [100, 12], [178, 13], [200, 11]] as const) plant(p, m, x, B + 1, s, x + 1)
  if (biome === 'tar_marsh') p.area(60, B - 3, 104, B + 1, (x, y) => (Math.hypot((x - 82) / 21, (y - B + 1) / 2.4) < 1 ? rgb((x + y) % 11 === 0 ? '#5a5048' : '#17120f') : null))
  if (explored) lantern(p, 112, B)
}

function labLights(p: Stage, explored: boolean): void {
  if (!explored) {
    // Alguien se ha instalado entre las estanterías.
    p.life.push(motion('eyes', 131, B - 25, 6, 1, '#c8ff7a', { c2: '#6ad83a', s: 2 }))
    return
  }
  p.life.push(motion('smoke', 18, 18, 12, 26, '#8a8a94', { c2: '#6a6a78', s: 2 }), motion('glow', 112, B - 6, 30, 26, '#ffd27a', { s: 12 }))
  p.glow(84, 61, 34, 26, LAMP, 0.32)
  p.glow(200, 61, 34, 26, LAMP, 0.32)
  p.glow(131, B - 34, 26, 48, LAMP, 0.32)
  p.glow(112, B - 6, 16, 14, LAMP, 0.4)
}

// ------------------------------------------------------------------ Acceso, invernadero y hangar

/** Malla metálica de rombos entre dos postes, con un desgarrón. */
export function mesh(p: Painter, x0: number, x1: number, y0: number, y1: number, tear = -1): void {
  p.area(x0, y0, x1, y1, (x, y) => {
    if (tear >= 0 && Math.hypot((x - tear) / 13, (y - (y1 - 14)) / 19) + (p.noise(x, y, 5, 3) - 0.5) * 0.5 < 1) return null
    return (x + y) % 6 === 0 || (x - y + 600) % 6 === 0 ? tone(STEEL, (x + y) % 6 === 0 ? 0.3 : -0.15) : null
  })
  p.rect(x0, y0, x1 - x0, 1, tone(STEEL, 0.5))
}

/** Garita de 2,5 m, barrera vencida y vallado de tres metros por el que ya ha pasado algo grande. */
function gate(p: Stage, m: Mats, explored: boolean): void {
  tall(p, m, 8, B, 92, 6)
  for (const x of [2, 34, 66] as const) {
    post(p, x, B - 80, B + 1, 4, DARK_STEEL, { bands: 20 })
    bar(p, x, B - 80, x - 7, B - 88, 2, DARK_STEEL)
  }
  mesh(p, 4, 65, B - 76, B - 1, 48)
  // Espino en lo alto.
  for (const d of [0, 4, 8] as const) for (let x = 0; x < 60; x++) p.put(x - d * 0.8, B - 80 - d + Math.sin(x * 0.4 + d) * 0.6, tone(STEEL, x % 5 === 0 ? 0.8 : -0.2))
  // Garita de chapa: ventanilla a la altura de los ojos y puerta a su espalda.
  wall(p, 72, B - 78, 112, B + 1, 'panel', AMBER, { size: 20, eave: 6, wear: RUST, wearAmount: 0.34, dirt: 0.7, dirtRamp: m.turf, seed: 21 })
  p.begin()
  p.area(67, B - 84, 118, B - 77, (_x, y) => tone(DARK_STEEL, y === B - 84 ? 0.8 : y < B - 80 ? 0.2 : -0.55))
  p.end()
  pane(p, 78, B - 66, 27, 20, { frame: DARK_STEEL, cols: 2, sill: true, lit: explored, broken: explored ? 0 : 0.42 })
  hazard(p, 73, 111, B - 12, 6)
  stain(p, 80, B - 42, 20, 24, '#5a3a24')
  // Barrera: contrapeso y pluma partida, con la punta en el suelo.
  wall(p, 116, B - 34, 128, B + 1, 'panel', RED, { size: 12, wear: RUST, wearAmount: 0.3 })
  p.begin()
  for (let k = 0; k < 44; k++) {
    const x = 122 + k * 0.82
    const y = explored ? B - 30 - k * 1.15 : B - 30 - k * 0.42 + Math.max(0, k - 26) * 1.7
    for (let j = -2; j <= 1; j++) p.put(x, y + j, tone(Math.floor(k / 7) % 2 ? RED : WHITE, j < 0 ? 0.4 : -0.35))
  }
  p.end()
  ball(p, 122, B - 30, 3.4, 3.4, DARK_STEEL)
  // Cartel de peligro con un cráneo (sin texto).
  board(p, 16, B - 58, 20, 20, HAZARD, DARK_STEEL)
  skull(p, 26, B - 42, 13, -1)
  for (const [x, s] of [[26, 14], [56, 13], [92, 11], [138, 12]] as const) plant(p, m, x, B + 1, s, x + 5)
  if (explored) flag(p, 60, B)
}

function gateLights(p: Stage, explored: boolean): void {
  p.life.push(motion('beacon', 122, B - 37, 22, 22, explored ? '#8aff9a' : '#ffb43a', { c2: '#fff4d8', s: 4 }))
  if (explored) p.glow(92, B - 56, 26, 20, LAMP, 0.32)
}

/** Verde del invernadero: el cristal deja ver la selva que se ha quedado con él. */
const PANEL = ramp('#a8dcd4', 1, '#2a6a78', '#ffffff')

/** Invernadero de 5 m de largo: zócalo de hormigón y bóveda acristalada sobre cerchas de acero. */
function vivarium(p: Stage, m: Mats, explored: boolean): void {
  const X0 = 6
  const X1 = 178
  const sill = B - 24
  // Selva interior, mecida por el aire que entra por los cristales rotos.
  const jungle = p.part(B, 1.6, 2.2, 0)
  const lush: Mats = { ...m, leaf: ramp(m.plant === 'reef' ? '#5a9c3a' : hex(m.leaf[3])) }
  for (const [x, h, k] of [[34, 82, 3], [78, 96, 8], [118, 90, 5], [156, 76, 12]] as const) treeFern(jungle, x, B, h, lush.leaf, m.bark, k)
  for (let i = 0; i < 8; i++) fernBush(jungle, 18 + i * 21, B - 18, 17, lush.leaf, i + 3)
  const crown = (x: number): number => {
    const u = clamp((x - (X0 + X1) / 2) / ((X1 - X0) / 2), -1, 1)
    return 12 + (1 - Math.pow(1 - Math.abs(u) ** 3.2, 0.5)) * (sill - 14)
  }
  const gone = (x: number, y: number): boolean => p.noise(Math.floor((x - X0) / 21.5) * 9, Math.floor((y + 4) / 19) * 9, 4, explored ? 71 : 41) > (explored ? 0.86 : 0.6)
  // Cristales: velo con reflejos en diagonal; los que faltan dejan ver la selva a pelo.
  for (let y = 10; y < sill; y++) for (let x = X0; x <= X1; x++) {
    if (y < crown(x) || gone(x, y)) continue
    const d = (x * 0.7 + y) % 58
    const shine = d < 5 || (d > 8 && d < 10)
    p.put(x, y, tone(PANEL, shine ? 0.9 : -0.1 + (B - y) * 0.004), shine ? 0.62 : 0.3)
  }
  // Cerchas y correas.
  p.begin()
  for (let k = 0; k <= 8; k++) {
    const x = Math.round(X0 + ((X1 - X0) * k) / 8)
    for (let y = crown(x); y < sill; y++) for (let w = 0; w < 3; w++) p.put(x - 1 + w, y, tone(WHITE, w === 0 ? 0.55 : w === 1 ? 0 : -0.6))
  }
  for (const y of [34, 53, 72] as const) for (let x = X0; x <= X1; x++) if (y > crown(x)) {
    p.put(x, y, tone(WHITE, 0.4))
    p.put(x, y + 1, tone(WHITE, -0.5))
  }
  for (let x = X0; x <= X1; x++) for (let w = 0; w < 3; w++) p.put(x, Math.min(sill, crown(x)) + w, tone(WHITE, w === 0 ? 0.7 : w === 1 ? 0.1 : -0.5))
  p.end({ ink: 0.5, shadow: 0.2 })
  // Cumbrera de ventilación, con dos trampillas abiertas.
  p.begin()
  p.area(52, 6, 132, 13, (_x, y) => tone(STEEL, y === 6 ? 0.8 : y < 9 ? 0.15 : -0.5))
  p.end()
  for (const x of [66, 104] as const) poly(p, [[x, 7], [x + 16, 0], [x + 18, 2], [x + 3, 9]], WHITE, { l: 0.4 })
  // Zócalo con manchas de humedad, rebosadero y puerta de doble hoja.
  wall(p, X0 - 4, sill, X1 + 5, B + 1, 'concrete', CONCRETE, { size: 34, dirt: 0.8, dirtRamp: m.turf, wear: BRICK, wearAmount: 0.24, seed: 33 })
  for (const x of [22, 150] as const) stain(p, x, sill + 2, 9, 18, '#3f5a44')
  p.begin()
  p.area(72, B - 80, 112, B + 1, (x, y) => {
    if (x < 75 || x > 108 || y < B - 77) return tone(DARK_STEEL, x < 75 || y < B - 78 ? 0.4 : -0.3)
    if (Math.abs(x - 91.5) < 1) return tone(DARK_STEEL, 0.2)
    if (y > B - 26 || y < B - 74) return tone(GREEN, 0.1 - (x > 91 ? 0.25 : 0))
    if (explored) return tone(LIT, 0.45 - (y - B + 74) * 0.012)
    const d = (x + y) % 21
    return p.noise(x, y, 5, 6) > 0.62 ? tone(DARK, 0.1) : tone(GLASS, d < 4 ? 0.7 : -0.5)
  })
  p.end()
  for (const x of [87, 95] as const) p.rect(x, B - 42, 2, 10, tone(STEEL, 0.6))
  board(p, 80, B - 92, 24, 11, GREEN, OAK)
  for (let k = 0; k < 9; k++) {
    p.put(87 + k, B - 84 - k * 0.6, tone(WHITE, 0.7))
    p.put(87 + k, B - 85 - Math.sin((k / 8) * Math.PI) * 4, tone(WHITE, 0.2))
    p.put(87 + k, B - 84 + Math.sin((k / 8) * Math.PI) * 2 - k * 0.3, tone(WHITE, 0.2))
  }
  // Lo que ya se escapa por los huecos.
  for (let i = 0; i < 11; i++) {
    const x = 12 + i * 15.5
    ivy(p, x, crown(x) + 3 + (i % 3) * 12, 18 + hash(i, 12) * 34, lush.leaf, i + 120)
  }
  p.life.push(motion('flit', 20, 30, 140, 44, '#ffb040', { c2: '#fff0c0', s: 6 }), motion('drip', 60, 58, 1, B - 82, '#bfe8f4', { s: 1 }), motion('mist', 10, B - 34, 164, 10, '#e8f6ee', { s: 3 }))
  for (const [x, s] of [[2, 13], [44, 11], [126, 12], [168, 14]] as const) plant(p, m, x, B + 1, s, x + 3)
}

function vivariumLights(p: Stage, explored: boolean): void {
  if (!explored) {
    p.life.push(motion('eyes', 140, B - 46, 7, 1, '#ffe07a', { c2: '#ffb02a', s: 4 }))
    return
  }
  for (const x of [40, 92, 146] as const) p.glow(x, 58, 40, 44, LAMP, 0.26)
}

/** Hangar de chapa ondulada con la persiana a medio bajar, depósito de combustible y mástil. */
function hangar(p: Stage, m: Mats, explored: boolean): void {
  tall(p, m, 206, B, 94, 4)
  truss(p, 158, B, 158, -4, 17, 12, STEEL, 9)
  dishArt(p, 176, 30, 12, 16, 1)
  dishArt(p, 144, 14, 8, 10, -1)
  // Nave: cubierta curva y testero.
  p.begin()
  p.area(0, 6, 140, B + 1, (x, y) => {
    const u = (x - 70) / 70
    if (Math.abs(u) > 1) return null
    const top = 6 + (1 - Math.sqrt(1 - Math.pow(Math.abs(u), 2.6))) * 52
    if (y < top) return null
    const rib = x % 6
    const l = 0.12 - u * 0.22 + (rib === 0 ? -0.5 : rib === 1 ? 0.4 : 0) + (y < top + 4 ? 0.5 : 0) - (y < top + 9 && y >= top + 5 ? 0.45 : 0)
    const n = p.fbm(x, y * 0.6, 14, 17)
    return tone(n > 0.6 ? RUST : B - y < 11 && p.noise(x, y, 5, 9) > (B - y) / 14 ? m.turf : GREEN, l)
  })
  p.end()
  // Portón de 3 m: guías, persiana atascada y penumbra con el morro de un todoterreno.
  p.begin()
  p.area(24, B - 84, 116, B + 1, (x, y) => {
    if (x < 28 || x > 111) return tone(DARK_STEEL, x < 28 ? 0.35 : -0.35)
    if (y < B - 76) return tone(DARK_STEEL, y === B - 84 ? 0.7 : 0.05)
    const drop = explored ? B - 68 : B - 44 + (x - 70) * 0.13
    if (y < drop) return tone(STEEL, (Math.round(y - (x - 70) * 0.13) % 5 === 0 ? -0.8 : Math.round(y - (x - 70) * 0.13) % 5 === 1 ? 0.45 : 0) - (y > drop - 3 ? 0.5 : 0) + (p.fbm(x, y, 9, 4) > 0.6 ? -0.3 : 0))
    return explored ? tone(LIT, 0.05 - (y - B + 68) * 0.008 - Math.abs(x - 70) * 0.007) : tone(DARK, y > B - 5 ? 0.3 : -0.35)
  })
  p.end()
  wreck(p, 70, B, explored)
  hazard(p, 14, 23, B - 60, 60)
  hazard(p, 117, 126, B - 60, 60)
  // Rótulo con la huella de tres dedos.
  ball(p, 70, 22, 11, 9, AMBER, { l: 0.1 })
  for (const [dx, dy] of [[-0.8, -0.5], [0, -1], [0.8, -0.5]] as const) for (let k = 0; k < 7; k++) p.rect(69 + dx * k, 25 + dy * k, 2, 1, rgb('#5a2410'))
  // Depósito horizontal sobre calzos y surtidor.
  for (const x of [186, 226] as const) wall(p, x - 4, B - 18, x + 5, B + 1, 'concrete', CONCRETE, { size: 9 })
  p.begin()
  p.area(172, B - 50, 242, B - 15, (x, y) => {
    const v = (y - B + 32.5) / 17.5
    const e = Math.min(x - 172, 241 - x)
    if (Math.abs(v) > (e < 8 ? Math.sqrt(1 - Math.pow((8 - e) / 8, 2) * 0.6) : 1)) return null
    const band = Math.abs(v) < 0.16
    return tone(p.fbm(x, y, 11, 8) > 0.6 ? RUST : band ? RED : WHITE, -v * 0.75 + 0.1 + (e % 22 === 10 ? -0.5 : 0))
  })
  p.end()
  post(p, 206, B - 57, B - 48, 4, DARK_STEEL)
  crate(p, 146, B + 1, 26, 24, PINE, 4)
  crate(p, 149, B - 23, 18, 15, OAK, 7)
  barrel(p, 250, B + 1, 15, 25, RUST, { hoops: STEEL })
  for (let i = 0; i < 6; i++) ivy(p, 8 + i * 24, 12 + Math.abs(i - 2.6) * 7, 14 + hash(i, 4) * 30, m.leaf, i + 160)
  for (const [x, s] of [[4, 13], [132, 13], [170, 11], [216, 14], [262, 12]] as const) plant(p, m, x, B + 1, s, x + 9)
}

/** Todoterreno olvidado, de frente a escala: 1,8 m de ancho por 1,85 m de alto. */
function wreck(p: Painter, cx: number, base: number, lit: boolean): void {
  const Y = ramp('#c9a24a', 1, '#2a1c2a', '#fff2c0')
  for (const s of [-1, 1] as const) {
    p.begin()
    p.area(cx + s * 25 - 7, base - 25, cx + s * 25 + 8, base + 1, (x, y) => (Math.abs(x - cx - s * 25) > 6 ? null : tone(RUBBER, (y % 4 === 0 ? 0.4 : -0.1) - (x - cx) * 0.01)))
    p.end({ ink: 0.4, shadow: 0 })
  }
  p.begin()
  p.area(cx - 32, base - 64, cx + 33, base - 9, (x, y) => {
    const v = base - y
    const hw = v > 40 ? 25 - (v - 40) * 0.12 : 31
    if (Math.abs(x - cx) > hw) return null
    const l = 0.15 - (x - cx) * 0.008
    if (v > 43 && v < 60 && Math.abs(x - cx) < 22) return Math.abs(x - cx) < 1 ? tone(Y, -0.3) : tone(GLASS, (x + y) % 17 < 3 ? 0.4 : -0.75)
    if (v < 34 && v > 17 && Math.abs(x - cx) < 13) return tone(DARK_STEEL, (x - cx + 40) % 4 < 2 ? 0.2 : -0.9)
    if (v <= 14) return tone(DARK_STEEL, v > 12 ? 0.5 : -0.2)
    return tone(p.noise(x, y, 6, 12) > 0.66 ? RUST : Y, l + (v === 40 || v === 39 ? 0.6 : 0) - (v < 40 && v > 37 ? 0.4 : 0))
  })
  p.end({ ink: 0.55, shadow: 0 })
  for (const s of [-1, 1] as const) ball(p, cx + s * 21, base - 27, 5, 5, lit ? LIT : GLASS, { l: lit ? 0.6 : -0.2 })
}

function hangarLights(p: Stage, explored: boolean): void {
  p.life.push(motion('beacon', 158, 1, 26, 26, '#ff5a4a', { c2: '#ffe0d0', s: 2 }), motion('zap', 113, B - 78, 7, 72, '#ffe08a', { c2: '#ff9a2a', s: 5 }))
  if (!explored) return
  p.glow(70, B - 34, 48, 40, LAMP, 0.3)
}

/** Base de investigación abandonada: una planta de 2,6 m, puertas de 2,1 m y casi 19 m de fachada. */
export function outpostParts(m: Mats, biome: PlayableBiomeId, explored: boolean): readonly Part[] {
  return [
    { x: 0, paint: (p) => gate(p, m, explored), light: (p) => gateLights(p, explored) },
    { x: 326, paint: (p) => vivarium(p, m, explored), light: (p) => vivariumLights(p, explored) },
    { x: 124, paint: (p) => lab(p, m, biome, explored), light: (p) => labLights(p, explored) },
    { x: 512, paint: (p) => hangar(p, m, explored), light: (p) => hangarLights(p, explored) },
  ]
}
