import type { SpeciesId } from '../../src/game/speciesCatalog'
import type { AchievementId } from '../../src/game/progression/AchievementSystem'
import { RELIC_IDS } from '../../src/game/crew/FieldCrew'
import type { MorphId } from '../../src/game/sanctuary/Genome'
import type { DayPhase } from '../../src/game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../src/game/world/biomes'
import { AMBER, ball, LIT, OAK, post, tent, WHITE } from '../../src/render/art/build'
import { broadleaf } from '../../src/render/art/flora'
import { Painter, ramp, rgb, tone } from '../../src/render/art/Painter'
import { crestArt } from '../../src/render/Crest'
import { amberStatueArt } from '../../src/render/DecorArt'
import type { IconId } from '../../src/render/IconArt'
import { inclusionGem, skeletonMount } from '../../src/render/LabArt'
import { cartArt, CART_X, CART_Y, wheelArt } from '../../src/render/mine/props'
import { doctorPortrait } from '../../src/render/people/doctor'
import { balloonArt } from '../../src/render/sky/props'
import { sheetPortrait, variantSheet } from '../../src/render/sprites/DinoVariants'
import { dinoDrawing, dinoPortrait } from '../../src/render/sprites/HdDinosaurs'
import { createCanvas, ctx2d } from '../../src/render/sprites/pixelArt'
import { nestArt } from '../../src/render/TrailArt'
import { trophyArt } from '../../src/render/TrophyArt'
import { museumFacadeArt, MUSEUM_SMALL_H, MUSEUM_SMALL_W } from '../../src/render/park/MuseumFacade'
import { shipArt } from '../../src/render/voyage/shipArt'
import type { SoftImage } from './SoftCanvas'
import { pixelsOf } from './SoftCanvas'
import { shrinkTo, twice } from './enlarge'
import { bigIcon, bust, FOOT, Picture, SIDE, toCanvas, type Tier } from './Picture'
import { fence, hall, mineScene, seaScene, sightScene, skyScene } from './places'
import { scenery } from './scenery'

/** (L5·91) Cómo es cada logro: su metal, la cifra de su placa y el dibujo. Todo sale del arte del juego. */
export interface AchievementLook {
  readonly tier: Tier
  readonly count?: string
  paint(s: Picture): void
}

const land = (s: Picture, biome: PlayableBiomeId, phase: DayPhase, x: number, veil?: number): Picture => s.scene(scenery(biome, phase, x, SIDE), veil)
const half = (c: HTMLCanvasElement, k = 0.5): HTMLCanvasElement => toCanvas(shrinkTo(pixelsOf(c), Math.round(c.width * k), Math.round(c.height * k)))
const fit = (c: HTMLCanvasElement, w: number): HTMLCanvasElement => half(c, w / c.width)
const double = (c: HTMLCanvasElement): HTMLCanvasElement => toCanvas(twice(pixelsOf(c)))
const morph = (id: SpeciesId, m: MorphId, region: 'polar' | 'basalt' | 'luminous' | null = null): HTMLCanvasElement => sheetPortrait(variantSheet(id, false, m, false, 0, false, false, region))
/** Un lienzo suelto pintado con las piezas del juego. */
function piece(w: number, h: number, paint: (p: Painter) => void): HTMLCanvasElement {
  const p = new Painter(w, h)
  paint(p)
  return p.canvas()
}
/** Un icono del juego, enorme, con rayos detrás. */
const emblem = (id: IconId, k = 5, ray = '#ffd98a', y = 58) => (s: Picture): Picture => s.rays(64, y, ray, 0.42).glow(64, y, 46, ray, 0.4).icon(id, 64, y, k)

const PAPER = ramp('#eadcbc', 0.7, '#7a5a4a', '#ffffff')
const LEATHER = ramp('#7a3f2c', 1, '#200c18', '#ffc890')
const SHELL = ramp('#e8d8b4', 0.9, '#6a4a5a', '#fffdf0')
const GOLD_LEAF = ramp('#e0a030', 1, '#5a2418', '#fff4b0')

/** Copia instantánea: papel con su paisaje y su animal dentro. */
function print(id: SpeciesId, biome: PlayableBiomeId, phase: DayPhase, x: number, w: number, h: number): HTMLCanvasElement {
  const view = scenery(biome, phase, x, w - 10)
  return piece(w, h, (p) => {
    p.area(0, 0, w, h, (i, j) => tone(PAPER, 0.5 - (i + j) / (w + h) + (i === 0 || j === 0 ? 0.4 : 0)))
    const inner = createCanvas(w - 10, h - 18)
    ctx2d(inner).drawImage(view, 0, h - 18 - 132)
    p.paste(inner, 5, 5)
    const d = dinoDrawing(id, w - 18, h - 30)
    p.paste(d, Math.round(w / 2 - d.width / 2), h - 21 - d.height)
  })
}

