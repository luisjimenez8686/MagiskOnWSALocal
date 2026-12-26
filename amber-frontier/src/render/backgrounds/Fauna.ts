import type { DayPhase } from '../../game/world/DayNightSystem'
import type { SpeciesId } from '../../game/speciesCatalog'
import { dinoMini } from '../sprites/HdDinosaurs'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { Painter } from '../art/Painter'
import { tint } from './biomeKit'
import { RECIPES } from './biomes'
import type { Place } from './ProceduralBackgrounds'

/**
 * Manadas, bandadas y cardúmenes al fondo de cada bioma. Son los mismos animales del juego, dibujados
 * pequeños por la distancia y teñidos con la bruma y la hora de su plano. Se mueven con fórmulas del
 * tiempo: sin estado, y sin reservar memoria una vez horneados.
 */
export interface Actor {
  readonly id: SpeciesId
  /** Cuántos van juntos y el hueco libre entre un cuerpo y el siguiente (px). */
  readonly n: number
  readonly gap: number
  /** Tamaño respecto al del primer plano: cuanto más lejos, más pequeño. */
  readonly k: number
  /** Fila de los pies (tierra) o centro del cuerpo (aire y agua). */
  readonly y: number
  /** Velocidad (px/s); el signo es el sentido. */
  readonly v: number
  readonly haze: number
  /** 0 = tras el plano medio · 1 = delante del plano medio. */
  readonly plane: 0 | 1
  readonly way: 'walk' | 'fly' | 'swim' | 'dive'
  /** Dónde está al empezar (fracción del recorrido). */
  readonly at: number
}

export const herd = (id: SpeciesId, way: Actor['way'], n: number, k: number, y: number, v: number, haze: number, at: number, gap: number, plane: 0 | 1 = 0): Actor => ({ id, way, n, k, y, v, haze, at, gap, plane })

export type Cast = Readonly<Partial<Record<Place, readonly Actor[]>>>
const CAST: Cast = {
  fern_valley: [herd('brachiosaurus', 'walk', 2, 0.42, 112, 2.2, 0.4, 0.62, 18), herd('gallimimus', 'walk', 5, 0.36, 114, -15, 0.32, 0.9, 5), herd('pteranodon', 'fly', 3, 0.3, 42, 9, 0.35, 0.2, 10)],
  amber_canyon: [herd('triceratops', 'walk', 3, 0.38, 113, 2.4, 0.34, 0.5, 10), herd('quetzalcoatlus', 'fly', 1, 0.42, 44, -8, 0.3, 0.75, 20)],
  tar_marsh: [herd('ouranosaurus', 'walk', 3, 0.42, 112, -2.2, 0.42, 0.7, 12), herd('tupandactylus', 'fly', 2, 0.42, 46, 9, 0.34, 0.35, 12)],
  frost_plateau: [herd('pachyrhinosaurus', 'walk', 4, 0.36, 113, 2.4, 0.36, 0.42, 8), herd('leaellynasaura', 'walk', 3, 0.52, 118, -13, 0.3, 0.85, 6, 1)],
  coral_lagoon: [herd('elasmosaurus', 'swim', 1, 0.5, 58, 7, 0.52, 0.45, 90), herd('ichthyosaurus', 'swim', 4, 0.32, 78, -17, 0.42, 0.8, 8), herd('archelon', 'swim', 2, 0.42, 46, 5, 0.4, 0.15, 22)],
  ash_peaks: [herd('amargasaurus', 'walk', 3, 0.4, 114, -2, 0.3, 0.6, 14), herd('hatzegopteryx', 'fly', 2, 0.36, 60, 10, 0.3, 0.1, 16)],
  geothermal_rift: [herd('dimorphodon', 'fly', 4, 0.6, 58, 13, 0.28, 0.3, 8), herd('compsognathus', 'walk', 4, 0.6, 118, -15, 0.34, 0.7, 6, 1)],
  ochre_dunes: [herd('nemegtosaurus', 'walk', 3, 0.36, 113, 1.9, 0.36, 0.4, 14), herd('gallimimus', 'walk', 5, 0.4, 116, -17, 0.24, 0.8, 5), herd('pteranodon', 'fly', 2, 0.3, 40, 9, 0.35, 0.6, 10)],
  primordial_canopy: [herd('beipiaosaurus', 'walk', 2, 0.5, 116, 3, 0.34, 0.45, 12), herd('microraptor', 'dive', 1, 0.7, 40, 46, 0.1, 0.2, 0, 1), herd('confuciusornis', 'fly', 5, 0.55, 46, -16, 0.22, 0.6, 6)],
  magnolia_vale: [herd('maiasaura', 'walk', 4, 0.38, 112, 2.3, 0.34, 0.5, 8), herd('confuciusornis', 'fly', 5, 0.6, 44, 15, 0.25, 0.3, 6)],
  permian_basin: [herd('edaphosaurus', 'walk', 3, 0.5, 115, 2, 0.28, 0.55, 14), herd('moschops', 'walk', 2, 0.5, 116, -2.6, 0.24, 0.2, 12)],
  mirror_salt: [herd('diplodocus', 'walk', 3, 0.34, 107, 2, 0.36, 0.5, 16), herd('quetzalcoatlus', 'fly', 2, 0.32, 44, -9, 0.32, 0.7, 20)],
  golden_grove: [herd('edmontosaurus', 'walk', 4, 0.38, 112, 2.2, 0.36, 0.5, 9), herd('ornithomimus', 'walk', 4, 0.42, 116, -15, 0.26, 0.85, 6), herd('archaeopteryx', 'fly', 4, 0.6, 46, 12, 0.24, 0.3, 8)],
  twilight_deep: [herd('plesiosaurus', 'swim', 2, 0.5, 52, 6, 0.5, 0.4, 60), herd('ichthyosaurus', 'swim', 5, 0.3, 74, -19, 0.42, 0.75, 7), herd('mosasaurus', 'swim', 1, 0.4, 66, 5, 0.62, 0.12, 40)],
}

