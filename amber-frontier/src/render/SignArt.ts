import { CROSSROADS, FIELD_PROPS, GROUND_Y } from '../game/config'
import { DESTINATION_KINDS, type DestinationKind } from '../game/ExpeditionSystem'
import type { Crossroads } from '../game/world/Crossroads'
import type { DayPhase } from '../game/world/DayNightSystem'
import type { PlayableBiomeId } from '../game/world/biomes'
import { ball, bar, DARK_STEEL, LIT, OAK, post, skin, STEEL } from './art/build'
import { tuft } from './art/nature'
import { Painter, ramp, tone, type Ramp } from './art/Painter'
import { MATS } from './destinations/kit'
import { setGlow } from './Emissive'
import { iconCanvas } from './IconArt'
import type { SceneLight } from './SceneLight'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * (Extra·5) Cartel de la encrucijada, a escala (35 px = 1 m): un poste de 2,7 m con dos tablas en flecha, la del
 * rumbo elegido recién pintada y la otra en madera vieja, y un farol que se enciende al caer la tarde. La base es
 * del terreno de cada isla. Se hornea una vez; al cambiar de rumbo las tablas giran sobre el poste.
 */
const { w: W, h: H } = FIELD_PROPS.signpost
const CX = W / 2
const { boardW: BW, boardH: BH } = CROSSROADS
/** Aire alrededor de cada tabla y largo de la cola detrás del poste. */
const PAD = 2
const TAIL = BW - CROSSROADS.tip
const PAINT = ramp('#f0a63c', 1, '#6a2a2c', '#fff2c4')
const TRIM = ramp('#fff0cc', 0.8, '#8a5a4a', '#ffffff')
const OLD = ramp('#9a7a58', 0.95, '#2c2036', '#f0dcb0')
const LAMP_X = 13
const LAMP_Y = 9
const HALO = 34

export class SignArt {
  private biome: PlayableBiomeId | null = null
  private stand: HTMLCanvasElement | null = null
  private readonly boards = new Map<number, HTMLCanvasElement>()
  private halo: HTMLCanvasElement | null = null

  /** `open` = todavía se puede elegir: la tabla libre se mece para llamar la atención. */
  draw(ctx: CanvasRenderingContext2D, s: Crossroads, biome: PlayableBiomeId, phase: DayPhase, light: SceneLight, time: number, open: boolean, still: boolean, alpha: number): void {
    if (this.biome !== biome || !this.stand) {
      this.biome = biome
      this.stand = standArt(biome)
    }
    const x = Math.round(s.x)
    const top = GROUND_Y - H + 2
    ctx.globalAlpha = alpha
    ctx.drawImage(light.of(this.stand), x - CX, top)
    // Media vuelta: se estrechan, cambian de contenido y se abren otra vez.
    const c = Math.abs(Math.cos(Math.PI * s.turn))
    const old = s.turn > 0.5
    const sway = open && !still && s.turn <= 0 ? Math.round(Math.sin(time * 1.8) * 1.2) : 0
    // De noche las alumbra el farol: más la de arriba, que la tiene al lado.
    const lamp = phase === 'night' ? alpha : 0
    this.board(ctx, light, old ? s.main : s.other, false, x, GROUND_Y + 2 - CROSSROADS.otherY - BH, c, sway, lamp * 0.35)
    this.board(ctx, light, old ? s.other : s.main, true, x, GROUND_Y + 2 - CROSSROADS.mainY - BH, c, 0, lamp * 0.55)
    if (phase === 'night' || phase === 'dusk') {
      this.halo ??= haloArt()
      ctx.globalAlpha = alpha * (phase === 'night' ? 0.62 : 0.34) * (still ? 1 : 0.93 + Math.sin(time * 7.3) * 0.04 + Math.sin(time * 3.1) * 0.03)
      ctx.drawImage(this.halo, x - CX + LAMP_X - HALO, top + LAMP_Y + 6 - HALO)
    }
    ctx.globalAlpha = 1
  }