/** Lágrima de ámbar con algo dentro. */
function drop(rx: number, ry: number, inside: HTMLCanvasElement): HTMLCanvasElement {
  const [w, h] = [rx * 2 + 4, ry * 2 + 4]
  return piece(w, h, (p) => {
    const [cx, cy] = [w / 2 - 0.5, h / 2 - 0.5]
    const at = (x: number, y: number): readonly [number, number, number] => {
      const v = (y - cy) / ry
      const u = (x - cx) / (rx * (1 - Math.max(0, -v) ** 2 * 0.42))
      return [u, v, u * u + v * v]
    }
    p.begin()
    p.area(0, 0, w, h, (x, y) => {
      const [u, v, d] = at(x, y)
      return d > 1 ? null : tone(AMBER, 0.15 + d * 0.5 - (u + v) * 0.34 + (p.noise(x, y, 9, 6) - 0.5) * 0.5)
    })
    p.end({ ink: 0.8, shadow: 0 })
    p.paste(inside, Math.round(cx - inside.width / 2 + 0.5), Math.round(cy - inside.height / 2 + 3))
    // La resina por delante: tiñe lo de dentro y brilla arriba a la izquierda.
    p.area(0, 0, w, h, (x, y) => {
      const [u, v, d] = at(x, y)
      if (d > 0.97) return null
      const under = p.get(x, y)
      if (!under) return null
      const shine = Math.hypot(u + 0.42, (v + 0.44) * 1.2)
      const k = shine < 0.16 ? 0.85 : shine < 0.24 ? 0.4 : 0.26
      const c = shine < 0.24 ? rgb('#fff8d8') : tone(AMBER, 0.3 - d * 0.6)
      return [under[0] + (c[0] - under[0]) * k, under[1] + (c[1] - under[1]) * k, under[2] + (c[2] - under[2]) * k]
    })
  })
}

/** Huevo que se abre: la mitad de abajo entera, el borde roto y, encima, un trozo de cáscara. */
function hatching(id: SpeciesId): HTMLCanvasElement {
  const chick = dinoDrawing(id, 74, 62)
  return piece(96, 96, (p) => {
    const [cx, cy, rx, ry] = [48, 60, 33, 35]
    const jag = (x: number): number => 55 + (Math.abs(((x + 60) % 14) - 7) - 3.5) * 1.7
    p.begin()
    p.area(cx - rx, 40, cx + rx + 1, 64, (x, y) => (Math.hypot((x - cx) / (rx - 2), (y - 57) / 9) > 1 ? null : tone(SHELL, -1.3)))
    p.end({ ink: 0.7, shadow: 0 })
    p.paste(chick, Math.round(cx - chick.width / 2) + 2, 8)
    p.begin()
    p.area(cx - rx, 40, cx + rx + 1, cy + ry + 1, (x, y) => {
      const [u, v] = [(x - cx) / rx, (y - cy) / ry]
      if (u * u + v * v > 1 || y < jag(x)) return null
      const spot = p.noise(x, y, 7, 11) > 0.66
      return tone(spot ? ramp('#c98a5a', 0.9, '#5a2a3a', '#ffe0b8') : SHELL, 0.42 - u * 0.45 - v * 0.4 + (y < jag(x) + 2 ? 0.5 : 0))
    })
    p.end({ ink: 0.75, shadow: 0 })
  })
}

/** Fila de estrellas de la calificación. */
const stars = (s: Picture, n: number, cx: number, y: number, k: number, gap: number, arc = 0): Picture => {
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0
    s.put(star(k), cx + u * gap * ((n - 1) / 2) - k, y - k + u * u * arc)
  }
  return s
}
function star(r: number): HTMLCanvasElement {
  return piece(r * 2 + 1, r * 2 + 1, (p) => {
    p.begin()
    p.area(0, 0, r * 2 + 1, r * 2 + 1, (x, y) => {
      const [dx, dy] = [x - r, y - r - r * 0.06]
      const a = Math.atan2(dx, -dy)
      const seg = (Math.PI * 2) / 5
      const f = Math.abs((((a % seg) + seg) % seg) - seg / 2) / (seg / 2)
      const edge = r * (0.45 + 0.52 * f ** 1.25)
      const d = Math.hypot(dx, dy)
      if (d > edge) return null
      return tone(AMBER, 0.5 - (dx + dy) / r * 0.5 + (d < edge * 0.55 ? 0.25 : 0))
    })
    p.end({ ink: 0.85, shadow: 0 })
  })
}

/** Fogata de campamento. */
function fire(): HTMLCanvasElement {
  return piece(30, 34, (p) => {
    for (const [a, b] of [[2, 27], [27, 2]] as const) {
      p.begin()
      p.line(a, 32, b, 27, 4, tone(OAK, 0))
      p.end()
    }
    p.begin()
    p.area(4, 2, 26, 30, (x, y) => {
      const t = (30 - y) / 28
      const u = Math.abs(x - 15 - Math.sin(t * 5) * 2.4) / (10 * (1 - t) ** 0.8 + 0.2)
      return u > 1 ? null : u < 0.45 && t < 0.6 ? tone(LIT, 1) : tone(AMBER, 0.5 - u * 0.9)
    })
    p.end({ ink: 0.6, shadow: 0 })
  })
}

const trio = (s: Picture): Picture => s
  .who('tracker', 'point', 3, 34, { tier: 4 })
  .who('paleontologist', 'idle', 0, 94, { tier: 4, flip: true })
  .who('ranger', 'idle', 0, 64, { tier: 5 })

