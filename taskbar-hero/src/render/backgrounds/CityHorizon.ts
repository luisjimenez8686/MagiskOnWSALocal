import { BACKGROUND } from '../../game/world/BackgroundSystem'
import type { BiomeId } from '../../game/world/BiomeSystem'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { applyTopFade, LIGHT, shader, type BakedLayer, type BgLight } from './ProceduralBackgrounds'
import { toonPass } from './toonPass'

/**
 * Ciudad de la región en el horizonte lejano (0.15x): crece con el nivel de la ciudad del Reino
 * (0 = nada, 1 Aldea … 5 Capital con el monumento de cada región). Se hornea UNA vez por
 * (bioma, fase, nivel) a resolución de arte (320x64, transparente) y pasa por `toonPass` y el
 * desvanecido de 24 px; por frame solo hay drawImage y las luces animadas (humo, ventanas).
 */

const W = BACKGROUND.tileWidth
const H = BACKGROUND.layerHeight
/** Línea del suelo de la ciudad (px de arte) y centro horizontal dentro del tile. */
const BASE = 47
const CX = 92

interface CityPalette {
  ground: string
  stone: string
  stoneDark: string
  roof: string
  wood: string
  flag: string
}

const PALETTE: Readonly<Record<BiomeId, CityPalette>> = {
  forest: { ground: '#3f7d4a', stone: '#8b8f9c', stoneDark: '#5d6170', roof: '#9a2a22', wood: '#7c4a24', flag: '#dc2626' },
  catacombs: { ground: '#3a3542', stone: '#6b6875', stoneDark: '#45424f', roof: '#4c3f6b', wood: '#4a3a2e', flag: '#a78bfa' },
  volcano: { ground: '#4a3b36', stone: '#6b625c', stoneDark: '#3f3833', roof: '#9a3412', wood: '#44291a', flag: '#f97316' },
  tundra: { ground: '#dfe9f2', stone: '#a8b8c8', stoneDark: '#6b7f94', roof: '#1e3a5f', wood: '#6b4f3a', flag: '#38bdf8' },
  coast: { ground: '#a8946b', stone: '#c2b59b', stoneDark: '#8a7d64', roof: '#0e7490', wood: '#8a5a34', flag: '#2dd4bf' },
  astral: { ground: '#3b2f6b', stone: '#8b84b8', stoneDark: '#5b5488', roof: '#4c1d95', wood: '#5b4a7a', flag: '#fde68a' },
  void: { ground: '#1e1b4b', stone: '#4338ca', stoneDark: '#312e81', roof: '#2e1065', wood: '#3b2a5c', flag: '#fbbf24' },
}

class CityPainter {
  readonly canvas = createCanvas(W, H)
  readonly ctx = ctx2d(this.canvas)
  readonly lights: BgLight[] = []
  constructor(
    readonly pal: CityPalette,
    readonly sh: (c: string) => string,
    readonly phase: DayPhase,
  ) {}
  rect(x: number, y: number, w: number, h: number, c: string): void {
    this.ctx.fillStyle = this.sh(c)
    this.ctx.fillRect(Math.round(x), Math.round(y), w, h)
  }
  /** Tejado escalonado a dos aguas sobre una caja de ancho `w` cuyo techo está en `y`. */
  roof(x: number, y: number, w: number, c = this.pal.roof): void {
    for (let i = 0; w - i * 2 > 0; i++) this.rect(x - 1 + i, y - 1 - i, w + 2 - i * 2, 1, c)
  }
  /** Ventana: oscura de día; cálida (y animada) al atardecer y de noche si `lit`. */
  window(x: number, y: number, lit: boolean): void {
    const c = lit && this.phase !== 'day' ? LIGHT.window[this.phase] : '#1f2937'
    this.ctx.fillStyle = c
    this.ctx.fillRect(x, y, 1, 2)
    if (lit && this.phase !== 'day') this.lights.push({ kind: 'window', x, y })
  }
  house(x: number, w: number, h: number, lit: boolean): void {
    this.rect(x, BASE - h, w, h, this.pal.wood)
    this.rect(x + w - 1, BASE - h, 1, h, this.pal.stoneDark)
    this.roof(x, BASE - h, w)
    this.window(x + 2, BASE - h + 2, lit)
  }
  hut(x: number): void {
    this.rect(x, BASE - 3, 5, 3, this.pal.wood)
    this.roof(x, BASE - 3, 5, '#a16207')
    this.rect(x + 2, BASE - 2, 1, 2, '#1f1410')
  }
  tower(x: number, w: number, h: number, flag: boolean, lit: boolean): void {
    const top = BASE - h
    this.rect(x, top, w, h, this.pal.stone)
    this.rect(x + w - 2, top, 2, h, this.pal.stoneDark)
    for (let i = 0; i < w; i += 2) this.rect(x + i, top - 2, 1, 2, this.pal.stone)
    this.window(x + Math.floor(w / 2) - 1, top + 3, lit)
    if (flag) {
      this.rect(x + Math.floor(w / 2), top - 7, 1, 5, '#4b5563')
      this.rect(x + Math.floor(w / 2) + 1, top - 7, 3, 2, this.pal.flag)
    }
  }
  wall(x0: number, x1: number, h: number): void {
    this.rect(x0, BASE - h, x1 - x0, h, this.pal.stone)
    this.rect(x0, BASE - 2, x1 - x0, 2, this.pal.stoneDark)
    for (let x = x0; x < x1; x += 3) this.rect(x, BASE - h - 1, 2, 1, this.pal.stone)
  }
}