  private board(ctx: CanvasRenderingContext2D, light: SceneLight, kind: DestinationKind, chosen: boolean, x: number, y: number, c: number, dx: number, lamp: number): void {
    const key = DESTINATION_KINDS.indexOf(kind) * 2 + (chosen ? 1 : 0)
    let img = this.boards.get(key)
    if (!img) this.boards.set(key, img = boardArt(kind, chosen))
    const w = Math.max(3, Math.round(img.width * c))
    // Eje de giro: el poste (la elegida apunta a la derecha y la otra a la izquierda).
    const axis = chosen ? TAIL + PAD : BW - TAIL + PAD
    const at = x + dx - Math.round(axis * c)
    ctx.drawImage(light.of(img), at, y - PAD, w, img.height)
    if (lamp <= 0) return
    const full = ctx.globalAlpha
    ctx.globalAlpha = lamp
    ctx.drawImage(img, at, y - PAD, w, img.height)
    ctx.globalAlpha = full
  }
}

/** Tabla en flecha con el icono del destino en un medallón claro. */
function boardArt(kind: DestinationKind, chosen: boolean): HTMLCanvasElement {
  const p = new Painter(BW + PAD * 2, BH + PAD * 2)
  const r = chosen ? PAINT : OLD
  const seed = DESTINATION_KINDS.indexOf(kind) + (chosen ? 20 : 0)
  // Distancia al borde de la flecha: cola con muesca a un lado y punta al otro.
  const inside = (x: number, y: number): number => {
    const u = chosen ? x - PAD : BW - 1 - (x - PAD)
    const v = Math.abs(y - PAD - (BH - 1) / 2)
    const half = (BH - 1) / 2
    const chip = p.noise(u * 1.4, y * 0.6, 2, seed) > 0.8 && !chosen ? 1 : 0
    return Math.min(half - v, BW - 1 - u - v * 0.95, u - (half - v) * 0.32) - chip * 0.4
  }
  p.begin()
  p.area(0, 0, BW + PAD * 2, BH + PAD * 2, (x, y) => {
    const d = inside(x, y)
    if (d < 0) return null
    const j = y - PAD
    // Dos tablones con su junta y la veta a lo largo.
    const seam = j === 9 ? -0.6 : j === 10 ? 0.25 : 0
    const l = 0.3 - j * 0.035 + seam + skin(p, 'siding', x, y, 40, seed) * 0.5 + (p.noise(x * 0.3, y * 2.2, 3, seed) - 0.5) * (chosen ? 0.4 : 0.9)
    if (chosen && d >= 1.2 && d < 2.3) return tone(TRIM, 0.3 - j * 0.03)
    return tone(r, l)
  })
  p.end({ ink: 0.66, shadow: 0 })
  // Medallón: el icono se lee igual sobre la madera vieja y sobre la pintura.
  const mx = PAD + (chosen ? 16 : BW - 16 - 18)
  p.begin()
  p.area(mx, PAD + 1, mx + 18, PAD + BH - 1, (x, y) => {
    const a = Math.min(x - mx, mx + 17 - x)
    const b = Math.min(y - PAD - 1, PAD + BH - 2 - y)
    return a + b < 2 ? null : tone(TRIM, (chosen ? 0.45 : 0.1) - (y - PAD) * 0.02)
  })
  p.end({ ink: 0.45, shadow: 0 })
  p.paste(iconCanvas(`dest_${kind}`), mx + 1, PAD + 2)
  // Clavos junto al poste.
  const nx = chosen ? PAD + TAIL - 1 : PAD + BW - TAIL
  for (const y of [PAD + 4, PAD + BH - 5]) {
    p.put(nx, y, tone(DARK_STEEL, -0.6))
    p.put(nx, y - 1, tone(STEEL, 0.7))
  }
  return p.canvas()
}

