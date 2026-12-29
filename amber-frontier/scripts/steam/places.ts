import { GROUND_Y } from '../../src/game/config'
import type { PlayableBiomeId } from '../../src/game/world/biomes'
import type { DayPhase } from '../../src/game/world/DayNightSystem'
import { AMBER, cable, OAK, post, STEEL } from '../../src/render/art/build'
import { hanging } from '../../src/render/art/geo'
import { bayer, clamp, mix, Painter, ramp, rgb, tone, type Ramp } from '../../src/render/art/Painter'
import { RECIPES } from '../../src/render/backgrounds/biomes'
import { landmarkSteps, type ScenicKind } from '../../src/render/landmarks'
import { railArt } from '../../src/render/mine/props'
import { vein } from '../../src/render/mine/stamps'
import { createCanvas, ctx2d } from '../../src/render/sprites/pixelArt'
import { cloudSteps, sceneSteps } from '../../src/render/sky/scenes'
import { isleSteps, seaPlane, SEA_TOP, voyageClouds, voyageSky } from '../../src/render/voyage/seaArt'
import { bakeAll, scenery } from './scenery'

/** (L5·91) Sitios que no son el paisaje de una isla: la sala del museo, la mina, el mar abierto y el cielo. Todos de 140 px de alto. */
const H = 140
const STONE = ramp('#7b6f8e', 0.95, '#1c1836', '#f0e4ff')
const FLOOR = ramp('#9a6844', 1, '#2a1626', '#ffe2b4')
const CLOTH = ramp('#8c2f3a', 1, '#2a0c1e', '#ffc0a0')

/** Sala de los fósiles: sillares, dos ventanales por los que entra la tarde, estandartes y suelo de madera. */
export function hall(w = 128, warm = '#ffcf80'): HTMLCanvasElement {
  const p = new Painter(w, H)
  p.area(0, 0, w, H, (x, y) => {
    if (y > 112) return tone(FLOOR, 0.35 - (y - 112) * 0.03 - ((x + (y > 122 ? 9 : 0)) % 26 === 0 ? 0.6 : 0) + (p.noise(x, y * 4, 9, 4) - 0.5) * 0.6)
    if (y > 107) return tone(STONE, y === 108 ? 0.6 : -0.4)
    const row = Math.floor(y / 11)
    const seam = y % 11 === 0 || (x + (row % 2 ? 10 : 0)) % 20 === 0
    return tone(STONE, -0.55 + (p.noise(x, y, 7, 3) - 0.5) * 0.6 - (seam ? 0.45 : 0) - (60 - Math.min(60, y)) * 0.006)
  })
  for (const cx of [w * 0.2, w * 0.8]) {
    p.area(cx - 17, 22, cx + 17, 98, (x, y) => {
      const top = 40 - Math.sqrt(Math.max(0, 1 - ((x - cx) / 16) ** 2)) * 16
      if (Math.abs(x - cx) > 15 || y < top || y > 96) return null
      const rim = Math.abs(x - cx) > 13 || y < top + 2 || y > 94
      if (rim) return tone(STONE, y > 94 ? 0.7 : 0.25)
      const bar = Math.abs(x - cx) < 1 || (y - 40) % 18 === 0
      return bar ? tone(OAK, -0.6) : mix(rgb(warm), rgb('#e0703c'), clamp((y - 30) / 90 + (bayer(x, y) - 0.5) * 0.1, 0, 1))
    })
    p.glow(cx, 116, 26, 9, rgb(warm), 0.5)
  }
  p.area(w / 2 - 15, 14, w / 2 + 15, 74, (x, y) => {
    const u = Math.abs(x - w / 2)
    if (u > 13 || y > 72 - (13 - u) * 0.8 + 6) return null
    return u > 11 ? tone(AMBER, 0.3) : tone(CLOTH, 0.2 - ((x - w / 2) % 7 === 0 ? 0.4 : 0) - (y - 14) * 0.006)
  })
  return p.canvas()
}