/** Montículo donde se asienta la ciudad (funde con el horizonte del bioma). */
function mound(p: CityPainter, half: number): void {
  for (let x = CX - half; x <= CX + half; x++) {
    const d = (x - CX) / half
    const top = BASE - 1 + Math.round(d * d * 6)
    p.rect(x, top, 1, H - top, p.pal.ground)
  }
}

function level1(p: CityPainter): void {
  for (const x of [CX - 12, CX - 3, CX + 6]) p.hut(x)
  p.lights.push({ kind: 'smoke', x: CX - 1, y: BASE - 6 })
}

function level2(p: CityPainter): void {
  p.house(CX - 20, 7, 6, false)
  p.house(CX - 11, 6, 5, false)
  p.house(CX + 2, 7, 7, false)
  p.house(CX + 12, 6, 5, false)
  // Atalaya de madera.
  p.rect(CX - 3, BASE - 16, 1, 16, p.pal.wood)
  p.rect(CX + 1, BASE - 16, 1, 16, p.pal.wood)
  p.rect(CX - 4, BASE - 18, 7, 2, p.pal.wood)
  p.roof(CX - 4, BASE - 18, 7)
  p.lights.push({ kind: 'smoke', x: CX + 5, y: BASE - 10 })
}

function level3(p: CityPainter, lit: boolean): void {
  // Casas asomando tras la muralla.
  for (const [x, w, h] of [[CX - 16, 7, 12], [CX - 6, 6, 14], [CX + 3, 7, 13], [CX + 12, 6, 11]] as const) {
    p.rect(x, BASE - h, w, h, p.pal.wood)
    p.roof(x, BASE - h, w)
    p.window(x + 2, BASE - h + 2, lit)
  }
  p.wall(CX - 24, CX + 24, 7)
  p.rect(CX - 2, BASE - 5, 4, 5, '#2a1d14')
  p.tower(CX - 30, 7, 15, true, lit)
  p.tower(CX + 23, 7, 15, true, lit)
}

function level4(p: CityPainter): void {
  // Torre del homenaje detrás, muralla doble y torres más altas.
  p.tower(CX - 5, 10, 28, true, true)
  p.window(CX - 3, BASE - 20, true)
  p.window(CX + 2, BASE - 14, true)
  level3(p, true)
  p.tower(CX - 34, 8, 19, true, true)
  p.tower(CX + 26, 8, 19, true, true)
  p.wall(CX - 40, CX - 34, 5)
  p.wall(CX + 34, CX + 40, 5)
  p.lights.push({ kind: 'torch', x: CX - 3, y: BASE - 6 })
}

