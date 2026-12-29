import type { DayPhase } from '../../src/game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../src/game/world/biomes'
import { bayer, clamp, mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from '../../src/render/art/Painter'
import type { SkeletonId } from '../../src/game/sanctuary/Lab'
import { inclusionGem, skeletonMount } from '../../src/render/LabArt'
import type { ScenicKind } from '../../src/render/landmarks'
import { fossil, vein } from '../../src/render/mine/stamps'
import { dinoDrawing } from '../../src/render/sprites/HdDinosaurs'
import { ctx2d } from '../../src/render/sprites/pixelArt'
import type { SpeciesId } from '../../src/game/speciesCatalog'
import type { SoftImage } from './SoftCanvas'
import { pixelsOf } from './SoftCanvas'
import { GROUND, SCENE_H } from './scenery'
import { shrinkTo } from './enlarge'
import { toCanvas } from './Picture'
import { sightScene } from './places'

/**
 * (L5·91) Fondos de perfil: 480 × 270 píxeles del juego, ampliados cuatro veces. Arriba, una maravilla y sus animales; debajo, lo que esa
 * isla guarda en el subsuelo, que se apaga hasta el negro. La columna del perfil tapa el centro, así que lo importante va a los lados.
 */
export const PROFILE_W = 480
export const PROFILE_H = 270
export const PROFILES = ['amber_river', 'twilight_garden', 'fern_falls'] as const
export type ProfileId = (typeof PROFILES)[number]

interface Beast { readonly id: SpeciesId; readonly x: number; readonly foot: number; readonly w: number; readonly h: number; readonly flip?: boolean; readonly rare?: boolean }
interface Look {
  readonly biome: PlayableBiomeId
  readonly phase: DayPhase
  readonly wonder: ScenicKind
  readonly dx: number
  readonly soil: string
  readonly glow: string
  readonly beasts: readonly Beast[]
  readonly bones: readonly (readonly [id: SkeletonId, x: number, y: number])[]
  /** Gota de ámbar con algo dentro: cuál y dónde. */
  readonly gems: readonly (readonly [i: number, x: number, y: number])[]
}

const LOOKS: Readonly<Record<ProfileId, Look>> = {
  amber_river: {
    biome: 'amber_canyon', phase: 'dusk', wonder: 'amberRiver', dx: -168, soil: '#8a4638', glow: '#ff9a2a',
    beasts: [{ id: 'trex', x: 408, foot: 124, w: 118, h: 96 }, { id: 'velociraptor', x: 132, foot: 126, w: 46, h: 40, flip: true }, { id: 'velociraptor', x: 170, foot: 124, w: 40, h: 34, flip: true }],
    bones: [['triceratops', 4, 142], ['yutyrannus', 240, 150]],
    gems: [[4, 232, 186], [9, 176, 236]],
  },
  twilight_garden: {
    biome: 'twilight_deep', phase: 'night', wonder: 'lilyRaft', dx: 0, soil: '#3c4c74', glow: '#4ad0e0',
    beasts: [{ id: 'elasmosaurus', x: 400, foot: 92, w: 140, h: 88 }, { id: 'ichthyosaurus', x: 70, foot: 58, w: 78, h: 44, flip: true }, { id: 'ichthyosaurus', x: 124, foot: 84, w: 56, h: 34, flip: true }],
    bones: [['mosasaurus', 0, 144], ['sarcosuchus', 240, 148]],
    gems: [[1, 250, 180], [13, 196, 232]],
  },
  fern_falls: {
    biome: 'fern_valley', phase: 'dawn', wonder: 'veil', dx: -150, soil: '#6d4a3c', glow: '#ffb040',
    beasts: [{ id: 'brachiosaurus', x: 400, foot: 123, w: 140, h: 98 }, { id: 'parasaurolophus', x: 330, foot: 126, w: 60, h: 48 }, { id: 'compsognathus', x: 214, foot: 127, w: 22, h: 20 }, { id: 'compsognathus', x: 236, foot: 126, w: 20, h: 18 }],
    bones: [['dimetrodon', 6, 142], ['argentinosaurus', 236, 144]],
    gems: [[15, 230, 172], [0, 246, 226]],
  },
}

export function profile(id: ProfileId): SoftImage {
  const look = LOOKS[id]
  const p = new Painter(PROFILE_W, PROFILE_H)
  const top = sightScene(look.wonder, look.biome, look.phase, PROFILE_W, look.dx)
  const light = rgb(look.phase === 'dusk' ? '#ffb070' : look.phase === 'dawn' ? '#ffe2b0' : '#58c8e0')

  // El subsuelo, en capas onduladas; cada una con su piedra.
  const strata: readonly [Ramp, Ramp, Ramp] = [ramp(look.soil, 1, '#120a1c', '#ffe0b8'), ramp(hexMix(look.soil, '#5a4a6a', 0.45), 1, '#0c081a', '#f0dcff'), ramp(hexMix(look.soil, '#3a3050', 0.6), 1, '#080614', '#d8d0ff')]
  const F = { tilt: 0, crack: false }
  p.area(0, SCENE_H - 8, PROFILE_W, PROFILE_H, (x, y) => {
    const v = y - SCENE_H + p.noise(x, y * 0.3, 46, 21) * 16
    const band = Math.floor(v / 21)
    const edge = ((v % 21) + 21) % 21 < 1.2
    p.facet(x, y, 10, 31, F)
    return tone(strata[clamp(Math.floor(band / 2), 0, 2) as 0 | 1 | 2], -0.35 + (band % 2 ? 0.16 : -0.06) + p.relief(x, y, 12, 9) * 0.5 + F.tilt * 0.3 - (F.crack ? 0.3 : 0) - (edge ? 0.5 : 0))
  })
  const taken = new Set<number>()
  for (const [bone, x, y] of look.bones) {
    // Huesos enterrados: teñidos por la tierra que los rodea y con su hueco alrededor.
    const art = pixelsOf(skeletonMount(bone, false))
    const solid = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < art.width && j < art.height && (art.data[(j * art.width + i) * 4 + 3] ?? 0) > 90
    p.area(x - 2, y - 2, x + art.width + 2, y + art.height + 2, (px, py) => {
      const [i, j] = [px - x, py - y]
      if (solid(i, j)) {
        taken.add(Math.round(py) * PROFILE_W + Math.round(px))
        const o = (j * art.width + i) * 4
        return mix([art.data[o] ?? 0, art.data[o + 1] ?? 0, art.data[o + 2] ?? 0], rgb(look.soil), 0.32)
      }
      return solid(i - 1, j) || solid(i + 1, j) || solid(i, j - 1) || solid(i, j + 1) ? tone(strata[1], -1.5) : null
    })
  }
  // Las vetas y los fósiles pequeños, donde no haya huesos.
  const free = (x: number, y: number): boolean => {
    for (let j = -13; j <= 13; j += 2) for (let i = -13; i <= 13; i++) if (taken.has((y + j) * PROFILE_W + x + i)) return false
    return look.gems.every(([, gx, gy]) => Math.hypot(gx - x, gy - y) > 32)
  }
  const seams: (readonly [number, number])[] = []
  for (let i = 0; i < 260 && seams.length < 17; i++) {
    const [x, y] = [16 + ((i * 137) % 448), 156 + ((i * 61) % 84)]
    if (free(x, y) && seams.every(([a, b]) => Math.hypot(a - x, b - y) > 34)) seams.push([x, y])
  }
  seams.forEach(([x, y], i) => {
    p.glow(x, y, 26, 24, rgb(look.glow), 0.3)
    p.paste(i % 3 === 1 ? fossil(i) : vein('amber', i % 4), x - 12, y - 12)
  })
  for (const [i, x, y] of look.gems) {
    p.glow(x, y, 34, 32, rgb(look.glow), 0.35)
    const gem = toCanvas(shrinkTo(pixelsOf(inclusionGem(i, true)), 42, 42))
    p.paste(gem, x - 21, y - 21)
  }
  p.paste(top, 0, 0)

  for (const b of look.beasts) {
    let d = dinoDrawing(b.id, b.w, b.h, b.rare ?? false)
    if (b.flip) {
      const c = document.createElement('canvas')
      c.width = d.width
      c.height = d.height
      const g = ctx2d(c)
      g.translate(d.width, 0)
      g.scale(-1, 1)
      g.drawImage(d, 0, 0)
      d = c
    }
    if (b.foot >= GROUND - 2) p.area(b.x - d.width * 0.42, b.foot - 3, b.x + d.width * 0.42, b.foot + 3, (x, y) => (Math.hypot((x - b.x) / (d.width * 0.4), (y - b.foot) / 2.6) > 1 ? null : shade(p, x, y, 0.5)))
    p.paste(d, Math.round(b.x - d.width / 2), b.foot - d.height + 1)
  }

  // La hora de la escena sobre todo, y a negro por abajo y por los lados: sin cortes en pantallas anchas.
  p.area(0, 0, PROFILE_W, PROFILE_H, (x, y) => {
    const side = Math.min(x, PROFILE_W - 1 - x)
    const down = clamp((y - 176) / 82, 0, 1)
    const across = clamp(1 - side / 52, 0, 1)
    const k = clamp(1 - (1 - down ** 1.3) * (1 - across ** 1.7) + (bayer(x, y) - 0.5) * 0.05, 0, 1)
    const c = p.get(x, y) ?? [0, 0, 0]
    const deep = y > SCENE_H ? 0.16 * (1 - down) : 0
    // Steam recomienda fondos oscuros: que el perfil se lea bien encima.
    return mix(mix(mix(c, light, deep * 0.4), DUSK, 0.17), BLACK, k)
  })
  return pixelsOf(p.canvas())
}

const BLACK: RGB = [0, 0, 0]
const DUSK: RGB = [8, 6, 24]
function shade(p: Painter, x: number, y: number, k: number): RGB | null {
  const c = p.get(x, y)
  return c ? mix(c, BLACK, k) : null
}
function hexMix(a: string, b: string, t: number): string {
  return `#${mix(rgb(a), rgb(b), t).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
}