/** Galería honda: roca en estratos, ámbar engastado que alumbra, estalactitas y la vía. */
export function mineScene(w: number, seed = 5, amber = 9): HTMLCanvasElement {
  const p = new Painter(w, H)
  const dark = ramp('#4b3c58', 1, '#0c0a1c', '#e8d0e8')
  const warm = ramp('#6a4a54', 1, '#140c20', '#ffdcb0')
  p.area(0, 0, w, H, (x, y) => {
    const band = Math.floor((y + p.noise(x, 0, 40, seed) * 9) / 13)
    const r = band % 3 === 1 ? warm : dark
    // La cueva abierta queda más clara que la roca maciza de arriba y de abajo.
    const roof = 20 + p.noise(x, 0, 26, seed + 2) * 16
    const open = y > roof && y < 113
    p.facet(x, y, 9, seed, FACET)
    return tone(r, (open ? -0.15 : -1.05) + p.relief(x, y, 11, seed) * 0.5 + FACET.tilt * 0.35 - (FACET.crack ? 0.35 : 0))
  })
  hanging(p, 0, w, (x) => 18 + p.noise(x, 0, 26, seed + 2) * 16, 26, dark, seed, 11)
  const spots = Array.from({ length: amber }, (_, i) => [((i + 0.5) / amber) * w + (((i * 37) % 19) - 9), 40 + ((i * 53) % 58)] as const)
  for (const [x, y] of spots) {
    p.glow(x, y, 20, 20, rgb('#ff9a2a'), 0.34)
    p.paste(vein('amber', Math.round(x) % 4), Math.round(x - 12), Math.round(y - 12))
  }
  const floor = ramp('#5a4a58', 1, '#120e1e', '#f0d8c8')
  p.area(0, 112, w, H, (x, y) => (y < 112 + p.noise(x, 0, 9, 7) * 3 ? null : tone(floor, 0.35 - (y - 112) * 0.05 + p.relief(x, y, 6, 8) * 0.5)))
  p.paste(railArt(), 0, 111)
  if (w > 240) p.paste(railArt(), 240, 111)
  return p.canvas()
}
const FACET = { tilt: 0, crack: false }

/** Mar abierto con una isla en el horizonte. */
export function seaScene(w: number, x: number, phase: DayPhase, isle: PlayableBiomeId, at: number, seed = 4): HTMLCanvasElement {
  const c = createCanvas(w, H)
  const g = ctx2d(c)
  g.fillStyle = phase === 'night' ? '#070b22' : phase === 'dusk' ? '#3f2f86' : '#3f97dc'
  g.fillRect(0, 0, w, H)
  g.drawImage(voyageSky(phase), -x, 0)
  g.drawImage(voyageClouds(phase), -x, 0)
  g.drawImage(bakeAll(isleSteps(isle, phase, seed, 0.12)), at, 12)
  for (const k of [0, 1, 2] as const) g.drawImage(seaPlane(k, phase), -x, SEA_TOP[k])
  return c
}

/** Por encima de las nubes: los pilares de roca de una isla y el mar de nubes a sus pies. */
export function skyScene(w: number, x: number, biome: PlayableBiomeId, phase: DayPhase): HTMLCanvasElement {
  const s = bakeAll(sceneSteps(biome, 4, 3, phase))
  const k = bakeAll(cloudSteps(biome, phase))
  const c = createCanvas(w, H)
  const g = ctx2d(c)
  g.fillStyle = RECIPES[biome].sky[phase][0]?.[1] ?? '#000'
  g.fillRect(0, 0, w, H)
  g.drawImage(s.sky, -x, 0)
  g.drawImage(s.far, -x, 0)
  g.drawImage(k.seaFar, -x, H - 48)
  g.drawImage(s.mid, -x * 2, 0)
  g.drawImage(k.seaNear, -x, H - 34)
  return c
}

/** Una maravilla o un paraje dentro de su isla, recortado a `w` px alrededor de su centro. */
export function sightScene(kind: ScenicKind, biome: PlayableBiomeId, phase: DayPhase, w: number, dx = 0): HTMLCanvasElement {
  const c = scenery(biome, phase, 30, w)
  const art = bakeAll(landmarkSteps(kind, biome, phase))
  const at = Math.round(w / 2 - art.img.width / 2 + dx)
  const top = GROUND_Y + 1 - art.img.height
  const g = ctx2d(c)
  for (const s of art.sways) if (s.z === 0) g.drawImage(s.img, at, top)
  g.drawImage(art.img, at, top)
  for (const s of art.sways) if (s.z !== 0) g.drawImage(s.img, at, top)
  return c
}

/** Valla de contención: dos postes con farol y cables tendidos. */
export function fence(p: Painter, foot: number, lit: string): void {
  const r: Ramp = STEEL
  for (const y of [58, 72, 86, 100]) for (const dy of [0, 1]) p.line(8, y + dy, 119, y + dy, 1, dy ? tone(r, -0.8) : rgb(lit), dy ? 0.9 : 0.95)
  for (const x of [22, 106]) {
    post(p, x, 44, foot, 7, r)
    for (const y of [58, 72, 86, 100]) p.rect(x - 5, y - 2, 11, 5, tone(AMBER, 0.2))
    p.begin()
    p.area(x - 6, 32, x + 7, 46, (i, j) => (Math.hypot(i - x, j - 39) > 6 ? null : tone(AMBER, 0.9 - Math.hypot(i - x + 2, j - 41 + 4) * 0.12)))
    p.end()
    p.glow(x, 39, 17, 17, rgb(lit), 0.5, true)
  }
  cable(p, 22, 44, 106, 44, 5, tone(r, -0.4))
}