export const ACHIEVEMENT_ART: Readonly<Record<AchievementId, AchievementLook>> = {
  first_rescue: { tier: 'bronze', paint: (s) => land(s, 'fern_valley', 'day', 210).glow(64, 66, 58, '#fff2b0', 0.5).dino('triceratops', 62, FOOT, 104, 74).icon('heart', 98, 30, 2) },
  rescues_25: { tier: 'silver', count: '25', paint: (s) => land(s, 'fern_valley', 'dawn', 60).rays(62, 50, '#ffe0a0', 0.35).put(bust('ranger', 1), 22, 42) },
  all_species: {
    tier: 'silver',
    paint: (s) => land(s, 'fern_valley', 'dusk', 330, 0.1).glow(64, 60, 60, '#ffcf80', 0.4)
      .dino('dimorphodon', 98, 44, 40, 32, { ground: false }).dino('brachiosaurus', 46, 104, 88, 88)
      .dino('trex', 92, 108, 54, 46, { flip: true }).dino('stegosaurus', 34, 115, 46, 34).dino('triceratops', 78, 118, 44, 32, { flip: true }).dino('compsognathus', 108, 119, 20, 18, { flip: true }),
  },
  first_hatch: { tier: 'bronze', paint: (s) => land(s, 'fern_valley', 'dawn', 400).rays(64, 60, '#fff0c0', 0.5).stand(hatching('protoceratops'), 64, 116) },
  rare_variant: { tier: 'silver', paint: (s) => land(s, 'magnolia_vale', 'day', 100).rays(64, 62, '#ffe6ff', 0.45).dino('parasaurolophus', 64, FOOT, 104, 84, { rare: true, halo: '#fff6d0' }).sparks([[22, 32, 7], [104, 26, 9], [112, 78, 5], [16, 82, 4]]) },
  park_level_5: { tier: 'silver', paint: (s) => land(s, 'golden_grove', 'day', 20).glow(64, 60, 60, '#ffe6a8', 0.4).stand(gate(), 64, 114) },
  funds_100k: {
    tier: 'gold',
    paint: (s) => {
      land(s, 'golden_grove', 'dusk', 160).rays(64, 52, '#ffe08a', 0.5)
      const coin = bigIcon('funds', 2)
      for (const [x, y] of [[14, 92], [36, 96], [58, 92], [80, 96], [24, 82], [47, 80], [70, 82]] as const) s.put(coin, x, y)
      s.icon('funds', 64, 48, 4).sparks([[92, 24, 8], [30, 30, 5]])
    },
  },
  pomodoro_10: { tier: 'bronze', count: '10', paint: (s) => void emblem('timer', 5, '#ffe2a8', 56)(land(s, 'fern_valley', 'day', 20)) },
  expedition_canyon: { tier: 'bronze', paint: (s) => land(s, 'amber_canyon', 'dusk', 350, 0.08).glow(64, 70, 56, '#ffc070', 0.4).dino('carnotaurus', 62, FOOT, 108, 84) },
  incident_10: {
    tier: 'silver',
    count: '10',
    paint: (s) => {
      land(s, 'fern_valley', 'night', 40, 0.05).glow(64, 70, 58, '#6fd0ff', 0.28).dino('allosaurus', 62, FOOT, 106, 80)
      fence(s.p, 114, '#8fe6ff')
    },
  },
  album_complete: { tier: 'amber', paint: (s) => void emblem('album', 6, '#ffd070', 62)(land(s, 'golden_grove', 'dusk', 420)).sparks([[26, 24, 7], [106, 30, 8], [100, 104, 5]]) },
  photos_100: { tier: 'silver', count: '100', paint: (s) => void emblem('station_safari', 6, '#c8f0ff', 54)(land(s, 'primordial_canopy', 'day', 200)) },
  three_stars: { tier: 'bronze', paint: (s) => void stars(land(s, 'fern_valley', 'day', 300, 0.45).put(print('stegosaurus', 'fern_valley', 'day', 200, 96, 80), 16, 12), 3, 64, 104, 12, 27) },
  three_stars_10: {
    tier: 'gold',
    count: '10',
    paint: (s) => {
      land(s, 'amber_canyon', 'day', 100, 0.5).rays(58, 60, '#ffe0a0', 0.35)
      s.put(cover(), 20, 12)
    },
  },
  hatch_10: { tier: 'silver', count: '10', paint: (s) => land(s, 'tar_marsh', 'day', 90).glow(64, 74, 54, '#fff0c0', 0.5).stand(double(nestArt()), 64, 108, { ground: false }) },
  sectors_10: { tier: 'silver', count: '10', paint: (s) => void emblem('map', 5, '#ffe6b0', 54)(s.scene(seaScene(SIDE, 30, 'day', 'fern_valley', -130), 0.12)) },
  camps_3: {
    tier: 'silver',
    paint: (s) => {
      land(s, 'fern_valley', 'night', 300, 0)
      s.put(piece(SIDE, SIDE, (p) => {
        tent(p, 32, 102, 46, 36, ramp('#c8743c', 1, '#241030', '#ffe0a8'), { lit: true, seed: 2 })
        tent(p, 98, 102, 46, 36, ramp('#4a8a84', 1, '#101c34', '#e8fff0'), { lit: true, seed: 5 })
        tent(p, 64, 110, 58, 46, ramp('#d8b77a', 1, '#2c1a38', '#fff4d0'), { lit: true, seed: 3 })
      }), 0, 0).glow(64, 104, 46, '#ffb050', 0.4).put(fire(), 92, 84)
    },
  },
  chronicle_done: { tier: 'gold', paint: (s) => void emblem('scroll', 6, '#ffe8b8', 62)(land(s, 'mirror_salt', 'dusk', 200)) },
  ranger_20: { tier: 'gold', count: '20', paint: (s) => land(s, 'frost_plateau', 'night', 180, 0).rays(62, 52, '#9ff0d0', 0.4).put(bust('ranger', 5, 'frost_plateau'), 22, 42) },
  spec_full: {
    tier: 'silver',
    paint: (s) => {
      land(s, 'primordial_canopy', 'day', 330).rays(64, 60, '#eaffc0', 0.4).who('tracker', 'point', 3, 64, { tier: 4 })
      for (const [x, y] of [[26, 34], [64, 20], [102, 34]] as const) s.put(star(11), x - 11, y - 11)
    },
  },
  synergy_max: { tier: 'gold', paint: (s) => land(s, 'magnolia_vale', 'dusk', 250).rays(64, 54, '#ffd0c0', 0.45).put(bust('photographer', 3), 48, 42, { flip: true }).put(bust('vet', 3), 0, 42).icon('heart', 64, 26, 2) },
  daily_10: { tier: 'bronze', count: '10', paint: (s) => void emblem('calendar', 5, '#fff0d0', 54)(land(s, 'magnolia_vale', 'day', 330)) },
  flow_first: { tier: 'bronze', paint: (s) => void emblem('flame', 6, '#ffb060', 60)(land(s, 'ochre_dunes', 'dusk', 60)) },
  prestige_1: { tier: 'gold', paint: (s) => land(s, 'primordial_canopy', 'dawn', 80).rays(64, 62, '#fff0b8', 0.5).put(crestArt(46, { shield: 'round', icon: 'amber', field: 2, mark: 1 }), 18, 16).sparks([[22, 26, 6], [108, 98, 7]]) },
  onboarding: { tier: 'bronze', paint: (s) => void emblem('expedition', 5, '#ffe9b0', 62)(land(s, 'fern_valley', 'day', 420)) },
  lagoon_dive: { tier: 'bronze', paint: (s) => land(s, 'coral_lagoon', 'day', 20, 0.05).glow(64, 60, 58, '#d8fff4', 0.35).dino('plesiosaurus', 64, 96, 108, 72, { ground: false }).put(bubbles(), 82, 10, { halo: null }) },
  frontier_biomes: {
    tier: 'silver',
    paint: (s) => {
      // Tres islas en tres franjas inclinadas.
      const strips = [scenery('tar_marsh', 'day', 100, SIDE), scenery('frost_plateau', 'night', 176, SIDE), scenery('ash_peaks', 'dusk', 210, SIDE)].map((c) => pixelsOf(c))
      s.p.area(0, 0, SIDE, SIDE, (x, y) => {
        const t = (x + (64 - y) * 0.28) / (SIDE / 3)
        const k = Math.max(0, Math.min(2, Math.floor(t)))
        const d = Math.min(Math.abs(t - 1), Math.abs(t - 2)) * (SIDE / 3)
        return d < 1.6 ? tone(AMBER, d < 0.8 ? 0.8 : -0.2) : rgbAt(strips[k], x, y + 12)
      })
      s.who('tracker', 'hike', 3, 64, { tier: 2, halo: '#ffe0a0' })
    },
  },
  morph_first: { tier: 'silver', paint: (s) => land(s, 'primordial_canopy', 'night', 40).rays(64, 66, '#dff0ff', 0.4).stand(morph('styracosaurus', 'albino'), 64, FOOT, { halo: '#e8f6ff' }).sparks([[26, 30, 6], [100, 24, 8]]) },
  stars_5: { tier: 'gold', paint: (s) => void stars(land(s, 'golden_grove', 'day', 260).rays(64, 70, '#fff0b0', 0.5).stand(half(amberStatueArt('day'), 0.62), 64, 116), 5, 64, 26, 11, 23, 16) },
  pomodoro_50: { tier: 'gold', count: '50', paint: (s) => void emblem('find_ochre_hourglass', 5, '#ffd890', 54)(land(s, 'ochre_dunes', 'dawn', 300)) },
  skeleton_first: { tier: 'silver', paint: (s) => s.scene(hall(), 0.12).glow(64, 74, 56, '#fff0d0', 0.4).put(crop(skeletonMount('triceratops', true)), 4, 34, { ground: true }) },
  skeletons_all: { tier: 'gold', paint: (s) => s.scene(hall(SIDE, '#9fd8ff'), 0.2).rays(64, 66, '#ffe8c0', 0.4).put(crop(skeletonMount('trex', true)), 2, 32, { ground: true }).sparks([[104, 26, 7], [24, 32, 5]]) },
  rift_first: { tier: 'silver', paint: (s) => land(s, 'geothermal_rift', 'night', 130, 0).glow(64, 84, 54, '#ff9040', 0.3).dino('cryolophosaurus', 62, FOOT, 104, 78, { halo: '#ffb060' }) },
  ancestral_first: { tier: 'gold', paint: (s) => land(s, 'ash_peaks', 'night', 220, 0.2).rays(64, 66, '#ff5a3c', 0.5).stand(dinoPortrait('spinosaurus', false, 'idle', 0, true), 64, FOOT, { halo: '#ff7a3c' }) },
  weekly_full: { tier: 'silver', paint: (s) => void emblem('goal', 6, '#ffe6b0', 64)(land(s, 'permian_basin', 'dawn', 40)).put(crumbs(7), 15, 102, { halo: null }) },
  research_5: { tier: 'silver', count: '5', paint: (s) => s.scene(hall(SIDE, '#a8f0e0'), 0.05).glow(62, 56, 52, '#d8fff4', 0.45).put(double(doctorPortrait('happy')), 22, 42) },
  depth_25: { tier: 'gold', count: '25', paint: (s) => void emblem('signpost', 6, '#d8e8ff', 60)(land(s, 'frost_plateau', 'dawn', 60, 0.25)) },
  abyss_10: { tier: 'silver', count: '10', paint: (s) => land(s, 'twilight_deep', 'night', 330, 0).glow(58, 52, 50, '#58d8e8', 0.4).dino('dunkleosteus', 62, 82, 104, 62, { ground: false, halo: '#58d8e8' }) },
  migrant_5: {
    tier: 'silver',
    count: '5',
    paint: (s) => land(s, 'permian_basin', 'dusk', 250, 0.05).glow(64, 60, 60, '#ffb070', 0.4)
      .dino('parasaurolophus', 96, 88, 40, 34, { alpha: 1 }).dino('parasaurolophus', 26, 90, 44, 36).dino('parasaurolophus', 60, 98, 56, 46).dino('parasaurolophus', 44, 114, 76, 60),
  },
  defeats_1000: { tier: 'gold', count: '1000', paint: (s) => void trio(land(s, 'amber_canyon', 'dawn', 180).rays(64, 50, '#ffe6b0', 0.4)) },
  streak_7: { tier: 'silver', count: '7', paint: (s) => void emblem('sun', 6, '#fff0a0', 58)(land(s, 'mirror_salt', 'dawn', 60)) },
  streak_30: { tier: 'gold', count: '30', paint: (s) => s.scene(seaScene(SIDE, 200, 'dusk', 'primordial_canopy', -146, 6), 0).icon('moon', 96, 32, 3).put(sail(), 14, 78) },
  focus_25h: { tier: 'gold', count: '25', paint: (s) => land(s, 'mirror_salt', 'night', 120, 0.2).rays(60, 58, '#ffc860', 0.5).put(drop(38, 46, bigIcon('timer', 3)), 20, 10) },
  visitor_services: { tier: 'silver', paint: (s) => land(s, 'golden_grove', 'day', 200).glow(64, 56, 58, '#fff0c0', 0.5).stand(facade(), 64, 78).icon('show_meal', 36, 92, 3).icon('gift', 92, 92, 3) },
  morphs_10: {
    tier: 'gold',
    count: '10',
    paint: (s) => land(s, 'magnolia_vale', 'dawn', 180).rays(64, 60, '#ffffff', 0.35)
      .stand(fit(morph('stegosaurus', 'melanistic'), 56), 36, 60).stand(fit(morph('stegosaurus', 'albino'), 56), 92, 60)
      .stand(fit(morph('stegosaurus', 'amber_gold'), 56), 36, 110).stand(fit(morph('stegosaurus', 'feathered'), 56), 92, 88),
  },
  crystal_first: { tier: 'gold', paint: (s) => land(s, 'geothermal_rift', 'night', 300, 0.35).rays(64, 64, '#ffc860', 0.6).stand(morph('triceratops', 'amber_crystal'), 64, FOOT, { halo: '#ffd060' }).sparks([[24, 34, 8], [104, 30, 7], [110, 86, 5]]) },
  regional_5: { tier: 'silver', count: '5', paint: (s) => land(s, 'frost_plateau', 'night', 400, 0).glow(60, 66, 56, '#a8f0ff', 0.35).stand(morph('edmontonia', 'normal', 'polar'), 62, 108, { halo: '#c8f4ff' }) },
  clade_first: { tier: 'silver', paint: (s) => void emblem('clade', 6, '#d8ffb0', 64)(land(s, 'primordial_canopy', 'day', 430)) },
  clades_all: {
    tier: 'gold',
    paint: (s) => land(s, 'golden_grove', 'dawn', 330, 0.3).rays(64, 54, '#fff0b0', 0.6).put(piece(SIDE, SIDE, (p) => {
      broadleaf(p, 64, 116, 104, 104, GOLD_LEAF, OAK, 4, { dots: ramp('#ffd860', 0.8, '#a04a1c', '#fffbe0'), dotAmount: 0.18 })
      for (const [x, y] of [[26, 58], [42, 34], [64, 24], [86, 36], [102, 60], [48, 60], [80, 62], [64, 46]] as const) ball(p, x, y, 6, 7, AMBER)
    }), 0, 0),
  },
  inclusions_all: {
    tier: 'gold',
    paint: (s) => {
      s.scene(hall(SIDE, '#ffd890'), 0.45).rays(64, 62, '#ffc860', 0.45)
      for (const [i, x, y] of [[0, 32, 34], [4, 96, 34], [9, 32, 92], [13, 96, 92]] as const) s.put(half(inclusionGem(i, true), 0.72), x - 23, y - 23)
      s.put(inclusionGem(1, true), 32, 30)
    },
  },
  engineer_max: { tier: 'gold', paint: (s) => land(s, 'ash_peaks', 'dusk', 330, 0.1).rays(62, 50, '#ffd090', 0.4).put(bust('engineer', 5), 14, 42).icon('wrench', 100, 34, 3) },
  biomes_10: { tier: 'silver', count: '10', paint: (s) => s.scene(seaScene(SIDE, 60, 'day', 'magnolia_vale', -170, 9), 0).put(ship(), 4, 50, { halo: null }) },
  species_108: {
    tier: 'amber',
    count: '108',
    paint: (s) => land(s, 'golden_grove', 'dusk', 60, 0.05).rays(64, 40, '#ffe0a0', 0.5)
      .dino('quetzalcoatlus', 96, 40, 52, 34, { ground: false }).dino('brachiosaurus', 34, 98, 84, 84).dino('trex', 92, 100, 66, 56, { flip: true })
      .dino('spinosaurus', 34, 110, 58, 36).dino('stegosaurus', 78, 112, 44, 30, { flip: true }).dino('triceratops', 24, 118, 38, 26),
  },
  bossrush_clear: { tier: 'gold', paint: (s) => land(s, 'ochre_dunes', 'dusk', 200, 0.12).rays(64, 60, '#ff9a50', 0.45).dino('giganotosaurus', 64, FOOT, 110, 80).icon('station_apex', 64, 24, 2) },
  endless_25: { tier: 'amber', count: '25', paint: (s) => void emblem('dest_shaft', 6, '#58d8ff', 58)(s.scene(mineScene(SIDE, 9, 4), 0.2)) },
  inspector_s: { tier: 'gold', paint: (s) => land(s, 'golden_grove', 'day', 350, 0.25).rays(64, 54, '#fff0a8', 0.55).put(double(trophyArt('S', true)), 20, 14).sparks([[24, 28, 7], [106, 34, 8]]) },
  park_lv8: { tier: 'amber', paint: (s) => land(s, 'golden_grove', 'night', 120, 0).rays(64, 48, '#ffb040', 0.5).stand(half(amberStatueArt('night'), 0.8), 64, 118, { halo: null }).sparks([[22, 26, 7], [106, 22, 8], [112, 70, 5]]) },
  districts_3: { tier: 'silver', paint: (s) => land(s, 'fern_valley', 'day', 150, 0.3).rays(64, 60, '#fff0c0', 0.4).put(disc('zone_land', '#6aa84a'), 6, 58).put(disc('zone_lagoon', '#3aa8c8'), 68, 58).put(disc('zone_aviary', '#e0a850'), 37, 8) },
  mascot_bond: { tier: 'gold', paint: (s) => land(s, 'fern_valley', 'dusk', 120).glow(64, 72, 58, '#ffd0b0', 0.45).who('vet', 'exam', 3, 40, { tier: 3 }).dino('compsognathus', 90, FOOT, 56, 46, { flip: true }).icon('heart', 72, 32, 3) },
  relics_all: {
    tier: 'gold',
    paint: (s) => {
      s.scene(hall(SIDE, '#ffcf80'), 0.6).rays(64, 64, '#ffd070', 0.3)
      RELIC_IDS.forEach((id, i) => {
        const [x, y] = [23 + (i % 4) * 27.3, 32 + Math.floor(i / 4) * 32]
        s.put(piece(26, 28, (p) => p.area(0, 0, 26, 28, (a, b) => (a === 0 || b === 0 || a === 25 || b === 27 ? tone(AMBER, 0.2) : tone(LEATHER, -0.9)))), x - 13, y - 14)
        s.put(toCanvas(shrinkTo(pixelsOf(bigIcon(`relic_${id}` as IconId, 4)), 22, 22)), x - 11, y - 11, { halo: null })
      })
    },
  },
  rd_complete: { tier: 'gold', paint: (s) => void emblem('rd', 6, '#a8ffe8', 60)(s.scene(hall(SIDE, '#90e8d8'), 0.2)).icon('wrench', 26, 96, 2).icon('dna', 102, 94, 2) },
  mine_deep: {
    tier: 'amber',
    count: '−10',
    paint: (s) => {
      s.scene(mineScene(SIDE, 5, 6), 0).glow(60, 76, 44, '#ffb050', 0.4)
      const cart = createCanvas(60, 52)
      const g = ctx2d(cart)
      const wheel = wheelArt(5)
      for (const x of [-12, 12]) g.drawImage(wheel, 0, 0, 13, 13, CART_X + x - 6, CART_Y - 5, 13, 13)
      g.drawImage(cartArt(3, 'amber_canyon'), 0, 0)
      s.put(double(cart), 2, 10, { ground: true }).icon('pickaxe', 98, 32, 2)
    },
  },
  sky_top: { tier: 'amber', count: '+5', paint: (s) => s.scene(skyScene(SIDE, 120, 'primordial_canopy', 'dawn'), 0).glow(56, 46, 50, '#fff6d8', 0.5).put(balloonArt(), 30, 10) },
  wonders_all: { tier: 'amber', count: '14', paint: (s) => s.scene(sightScene('amberRiver', 'amber_canyon', 'dusk', SIDE, -4), 0).sparks([[24, 30, 8], [100, 72, 7], [92, 24, 6]]) },
  epilogue: { tier: 'amber', paint: (s) => land(s, 'golden_grove', 'dusk', 20, 0.1).rays(64, 58, '#ffc070', 0.55).put(notebook(), 26, 18).put(lantern(), 92, 66).glow(100, 84, 26, '#ffd070', 0.4) },
}