/** Ciclo de los que caminan: andan un rato y se paran a pastar. */
const CYCLE = 17
const WALK = 11

export interface Mini {
  readonly img: HTMLCanvasElement
  readonly w: number
  readonly h: number
  /** Primer fotograma y cuántos hay de: andar (volar, nadar) y estar quieto. */
  readonly walk: number
  readonly idle: number
}

/** Tira de fotogramas ya teñida y mirando hacia donde va. */
function bake(a: Actor, place: Place, phase: DayPhase): Mini {
  const s = dinoMini(a.id, a.k)
  const { frameWidth: w, frameHeight: h } = s
  const walk = s.frames['walk'] ?? 1
  const rest = s.rows['eat'] === undefined ? 'idle' : 'eat'
  const idle = a.way === 'walk' ? s.frames[rest] ?? 1 : 0
  const n = walk + idle
  const flat = createCanvas(w * n, h)
  const g = ctx2d(flat)
  for (let i = 0; i < n; i++) {
    const row = s.rows[i < walk ? 'walk' : rest] ?? 0
    const col = i < walk ? i : i - walk
    g.save()
    if (a.v > 0) {
      g.translate((i + 1) * w, 0)
      g.scale(-1, 1)
    } else g.translate(i * w, 0)
    g.drawImage(s.canvas, col * w, row * h, w, h, 0, 0, w, h)
    g.restore()
  }
  const p = new Painter(w * n, h)
  p.paste(flat, 0, 0)
  tint(p, RECIPES[place], phase, a.haze)
  return { img: p.canvas(), w, h, walk, idle }
}

/** (L5·5) Una especie en vuelo o a nado, ya teñida para el cielo del Parque: la bandada migratoria. */
export function bakeHerd(id: SpeciesId, k: number, phase: DayPhase, haze: number): Mini {
  return bake(herd(id, 'fly', 1, k, 0, 1, haze, 0, 0), 'park', phase)
}

const NONE: readonly Actor[] = []

export class Fauna {
  private readonly cache = new Map<string, (Mini | null)[]>()
  private place: Place | null = null
  private phase: DayPhase | null = null
  private actors: readonly Actor[] = NONE
  private minis: (Mini | null)[] = []

  /** Sin elenco propio, el de cada bioma. */
  constructor(private readonly cast: Cast = CAST) {}