/** Monumento de la Capital (Nv.5), a la derecha de la ciudad. */
function landmark(p: CityPainter, biome: BiomeId): void {
  const x = CX + 46
  const pal = p.pal
  switch (biome) {
    case 'forest': {
      // Fortaleza-árbol: tronco enorme con copa y plataformas.
      p.rect(x, BASE - 30, 6, 30, '#6b3f1d')
      p.rect(x + 4, BASE - 30, 2, 30, '#4a2a12')
      for (const [ox, oy, w] of [[-7, 38, 20], [-5, 43, 16], [-3, 34, 12]] as const) p.rect(x + ox, BASE - oy, w, 6, '#2f6b3a')
      p.rect(x - 4, BASE - 22, 14, 2, pal.wood)
      p.window(x + 2, BASE - 26, true)
      p.window(x + 2, BASE - 16, true)
      break
    }
    case 'catacombs':
      // Obeliscos de piedra con runas.
      for (const [ox, h] of [[0, 30], [8, 22], [-7, 18]] as const) {
        p.rect(x + ox, BASE - h, 4, h, pal.stone)
        p.rect(x + ox + 1, BASE - h - 2, 2, 2, pal.stone)
        p.rect(x + ox + 3, BASE - h, 1, h, pal.stoneDark)
        p.lights.push({ kind: 'rune', x: x + ox + 1, y: BASE - Math.round(h / 2) })
      }
      break
    case 'volcano':
      // Forja doble: dos chimeneas gigantes con brasas.
      p.rect(x - 6, BASE - 12, 22, 12, pal.stone)
      for (const ox of [-3, 9]) {
        p.rect(x + ox, BASE - 32, 4, 20, pal.stoneDark)
        p.rect(x + ox - 1, BASE - 33, 6, 2, pal.stone)
        p.lights.push({ kind: 'smoke', x: x + ox + 1, y: BASE - 34 })
      }
      p.rect(x + 1, BASE - 6, 6, 4, '#ea580c')
      p.lights.push({ kind: 'lava', x: x + 2, y: BASE - 4 })
      break
    case 'tundra':
      // Agujas de hielo.
      for (const [ox, h] of [[0, 34], [6, 24], [-5, 20], [11, 16]] as const) {
        for (let i = 0; i < h; i++) {
          const w = Math.max(1, Math.round(4 * (1 - i / h)))
          p.rect(x + ox + 2 - Math.floor(w / 2), BASE - i - 1, w, 1, i % 6 < 3 ? '#bae6fd' : '#7dd3fc')
        }
      }
      break
    case 'coast':
      // Faro a rayas con linterna.
      p.rect(x - 4, BASE - 6, 14, 6, pal.stone)
      for (let i = 0; i < 36; i++) p.rect(x + (i > 24 ? 1 : 0), BASE - i - 1, i > 24 ? 4 : 6, 1, Math.floor(i / 5) % 2 === 0 ? '#f1f5f9' : '#dc2626')
      p.rect(x - 1, BASE - 37, 8, 1, '#334155')
      p.rect(x, BASE - 40, 6, 3, '#334155')
      p.rect(x + 1, BASE - 39, 4, 2, '#fde047')
      p.roof(x, BASE - 40, 6, '#334155')
      p.lights.push({ kind: 'torch', x: x + 2, y: BASE - 38 })
      break
    case 'astral':
      // Observatorio: torre con cúpula y telescopio.
      p.rect(x, BASE - 24, 10, 24, pal.stone)
      p.rect(x + 8, BASE - 24, 2, 24, pal.stoneDark)
      for (let i = 0; i < 4; i++) p.rect(x + i, BASE - 25 - i, 10 - i * 2, 1, pal.roof)
      p.rect(x + 6, BASE - 31, 2, 1, '#cbd5e1')
      p.rect(x + 7, BASE - 32, 3, 1, '#cbd5e1')
      p.window(x + 4, BASE - 18, true)
      p.lights.push({ kind: 'rune', x: x + 4, y: BASE - 26 })
      break
    case 'void':
      // Obelisco del eclipse: aguja negra con anillo dorado.
      p.rect(x + 2, BASE - 30, 6, 30, pal.stoneDark)
      p.rect(x + 2, BASE - 30, 1, 30, pal.stone)
      p.rect(x + 3, BASE - 34, 4, 4, pal.roof)
      p.rect(x + 1, BASE - 20, 8, 1, pal.flag)
      p.rect(x + 4, BASE - 26, 2, 2, '#c084fc')
      p.lights.push({ kind: 'rune', x: x + 4, y: BASE - 26 })
      break
  }
}

/** Hornea la ciudad del horizonte; `null` si el nivel es 0 (sin fundar). */
export function bakeCity(biome: BiomeId, phase: DayPhase, level: number): BakedLayer | null {
  if (level <= 0) return null
  const p = new CityPainter(PALETTE[biome], shader(phase, 'far'), phase)
  mound(p, level >= 5 ? 66 : level >= 4 ? 48 : level >= 3 ? 38 : 26)
  if (level === 1) level1(p)
  else if (level === 2) level2(p)
  else if (level === 3) level3(p, false)
  else level4(p)
  if (level >= 5) landmark(p, biome)
  toonPass(p.canvas, 'far')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights: p.lights }
}