function rgbAt(img: SoftImage | undefined, x: number, y: number): [number, number, number] {
  const o = (y * (img?.width ?? 0) + x) * 4
  return [img?.data[o] ?? 0, img?.data[o + 1] ?? 0, img?.data[o + 2] ?? 0]
}

/** El centro de la fachada del Museo de Fósiles, con las luces encendidas. */
function facade(): HTMLCanvasElement {
  const c = createCanvas(116, MUSEUM_SMALL_H)
  ctx2d(c).drawImage(museumFacadeArt(['trex'], true), Math.round(58 - MUSEUM_SMALL_W / 2), 0)
  return c
}

/** El esqueleto montado, reducido al ancho de la imagen. */
function crop(c: HTMLCanvasElement): HTMLCanvasElement {
  const { data, width, height } = pixelsOf(c)
  let [x0, x1, y0, y1] = [width, 0, height, 0]
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if ((data[(y * width + x) * 4 + 3] ?? 0) > 60) [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x + 1), Math.min(y0, y), Math.max(y1, y + 1)]
  const own = createCanvas(x1 - x0, y1 - y0)
  ctx2d(own).drawImage(c, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0)
  const k = Math.min(1, 116 / own.width, 84 / own.height)
  const out = createCanvas(120, 82)
  const small = k < 1 ? half(own, k) : own
  ctx2d(out).drawImage(small, Math.round(60 - small.width / 2), 82 - small.height)
  return out
}