  /** Prepara el elenco del lugar; hornea como mucho una especie por fotograma. */
  private ready(place: Place, phase: DayPhase): void {
    if (place !== this.place || phase !== this.phase) {
      this.place = place
      this.phase = phase
      this.actors = this.cast[place] ?? NONE
      const key = `${place}|${phase}`
      const hit = this.cache.get(key)
      if (hit) this.minis = hit
      else {
        if (this.cache.size >= 16) this.cache.clear()
        this.minis = this.actors.map(() => null)
        this.cache.set(key, this.minis)
      }
    }
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i]
      if (this.minis[i] || !a) continue
      this.minis[i] = bake(a, place, phase)
      return
    }
  }

  /** `shift` = lo que ya se ha desplazado ese plano (px). `time` 0 = quietos (ahorro de batería). */
  draw(ctx: CanvasRenderingContext2D, place: Place, phase: DayPhase, plane: 0 | 1, shift: number, width: number, time: number, alpha: number): void {
    if (plane === 0) this.ready(place, phase)
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i]
      const m = this.minis[i]
      if (a && m && a.plane === plane) this.herd(ctx, a, m, shift, width, time, alpha)
    }
    ctx.globalAlpha = 1
  }

  private herd(ctx: CanvasRenderingContext2D, a: Actor, m: Mini, shift: number, width: number, time: number, alpha: number): void {
    ctx.globalAlpha = alpha
    if (a.way === 'dive') {
      // Planeador de cuatro alas: cruza de un tronco a otro perdiendo altura y descansa.
      const t = time * 0.12 + a.at
      const p = t % 1
      if (p > 0.6) return
      const k = p / 0.6
      const x = ((((Math.floor(t) * 211 + a.at * width - shift) % width) + width) % width) + k * 300 - 120
      ctx.drawImage(m.img, (k < 0.12 ? 0 : 1) * m.w, 0, m.w, m.h, Math.round(x), Math.round(a.y + k * k * 46 - m.h / 2 + Math.sin(k * 8) * 2), m.w, m.h)
      return
    }
    const dir = a.v > 0 ? 1 : -1
    const step = m.w * (a.way === 'fly' ? 0.72 : 0.9) + a.gap
    const long = (a.n - 1) * step + m.w
    const span = width + long * 2 + 60
    for (let j = 0; j < a.n; j++) {
      const t = time + 100 - j * 1.7
      let gone = t
      let resting = false
      if (a.way === 'walk') {
        const c = t % CYCLE
        resting = c > WALK
        gone = Math.floor(t / CYCLE) * WALK + Math.min(c, WALK)
      }
      // La vuelta la da la manada entera: nadie salta al otro lado por su cuenta.
      const lead = a.at * width + a.v * (gone - 100 * (a.way === 'walk' ? WALK / CYCLE : 1)) - shift - dir * j * step - ((j * 7) % 5) * 2
      const x = Math.round((((lead + long + 30) % span) + span) % span - long - 30)
      if (x > width || x + m.w < 0) continue
      let y: number
      let f: number
      if (a.way === 'walk') {
        y = a.y - m.h - (j % 2)
        f = resting ? m.walk + (Math.floor(t * 1.6) % Math.max(1, m.idle)) : Math.floor(t * (3 + Math.abs(a.v) * 0.55)) % m.walk
      } else if (a.way === 'fly') {
        // En uve, y con planeos entre aletazos.
        y = a.y + Math.abs(j - (a.n >> 1)) * 5 + Math.sin(time * 0.5 + j * 1.3) * 4 - m.h / 2
        const c = (time + j * 1.1) % (m.w > 40 ? 5 : 2.6)
        f = c < 1.9 ? Math.floor(c * 6.4) % m.walk : 1
      } else {
        y = a.y + ((j * 11) % 17) + Math.sin(time * 0.6 + j * 1.6) * 5 - m.h / 2
        f = Math.floor(t * (2 + Math.abs(a.v) * 0.22)) % m.walk
      }
      ctx.drawImage(m.img, f * m.w, 0, m.w, m.h, x, Math.round(y), m.w, m.h)
    }
  }
}
