import { PLANT_IDS, PLANTS, type PlantId } from '../game/paleoFlora'
import { conifer, crown, frond, limb, tuft } from './art/nature'
import { bead, cup, fan, star, strap, tongue } from './art/leaves'
import { PLANT_ART } from './art/fossilPlants'
import { LX, mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from './art/Painter'
import { INK, PAPER, parchment, plateFrame, PLATE_GROUND, PLATE_H, PLATE_W, washEdge } from './PlateArt'
import { hash } from './sprites/dino/Raster'

/**
 * (L5·60) Láminas de la Paleobotánica, hermanas de las de los animales: la planta en su sitio, una persona a la misma escala (si se
 * sabe cuánto medía) y, en un recuadro, la pieza por la que se la reconoce: su hoja, su piña, su flor o su corteza.
 */
const UP = -Math.PI / 2
const PERSON_M = 1.7
/** Alto de la planta en la lámina. */
const TALL = 112
const CX = 118

type Ground = 'marsh' | 'dry' | 'shore' | 'wood'
const PLACE: Readonly<Record<PlantId, Ground>> = {
  ginkgo: 'wood', leptocycas: 'dry', araucaria: 'wood', calamites: 'marsh', lepidodendron: 'marsh', psaronius: 'marsh',
  metasequoia: 'wood', archaeanthus: 'wood', cycadeoidea: 'dry', glossopteris: 'wood', archaeopteris: 'shore', nypa: 'shore',
}
const WASH: Readonly<Record<Ground, { top: RGB; low: RGB; hill: RGB; near: RGB; soil: RGB }>> = {
  marsh: { top: rgb('#c4d6cf'), low: rgb('#e9e4c0'), hill: rgb('#a9bd9c'), near: rgb('#8fa988'), soil: rgb('#8fa7a0') },
  dry: { top: rgb('#cfdfe0'), low: rgb('#f7e6bd'), hill: rgb('#d9bf93'), near: rgb('#cba878'), soil: rgb('#d2ac74') },
  shore: { top: rgb('#c2dde4'), low: rgb('#f1ead0'), hill: rgb('#a8c3bd'), near: rgb('#8fb8be'), soil: rgb('#cdb98a') },
  wood: { top: rgb('#cfe0dc'), low: rgb('#f3e6bf'), hill: rgb('#b9c7a4'), near: rgb('#9db184'), soil: rgb('#c0a670') },
}

const GOLD = ramp('#e8b23a', 1.05, '#7a3f1c', '#fff6b0')
const GREEN = ramp('#6aa548', 1, '#1f4a36', '#eaffa0')
const PINE = ramp('#3f8052', 1, '#123a3a', '#c9f08a')
const BARK = ramp('#8d7a68', 1, '#3a2a34', '#e6d6bc')
const WOOD = ramp('#8a5f3f', 1, '#33202a', '#ecc79a')
const CONE = ramp('#c98f3e', 1, '#5a3420', '#ffe6a0')
const COPPER = ramp('#d0793a', 1, '#6a2a24', '#ffdc92')
const RUST = ramp('#d8693a', 1, '#6a2026', '#ffd08a')
const OLIVE = ramp('#93a648', 1, '#3a4a22', '#f6ffa6')
const PETAL = ramp('#f6e6da', 0.8, '#a06a8a', '#ffffff')
const ROSE = ramp('#f2b4ac', 0.9, '#8a3f5a', '#fff4ec')
const FRUIT = ramp('#8a4a30', 1, '#36181e', '#e8a878')

/** Piña de escamas en espiral. */
function cone(p: Painter, x: number, y: number, rx: number, ry: number, r: Ramp): void {
  p.begin()
  p.area(x - rx, y - ry, x + rx + 1, y + ry + 1, (px, py) => {
    const dx = (px - x) / rx
    const dy = (py - y) / ry
    const d = Math.hypot(dx, dy)
    if (d > 1) return null
    const row = Math.floor((py - y + 40) / 4)
    const u = ((px - x + (row % 2 ? 3 : 0)) % 6 + 6) % 6
    const v = ((py - y + 40) % 4 + 4) % 4
    return tone(r, dx * LX * 1.1 - dy * 0.35 + 0.2 + (v === 3 || u === 0 ? -0.55 : v === 0 ? 0.35 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.2 })
}

/** La pieza del recuadro, centrada en (x, y) y de unos 40 px. */
const PIECE: Readonly<Record<PlantId, (p: Painter, x: number, y: number) => void>> = {
  ginkgo: (p, x, y) => {
    p.begin()
    fan(p, x, y + 8, 21, UP, GOLD, 0.2)
    p.line(x, y + 8, x + 3, y + 20, 1.6, tone(GOLD, -0.3))
    p.end({ ink: 0.5, shadow: 0.15 })
  },
  leptocycas: (p, x, y) => frond(p, x - 18, y + 16, -0.75, 44, 0.35, GREEN, 11),
  araucaria: (p, x, y) => {
    cone(p, x, y + 1, 15, 16, CONE)
    crown(p, x, y - 14, 12, 7, PINE, 4, { droop: 0.5, spread: 1, leaf: 3 })
  },
  calamites: (p, x, y) => {
    limb(p, [[x, y + 22], [x, y - 22]], 6, 5, ramp('#a7b85e', 1, '#3e5228', '#fbffc0'), 2, { rings: 11 })
    for (const dy of [-10, 9]) {
      p.begin()
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        tongue(p, x + Math.cos(a) * 3, y + dy + Math.sin(a), Math.atan2(Math.sin(a) * 0.45, Math.cos(a)), 15 * Math.hypot(Math.cos(a), Math.sin(a) * 0.45) + 2, 2.6, GREEN, 0.15 - Math.sin(a) * 0.25)
      }
      p.end({ ink: 0.45, shadow: 0.15 })
    }
  },
  lepidodendron: (p, x, y) => {
    // Corteza: rombos con la cicatriz de cada hoja caída.
    p.begin()
    p.area(x - 18, y - 21, x + 19, y + 22, (px, py) => {
      const dx = (px - x) / 18
      const u = (px - x) / 9 + (py - y) / 13
      const v = (px - x) / 9 - (py - y) / 13
      const a = u - Math.floor(u)
      const b = v - Math.floor(v)
      const rim = Math.min(a, 1 - a, b, 1 - b)
      const scar = Math.hypot(a - 0.5, b - 0.5)
      return tone(BARK, dx * LX * 0.9 + 0.1 + (rim < 0.1 ? -0.8 : (a + (1 - b) - 1) * 0.5) + (scar < 0.13 ? -0.7 : 0))
    })
    p.end({ ink: 0.55, shadow: 0.2 })
  },
  psaronius: (p, x, y) => frond(p, x - 16, y + 20, -1.05, 48, 0.9, GREEN, 15),
  metasequoia: (p, x, y) => {
    p.begin()
    for (let i = 0; i < 13; i++) for (const s of [-1, 1]) {
      const t = i / 12
      tongue(p, x - 6 + t * 10, y + 20 - t * 40, UP + 0.24 + s * 1.15, 13 * Math.sin((t * 0.8 + 0.18) * Math.PI) + 3, 2.4, i % 4 === 0 ? COPPER : GREEN, s < 0 ? 0.3 : -0.1)
    }
    p.line(x - 6, y + 21, x + 4, y - 20, 1.4, tone(WOOD, 0.3))
    p.end({ ink: 0.42, shadow: 0.12 })
    cone(p, x + 13, y + 13, 6, 7, CONE)
  },
  archaeanthus: (p, x, y) => {
    p.begin()
    for (const k of [-0.42, 0.42]) tongue(p, x - 6, y + 12, UP + k - 0.5, 24, 13, GREEN, 0.05 + k * -0.2)
    p.end({ ink: 0.45, shadow: 0.15 })
    p.begin()
    for (let k = 0; k < 9; k++) tongue(p, x + 5, y + 6, UP + (k - 4) * 0.55, 17 - Math.abs(k - 4), 8, k % 2 ? ROSE : PETAL, 0.4 - Math.abs(k - 4) * 0.08)
    for (let i = 0; i < 16; i++) bead(p, x + 5 + (hash(i, 3) - 0.5) * 5, y + 5 - i * 0.7, 1.4, CONE)
    p.end({ ink: 0.45, shadow: 0.2 })
  },
  cycadeoidea: (p, x, y) => {
    p.begin()
    p.area(x - 19, y - 21, x + 20, y + 22, (px, py) => {
      const row = Math.floor((py + 100) / 6)
      const u = ((px + (row % 2 ? 5 : 0)) % 10 + 10) % 10
      const v = ((py + 100) % 6 + 6) % 6
      return tone(WOOD, ((px - x) / 19) * LX + (v === 0 || u === 0 ? -0.75 : 0.25 - v * 0.09))
    })
    p.end({ ink: 0.55, shadow: 0.2 })
    p.begin()
    star(p, x, y, 13, ROSE, rgb('#b8433a'), 9)
    p.end({ ink: 0.5, shadow: 0.2 })
    p.begin()
    cup(p, x, y, 6, PETAL, rgb('#d8b23e'))
    p.end({ ink: 0.4, shadow: 0.1 })
  },
  glossopteris: (p, x, y) => {
    p.begin()
    tongue(p, x - 9, y + 21, UP - 0.12, 42, 15, OLIVE, 0.05)
    p.end({ ink: 0.5, shadow: 0.15 })
    p.begin()
    tongue(p, x + 9, y + 20, UP + 0.22, 36, 13, RUST, 0.1)
    p.end({ ink: 0.5, shadow: 0.15 })
  },
  archaeopteris: (p, x, y) => {
    p.begin()
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
      const t = i / 8
      fan(p, x - 15 + t * 31 + s * -2.4, y + 15 - t * 30 + s * 2.4, 7.5 - t * 2.6, -0.8 + s * 1.15, PINE, s < 0 ? 0.25 : -0.05)
    }
    p.line(x - 18, y + 19, x + 17, y - 17, 1.6, tone(WOOD, 0.2))
    p.end({ ink: 0.45, shadow: 0.15 })
  },
  nypa: (p, x, y) => {
    // Cabeza de frutos: cada uno, una pieza con su punta.
    p.begin()
    p.area(x - 18, y - 18, x + 19, y + 19, (px, py) => {
      const dx = (px - x) / 18
      const dy = (py - y) / 18
      const d = Math.hypot(dx, dy)
      if (d > 1) return null
      const a = Math.atan2(dy, dx) + d * 1.4
      const k = Math.floor((a / (Math.PI * 2)) * 11)
      const ring = Math.floor(d * 3)
      const f = (a / (Math.PI * 2)) * 11 - k
      return tone(FRUIT, 0.45 - dx * 0.55 - dy * 0.6 + (f < 0.12 || (d * 3 - ring < 0.14 && ring > 0) ? -0.7 : (hash(k, ring) - 0.5) * 0.45))
    })
    p.end({ ink: 0.6, shadow: 0.25 })
    p.begin()
    for (const k of [-0.5, 0, 0.5]) strap(p, x, y - 15, UP + k, 9, 0.4, 2.4, OLIVE, 0.1)
    p.end({ ink: 0.4, shadow: 0.1 })
  },
}

/** Persona de espaldas al tamaño que le toca; si a esa escala casi no se ve, con una flecha encima. */
function person(p: Painter, x: number, base: number, h: number): void {
  const c = mix(INK, rgb('#2a1c10'), 0.45)
  const w = Math.max(1, h * 0.17)
  if (h < 5) p.rect(x, base - h, Math.max(1, Math.round(h * 0.4)), h, c)
  else {
    p.area(x - w - 1, base - h, x + w + 2, base, (px, py) => {
      const t = (base - py) / h
      const dx = Math.abs(px - x)
      if (t > 0.86) return Math.hypot(px - x, (t - 0.93) * h) < h * 0.075 + 0.4 ? c : null
      if (t > 0.48) return dx <= w * (t > 0.8 ? 0.7 : 1) ? c : null
      return dx <= w * 0.7 && !(dx < 0.5 && h > 14 && t < 0.42) ? c : null
    })
  }
  if (h > 12) return
  const y = Math.round(base - h - 9)
  for (let i = 0; i < 4; i++) p.rect(x - 3 + i, y + i, 7 - i * 2, 1, rgb('#b0482e'))
  p.rect(x, y - 5, 1, 5, rgb('#b0482e'))
}

export function plantPlate(id: PlantId): HTMLCanvasElement {
  const n = PLANT_IDS.indexOf(id) + 40
  const p = new Painter(PLATE_W, PLATE_H)
  const place = PLACE[id]
  const c = WASH[place]
  parchment(p, n)
  const wet = place === 'marsh' || place === 'shore'
  for (let y = 8; y < PLATE_H - 8; y++) for (let x = 9; x < PLATE_W - 9; x++) {
    const e = washEdge(p, x, y, n)
    if (e <= 0) continue
    let col = mix(c.top, c.low, Math.min(1, y / PLATE_GROUND))
    const far = 86 - p.fbm(x, 0, 60, n + 1) * 24
    const mid = 98 - p.fbm(x, 9, 34, n + 4) * 14
    if (y > far) col = c.hill
    if (y > mid) col = c.near
    // Agua quieta detrás de la orilla en las que vivían con los pies mojados.
    if (wet && y > 108 && y < PLATE_GROUND - 3) col = mix(rgb('#8fc0c4'), PAPER, 0.2 + Math.max(0, Math.sin(y * 1.9 + p.noise(x, y, 9, n) * 3)) * 0.3)
    const bank = PLATE_GROUND - 6 + (p.fbm(x, 0, 22, n + 2) - 0.5) * 6
    if (y > bank) {
      col = mix(c.soil, c.near, Math.max(0, 0.4 - (y - bank) * 0.06))
      if (p.noise(x, y, 2, 7) > 0.72) col = mix(col, INK, 0.16)
    }
    p.put(x, y, col, e * 0.92)
  }
  // Al fondo, un bosquecillo desvaído de la misma planta.
  const back = new Painter(PLATE_W, PLATE_H)
  for (const [x, k] of [[38, 0.42], [62, 0.34], [182, 0.4]] as const) {
    if (id === 'metasequoia') conifer(back, x, 112, TALL * k, 20, PINE, WOOD, n + x)
    else PLANT_ART[id].paint(back, x, 112, TALL * k * PLANT_ART[id].tall, n + x)
  }
  p.over(back, 0.42)
  const q = new Painter(PLATE_W, PLATE_H)
  const base = PLATE_GROUND + 6
  const tall = TALL * Math.min(1, PLANT_ART[id].tall)
  const { metres } = PLANTS[id]
  tuft(q, CX - 22, base + 1, 7, 6, OLIVE, n)
  PLANT_ART[id].paint(q, CX, base, id === 'cycadeoidea' ? tall * 1.5 : tall, n)
  tuft(q, CX + 18, base + 3, 6, 5, OLIVE, n + 3)
  if (metres !== null) person(q, 192, base + 2, Math.max(2, Math.round((PERSON_M / metres) * tall)))
  // Recuadro con la pieza que la distingue.
  const [bx, by, bw, bh] = [226, 20, 66, 62]
  q.rect(bx, by, bw, bh, INK, 0.9)
  q.rect(bx + 1, by + 1, bw - 2, bh - 2, mix(PAPER, rgb('#ffffff'), 0.35))
  const inset = new Painter(PLATE_W, PLATE_H)
  PIECE[id](inset, bx + bw / 2, by + bh / 2)
  inset.clear((x, y) => x < bx + 2 || x > bx + bw - 3 || y < by + 2 || y > by + bh - 3)
  q.over(inset)
  q.clear((x, y) => x < 8 || x > PLATE_W - 9 || y < 8 || y > PLATE_H - 9)
  p.over(q)
  plateFrame(p)
  return p.canvas()
}

/** Miniatura para las rejillas. */
export function plantThumb(id: PlantId): HTMLCanvasElement {
  const p = new Painter(36, 36)
  const { tall, paint } = PLANT_ART[id]
  paint(p, 18, 34, id === 'cycadeoidea' ? 29 : id === 'nypa' ? 25 : Math.min(33, 32 * tall), 5 + PLANT_IDS.indexOf(id))
  return p.canvas()
}