/** Entrada del Santuario: dos pilares de piedra, el dintel con su ámbar y las puertas abiertas. */
function gate(): HTMLCanvasElement {
  const stone = ramp('#a08a78', 1, '#2a1c34', '#fff0d8')
  return piece(116, 100, (p) => {
    const brick = (x: number, y: number, l: number): number => l - (y % 9 === 0 || (x + (Math.floor(y / 9) % 2 ? 6 : 0)) % 12 === 0 ? 0.55 : 0) + (p.noise(x, y, 5, 3) - 0.5) * 0.5
    for (const x of [14, 101]) {
      p.begin()
      p.area(x - 12, 22, x + 13, 99, (i, j) => tone(stone, brick(i, j, 0.35 - (i - x) * 0.05)))
      p.end({ ink: 0.75, shadow: 0 })
      p.begin()
      p.area(x - 14, 16, x + 15, 24, (_i, j) => tone(stone, j < 18 ? 0.8 : 0))
      p.end({ ink: 0.75, shadow: 0 })
      ball(p, x, 9, 7, 8, AMBER)
    }
    p.begin()
    p.area(24, 26, 92, 42, (i, j) => tone(OAK, j < 28 ? 0.8 : j > 39 ? -0.7 : 0.15 + (p.noise(i, j * 3, 8, 5) - 0.5) * 0.7))
    p.end({ ink: 0.75, shadow: 0 })
    ball(p, 58, 34, 9, 10, AMBER)
    for (const [x0, dir] of [[28, 1], [87, -1]] as const) {
      p.begin()
      for (let k = 0; k < 4; k++) p.area(Math.min(x0 + dir * k * 5, x0 + dir * (k * 5 + 3)), 46 + k * 2, Math.max(x0 + dir * k * 5, x0 + dir * (k * 5 + 3)) + 1, 98, () => tone(OAK, 0.3 - k * 0.25))
      p.area(Math.min(x0, x0 + dir * 19), 62, Math.max(x0, x0 + dir * 19), 66, () => tone(WHITE, -0.6))
      p.area(Math.min(x0, x0 + dir * 19), 82, Math.max(x0, x0 + dir * 19), 86, () => tone(WHITE, -0.6))
      p.end({ ink: 0.75, shadow: 0 })
    }
  })
}