function standArt(biome: PlayableBiomeId): HTMLCanvasElement {
  const m = MATS[biome]
  const p = new Painter(W, H)
  const base = H - 3
  tuft(p, CX - 9, base, 11, 7, m.leaf, 3)
  post(p, CX, 3, base, 6, OAK, { kind: 'wood', end: { ink: 0.64, shadow: 0.2 } })
  // Remate en punta, con lo que se posa en cada isla: nieve, musgo, sal o algas.
  const cap: Ramp = m.cap ?? OAK
  p.begin()
  p.area(CX - 5, 0, CX + 5, 6, (x, y) => (Math.abs(x + 0.5 - CX) > 1.2 + y * 0.75 ? null : tone(cap, 0.55 - (x - CX) * 0.12 - y * 0.05)))
  p.end({ ink: 0.55, shadow: 0.2 })
  if (m.cap) p.area(CX - 3, 24, CX + 3, base, (x, y) => (p.noise(x * 1.7, y * 0.6, 3, 11) > 0.72 - (y / H) * 0.22 && x < CX + 1 ? tone(cap, 0.1 - (x - CX) * 0.1) : null))
  // Farol colgado de su brazo de hierro.
  bar(p, CX - 3, 6, LAMP_X, 5, 2, DARK_STEEL)
  bar(p, CX - 3, 13, CX - 11, 6, 1.4, DARK_STEEL)
  p.rect(LAMP_X, 6, 1, 3, tone(DARK_STEEL, 0.1))
  p.begin()
  p.area(LAMP_X - 4, LAMP_Y, LAMP_X + 5, LAMP_Y + 13, (x, y) => {
    const i = Math.abs(x - LAMP_X)
    const j = y - LAMP_Y
    if (j < 3) return i > j + 1.5 ? null : tone(DARK_STEEL, 0.5 - (x - LAMP_X) * 0.12)
    if (j > 10) return i > 4 ? null : tone(DARK_STEEL, 0.2 - j * 0.03)
    if (i > 3) return null
    return i === 3 ? tone(DARK_STEEL, x < LAMP_X ? 0.3 : -0.4) : tone(LIT, 0.8 - i * 0.18 - Math.abs(j - 7) * 0.09)
  })
  p.end({ ink: 0.6, shadow: 0.15 })
  // Cuñas de piedra y tierra apisonada al pie.
  p.begin()
  p.area(CX - 18, base - 5, CX + 18, H, (x, y) => {
    const u = (x + 0.5 - CX) / 18
    const t = base - 4.5 * Math.pow(Math.max(0, 1 - u * u), 0.7) + (p.noise(x, 2, 4, 5) - 0.5) * 1.6
    return y < t ? null : tone(m.soil, 0.4 - (y - t) * 0.1 - u * 0.2 + (p.noise(x * 1.5, y * 2, 3, 8) - 0.5) * 0.5)
  })
  p.end({ ink: 0.4, shadow: 0 })
  ball(p, CX - 7, base - 2, 4.4, 3.2, m.rock, { end: { ink: 0.55, shadow: 0.2 } })
  ball(p, CX + 6, base - 2, 5.2, 3.8, m.rock, { end: { ink: 0.55, shadow: 0.2 } })
  ball(p, CX + 13, base, 2.8, 2, m.rock, { end: { ink: 0.5, shadow: 0.1 } })
  tuft(p, CX + 11, base + 1, 7, 5, m.turf, 9)
  const img = p.canvas()
  // De noche el cristal del farol no se apaga.
  const glow = createCanvas(img.width, img.height)
  const g = ctx2d(glow)
  g.drawImage(img, LAMP_X - 2, LAMP_Y + 3, 5, 8, LAMP_X - 2, LAMP_Y + 3, 5, 8)
  setGlow(img, glow)
  return img
}

function haloArt(): HTMLCanvasElement {
  const c = createCanvas(HALO * 2, HALO * 2)
  const g = ctx2d(c)
  const r = g.createRadialGradient(HALO, HALO, 1, HALO, HALO, HALO)
  r.addColorStop(0, 'rgba(255,226,150,0.85)')
  r.addColorStop(0.3, 'rgba(255,190,96,0.36)')
  r.addColorStop(1, 'rgba(255,160,70,0)')
  g.fillStyle = r
  g.fillRect(0, 0, HALO * 2, HALO * 2)
  return c
}
