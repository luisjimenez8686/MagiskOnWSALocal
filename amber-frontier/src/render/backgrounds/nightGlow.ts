import { mushroom } from '../art/flora'
import { mix, ramp, rgb, tone, type Painter, type RGB } from '../art/Painter'
import { motion } from '../Motion'

/**
 * (L4·23) Lo que se enciende de noche en las islas exteriores, pintado sobre su propio bioma (después del
 * tinte de la fase, para que alumbre): hongos del Dosel, flores del Valle de las Magnolias y vapor del Pérmico.
 */
const STEM = ramp('#a8e8d8', 0.8, '#1c5a6a', '#f4fffc')
const HUES = [
  { cap: ramp('#22c8d8', 1, '#0a3a6a', '#e8ffff'), c: '#38e0f0' },
  { cap: ramp('#6ad84a', 1, '#0f4a4a', '#f8ffd0'), c: '#8af060' },
  { cap: ramp('#5ae0c0', 1, '#0c4458', '#f0fffa'), c: '#5af0d0' },
] as const

/** Hongos bioluminiscentes: `[x, base, alto]`; los pares crecen en corro. */
export function glowCaps(p: Painter, list: ReadonlyArray<readonly [number, number, number]>): void {
  for (const [i, [x, y, h]] of list.entries()) {
    const k = HUES[i % HUES.length] ?? HUES[0]
    const c = rgb(k.c)
    p.glow(x, y - h * 0.7, h * 1.5, h * 1.1, c, 0.38, true)
    mushroom(p, x, y, h, h * 1.05, k.cap, STEM, i + 3, STEM)
    // Laminillas encendidas bajo el sombrero y luz en el suelo.
    p.rect(x - h * 0.34, y - h * 0.68, h * 0.68, 1, mix(c, [255, 255, 255], 0.55))
    p.glow(x, y, h, 2.4, c, 0.4)
    p.life.push(motion('glow', x, y - h * 0.7, h * 4.2, h * 3.4, k.c, { s: i % 9 }))
    if (i % 2 === 0) p.life.push(motion('ember', x - 9, y - h, 18, 34, k.c, { c2: '#f0fffa', s: i + 2 }))
  }
}

/** Baldas de hongo en un tronco: solo se enciende el canto. */
export function glowShelves(p: Painter, list: ReadonlyArray<readonly [number, number, number]>): void {
  for (const [i, [x, y, s]] of list.entries()) {
    const c = HUES[i % HUES.length]?.c ?? '#38e0f0'
    for (let k = 0; k < 3; k++) {
      const w = s + 2 - k
      const yy = y - k * (s * 0.9)
      p.rect(x - w, yy, w * 2, 1, mix(rgb(c), [255, 255, 255], 0.35))
      p.rect(x - w + 1, yy + 1, w * 2 - 2, 1, rgb(c), 0.75)
    }
    p.glow(x, y - s, s * 2.6, s * 2.4, rgb(c), 0.4)
    p.life.push(motion('glow', x, y - s, s * 6, s * 5, c, { s: i + 4 }))
  }
}

const PETAL = ramp('#ffc4e4', 0.8, '#b04a9a', '#ffffff')
const HEART: RGB = rgb('#ffe27a')

/** Magnolias nocturnas: solo sobre la copa ya pintada; pétalos en cruz, corazón de polen y halo. */
export function nightBlooms(p: Painter, crowns: ReadonlyArray<readonly [number, number, number, number, number]>): void {
  for (const [ci, [cx, cy, rx, ry, n]] of crowns.entries()) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + ci
      const d = Math.sqrt((i + 0.6) / n)
      const x = Math.round(cx + Math.cos(a) * rx * d)
      const y = Math.round(cy + Math.sin(a) * ry * d)
      if (!p.has(x, y - 3) || !p.has(x - 3, y) || !p.has(x + 3, y + 2)) continue
      p.glow(x, y, 9, 7, rgb('#ffb0e0'), 0.42)
      for (const [dx, dy, l] of [[0, -3, 0.9], [-1, -2, 0.7], [1, -2, 0.5], [-3, 0, 0.6], [-2, -1, 0.8], [3, 0, 0], [2, -1, 0.3], [-2, 1, 0.2], [2, 1, -0.2], [0, 2, 0], [-1, 0, 1], [1, 0, 0.5], [0, -1, 1], [0, 1, 0.6], [-1, 1, 0.5], [1, 1, 0.1]] as const) p.put(x + dx, y + dy, tone(PETAL, l))
      p.put(x, y, HEART)
      if (i % 2 === 0) p.life.push(motion('glow', x, y, 24, 20, '#ffa8dc', { s: (i + ci * 3) % 9 }))
    }
    p.life.push(motion('ember', cx - rx, cy + ry + 10, rx * 2, 36, '#ffb8e4', { c2: '#fff4c8', s: ci + 5 }))
  }
}