/** Portada: cabecera, retrato enorme y las tres estrellas. */
function cover(): HTMLCanvasElement {
  return piece(76, 104, (p) => {
    const view = scenery('amber_canyon', 'dusk', 130, 72)
    p.area(0, 0, 76, 104, (x, y) => (x === 0 || y === 0 ? tone(PAPER, 0.9) : tone(PAPER, 0.2)))
    const inner = createCanvas(72, 100)
    ctx2d(inner).drawImage(view, 0, -34)
    p.paste(inner, 2, 2)
    const d = dinoDrawing('trex', 118, 92)
    const face = createCanvas(70, 66)
    ctx2d(face).drawImage(d, 0, 0, 70, 66, 0, 0, 70, 66)
    p.paste(face, 3, 25)
    p.area(2, 2, 74, 19, (x, y) => tone(ramp('#b83a34', 1, '#3a0c20', '#ffd0a0'), 0.25 - (y - 2) * 0.03 + (x % 2) * 0.02))
    for (let i = 0; i < 6; i++) p.rect(8 + i * 10 + (i > 2 ? 2 : 0), 6, 7, 9, tone(PAPER, 0.8))
    for (const [i, w] of [[0, 8], [1, 5], [3, 8], [4, 6]] as const) p.rect(10 + i * 10, 9, w > 6 ? 3 : 2, 3, rgb('#b83a34'))
    p.area(2, 84, 74, 102, () => rgb('#1c1430'))
    for (const i of [0, 1, 2]) p.paste(star(8), 7 + i * 21, 85)
  })
}

/** Siete huellas en fila, los días de la semana. */
function crumbs(n: number): HTMLCanvasElement {
  return piece(98, 14, (p) => {
    for (let i = 0; i < n; i++) ball(p, 7 + i * 14, 7, 5, 5, AMBER)
  })
}

function bubbles(): HTMLCanvasElement {
  return piece(34, 44, (p) => {
    for (const [x, y, r] of [[8, 36, 3], [16, 25, 4], [10, 13, 3], [24, 9, 5], [27, 33, 2]] as const) p.area(x - r, y - r, x + r + 1, y + r + 1, (i, j) => {
      const d = Math.hypot(i - x, j - y)
      return d > r + 0.3 || (d < r - 1 && !(i - x < 0 && j - y < 0 && d < r - 1.4 && d > r - 2.6)) ? null : [226, 255, 250]
    })
  })
}

/** El barco de la travesía, entero y a la mitad de su tamaño, con la popa fuera de cuadro. */
function ship(): HTMLCanvasElement {
  const s = shipArt('day')
  const c = createCanvas(s.back.width, s.back.height)
  const g = ctx2d(c)
  g.drawImage(s.front, 0, 0)
  g.drawImage(s.back, 0, 0)
  const small = half(c, 0.42)
  const out = createCanvas(120, small.height)
  ctx2d(out).drawImage(small, small.width - 120, 0, 120, small.height, 0, 0, 120, small.height)
  return out
}

function sail(): HTMLCanvasElement {
  return toCanvas(shrinkTo(pixelsOf(bigIcon('ship', 3)), 48, 48))
}

/** Medallón con el icono de una zona del Parque. */
function disc(id: IconId, c: string): HTMLCanvasElement {
  const r = ramp(c, 1, '#141030', '#ffffff')
  return piece(54, 54, (p) => {
    p.begin()
    p.area(0, 0, 54, 54, (x, y) => {
      const d = Math.hypot(x - 26.5, y - 26.5)
      if (d > 26) return null
      return d > 22 ? tone(AMBER, 0.2 - (x + y - 53) * 0.02) : tone(r, -0.15 - (x + y - 53) * 0.015)
    })
    p.end({ ink: 0.85, shadow: 0 })
    p.paste(toCanvas(shrinkTo(pixelsOf(bigIcon(id, 4)), 40, 40)), 7, 7)
  })
}

/** El cuaderno de la doctora, cerrado, con su cinta y el broche de ámbar. */
function notebook(): HTMLCanvasElement {
  return piece(70, 92, (p) => {
    p.begin()
    p.area(6, 4, 69, 91, (x, y) => tone(PAPER, x % 2 ? 0.3 : -0.2 + (y > 87 ? -0.4 : 0)))
    p.end({ ink: 0.8, shadow: 0 })
    p.begin()
    p.area(1, 1, 64, 87, (x, y) => {
      const d = Math.min(x - 1, y - 1, 63 - x, 86 - y)
      if (d < 2) return tone(LEATHER, 0.55 - (x + y) * 0.004)
      const line = d === 5 && x > 12
      const spine = x < 11
      return line ? tone(AMBER, 0.1) : tone(LEATHER, (spine ? -0.55 : 0.05) + (p.noise(x, y, 6, 8) - 0.5) * 0.6 - (x + y) * 0.002)
    })
    p.end({ ink: 0.85, shadow: 0 })
    for (const y of [14, 72]) p.rect(1, y, 10, 3, tone(AMBER, 0.3))
    ball(p, 37, 40, 14, 16, AMBER)
    p.begin()
    p.rect(50, 1, 5, 86, tone(ramp('#b83a34'), -0.1))
    p.rect(50, 1, 1, 86, tone(ramp('#b83a34'), 0.5))
    p.end({ ink: 0.6, shadow: 0.2 })
    ball(p, 52, 62, 5, 5, AMBER)
  })
}

function lantern(): HTMLCanvasElement {
  return piece(26, 50, (p) => {
    post(p, 13, 4, 10, 3, OAK)
    p.begin()
    p.area(3, 10, 23, 48, (x, y) => {
      if (y < 15 || y > 42) return tone(OAK, y < 12 || y === 43 ? 0.6 : -0.2)
      if (x < 6 || x > 19 || x === 13) return tone(OAK, 0.1)
      return tone(LIT, 1 - Math.hypot((x - 13) / 8, (y - 30) / 14) * 0.9)
    })
    p.end({ ink: 0.8, shadow: 0 })
  })
}

/** La imagen terminada de un logro (128 px), con su marco. */
export function achievementPicture(id: AchievementId): Picture {
  const look = ACHIEVEMENT_ART[id]
  const s = new Picture()
  look.paint(s)
  return s.frame(look.tier, look.count)
}
