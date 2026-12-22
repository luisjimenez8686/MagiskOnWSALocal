import { CALF, FEVER, GROUND_Y } from '../game/config'
import { resistantTo, vulnerableTo, PULSE_KINDS, type PulseKind } from '../game/combat/Affinity'
import { STATUS_IDS, type StatusId, type StatusSet } from '../game/combat/Status'
import type { WaveEventKind } from '../game/combat/WaveEvents'
import type { ExpeditionSystem } from '../game/ExpeditionSystem'
import type { SpeciesId } from '../game/speciesCatalog'
import { fill, oval } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'

/**
 * (L4·1–9) Presentación del combate táctico: afinidades, estados alterados, domo, retícula, lluvia de
 * micro-meteoritos y cristales del portador de ámbar. Todo se hornea una vez; dibujar solo lee el estado.
 */

/** Paleta de los mapas de píxeles (`.` = transparente). */
const INK: Readonly<Record<string, string>> = {
  k: OUTLINE, w: '#f8fafc', g: '#94a3b8',
  v: '#c4b5fd', V: '#8b5cf6',
  s: '#86efac', S: '#22c55e',
  y: '#fde047', Y: '#f59e0b',
  r: '#fb923c', R: '#ea580c',
  b: '#7dd3fc', B: '#0ea5e9',
  a: '#fef3c7', A: '#d97706',
}

function pixels(rows: readonly string[]): HTMLCanvasElement {
  const c = createCanvas(rows[0]?.length ?? 1, rows.length)
  const ctx = ctx2d(c)
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ink = INK[row[x] ?? '.']
      if (ink !== undefined) fill(ctx, x, y, 1, 1, ink)
    }
  })
  return c
}

/** Símbolos 7x7 de los cuatro pulsos: ondas, gota, destello y llama. */
export const PULSE_GLYPH: Readonly<Record<PulseKind, readonly string[]>> = {
  acoustic: ['....v..', '.V...v.', '..v..v.', 'V.v..v.', '..v..v.', '.V...v.', '....v..'],
  sedative: ['...s...', '...s...', '..sSs..', '.swSSs.', '.sSSSs.', '.sSSSs.', '..sss..'],
  light: ['...y...', '.y.y.y.', '..ywy..', 'yywwwyy', '..ywy..', '.y.y.y.', '...y...'],
  thermal: ['...r...', '..rr...', '..rRr..', '.rRyRr.', '.rRyyr.', '.ryyyr.', '..rrr..'],
}

/** Micro-iconos 10x10 de los estados. */
const STATUS_GLYPH: Readonly<Record<StatusId, readonly string[]>> = {
  // Estrella de mareo.
  stun: ['....kk....', '...kyyk...', '...kyyk...', 'kkkkyykkkk', 'kyyywyyyyk', '.kyyyyyyk.', '..kyyyyk..', '.kyyyyyyk.', '.kyykkyyk.', '..kk..kk..'],
  // Red sobre fondo oscuro.
  slow: ['.kkkkkkkk.', 'kbkkbkkbkk', 'kkbkbkbkkk', 'kbbbbbbbbk', 'kkkbkbkkkk', 'kbbbbbbbbk', 'kkbkbkbkkk', 'kbkkbkkbkk', 'kkkkkkkkkk', '.kkkkkkkk.'],
  // Espiral.
  disorient: ['..kkkkkk..', '.kvvvvvvk.', 'kvkkkkkkvk', 'kvkvvvvkvk', 'kvkvkkvkvk', 'kvkvkvvkvk', 'kvkvkkkkvk', 'kvkvvvvvvk', '.kvkkkkkk.', '..kk......'],
  // Rayo.
  static: ['.....kkkk.', '....kyyk..', '...kyyk...', '..kyyk....', '.kyywkkk..', '.kyyyyyk..', '..kkkyk...', '...kyk....', '..kyk.....', '..kk......'],
  // Luna y gota de sueño.
  deep: ['...kkkk...', '..kbbbk...', '.kbbkk..kk', 'kbbk...kwk', 'kbbk..kwwk', 'kbbk...kkk', 'kbbbk..kk.', '.kbbbkkbk.', '..kbbbbk..', '...kkkk...'],
}

const EVENT_GLYPH: Readonly<Record<WaveEventKind, readonly string[]>> = {
  // Huellas a la carrera.
  stampede: ['......s.s.', '.....s.s.s', '......sss.', '......SSS.', '.s.s...S..', 's.s.s.....', '.sss......', '.SSS......', '..S.......', '..........'],
  // Alas en picado.
  ambush: ['y........y', 'yy......yy', 'yYy....yYy', '.yYy..yYy.', '.yYYyyYYy.', '..yYYYYy..', '...yYYy...', '....yy....', '....yy....', '....y.....'],
  // Dos escudos.
  guard: ['bbbbb.....', 'bBBBb.....', 'bBBBbbbbb.', 'bBBBbBBBb.', 'bBBBbBBBb.', '.bBb.BBBb.', '..b.bBBBb.', '.....bBb..', '......b...', '..........'],
  // Estela de meteorito.
  meteors: ['b.......b.', '.b.....b..', '..b.......', '...bb...b.', '...bwwb...', '....wwwb..', '....bwwwb.', '.....bwwb.', '......bb..', '..........'],
}

/** Cristales de ámbar que lleva el portador a la espalda (22x15, unos 60 cm). */
const CRYSTALS = [
  '..........kk..........',
  '.........kyak.........',
  '....kk...kyak.........',
  '...kyak..kyyAk..kk....',
  '...kyyk.kyyyAk.kyak...',
  '..kyyAk.kyayAk.kyAk...',
  '..kyyAkkkyayAkkyyAk...',
  '.kkyaAkyAyyYAkkyyAkkk.',
  'kyakyAkyAyyYAkyyYAkyak',
  'kyyAkYkyYyyYAkyyYkkyAk',
  '.kyYAkYYyYYYAkyYYkyYAk',
  '.kYYYAYYYYYYYYYYYkYYk.',
  '..kYAYYAYYAYYYAYYYYk..',
  '...kkAAAAAAAAAAAAkk...',
  '.....kkkkkkkkkkkk.....',
] as const

const DOME_H = 92
/** Dónde está el lomo a lo ancho del fotograma (detrás de la cabeza y la cresta; los dinosaurios miran a la izquierda). */
const BACK_AT = 0.64

export class TacticalArt {
  private readonly weak: readonly HTMLCanvasElement[] = PULSE_KINDS.map((p) => affinityTag(p, true))
  private readonly tough: readonly HTMLCanvasElement[] = PULSE_KINDS.map((p) => affinityTag(p, false))
  private readonly status: readonly HTMLCanvasElement[] = STATUS_IDS.map((s) => pixels(STATUS_GLYPH[s]))
  private readonly events: Readonly<Record<WaveEventKind, HTMLCanvasElement>> = {
    stampede: pixels(EVENT_GLYPH.stampede), ambush: pixels(EVENT_GLYPH.ambush), guard: pixels(EVENT_GLYPH.guard), meteors: pixels(EVENT_GLYPH.meteors),
  }
  private readonly crystals = pixels(CRYSTALS)
  private readonly bubble = bubbleSprite(96, 88)
  private dome: HTMLCanvasElement | null = null
  /** Altura del lomo (px desde arriba del fotograma) de cada hoja, medida una vez. */
  private readonly backs = new Map<HTMLCanvasElement, number>()

  eventIcon(kind: WaveEventKind): HTMLCanvasElement {
    return this.events[kind]
  }

  /** (L4·1) Bajo la barra del enemigo: a la izquierda su vulnerabilidad, a la derecha lo que resiste. */
  drawAffinity(ctx: CanvasRenderingContext2D, id: SpeciesId, cx: number, barW: number): void {
    const a = this.weak[PULSE_KINDS.indexOf(vulnerableTo(id))]
    const b = this.tough[PULSE_KINDS.indexOf(resistantTo(id))]
    const y = GROUND_Y + 7
    if (a) ctx.drawImage(a, Math.round(cx - barW / 2 - 1), y)
    if (b) ctx.drawImage(b, Math.round(cx + barW / 2 + 1 - b.width), y)
  }

  /** (L4·3) Fila de micro-iconos centrada sobre el objetivo (desde `minX`) y cargas de Sedación Profunda. */
  drawStatus(ctx: CanvasRenderingContext2D, st: StatusSet, cx: number, y: number, minX: number, time: number): void {
    let n = 0
    for (const id of STATUS_IDS) if (st[id] > 0) n++
    let x = Math.max(minX, Math.round(cx - (n * 11 - 1) / 2))
    for (let i = 0; i < STATUS_IDS.length; i++) {
      const id = STATUS_IDS[i]
      const img = this.status[i]
      if (id === undefined || img === undefined) continue
      const left = st[id]
      if (left <= 0) continue
      // A punto de expirar, parpadea.
      if (left > 0.6 || Math.floor(time * 8) % 2 === 0) ctx.drawImage(img, x, y)
      x += 11
    }
    for (let k = 0; k < st.charges; k++) {
      const px0 = Math.round(cx - 7 + k * 5)
      fill(ctx, px0 - 1, y + 10, 5, 4, OUTLINE)
      fill(ctx, px0, y + 11, 3, 2, '#93c5fd')
    }
  }

  /** (L4·8) Domo sobre todo el escuadrón, de `x0` a `x1` (rehorneado solo si cambia el ancho). */
  drawDome(ctx: CanvasRenderingContext2D, x0: number, x1: number, strength: number, time: number): void {
    const w = Math.max(80, Math.round(x1 - x0))
    if (this.dome === null || this.dome.width !== w) this.dome = domeSprite(w, DOME_H)
    ctx.globalAlpha = Math.min(1, strength) * (0.82 + 0.18 * Math.sin(time * 7))
    ctx.drawImage(this.dome, Math.round(x0), GROUND_Y - DOME_H + 4)
    // Pulso que sube por la pared del domo.
    const p = (time * 0.7) % 1
    const ry = DOME_H * p
    const half = (w / 2) * Math.sqrt(Math.max(0, 1 - p * p))
    ctx.globalAlpha = Math.min(1, strength) * 0.5 * (1 - p)
    fill(ctx, Math.round((x0 + x1) / 2 - half), Math.round(GROUND_Y + 2 - ry), Math.round(half * 2), 1, '#e0f2fe')
    ctx.globalAlpha = 1
  }

  /** (L4·4) Burbuja de la Manada Protectora alrededor del dinosaurio cubierto. */
  drawBubble(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, time: number): void {
    ctx.globalAlpha = 0.75 + 0.2 * Math.sin(time * 5)
    ctx.drawImage(this.bubble, Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), Math.round(h))
    ctx.globalAlpha = 1
  }

  /** (L4·9) Retícula ámbar: cuatro esquinas que respiran alrededor del objetivo. */
  drawReticle(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number, time: number): void {
    const grow = Math.round(1.5 + 1.5 * Math.sin(time * 5))
    const l = Math.round(cx - w / 2) - grow
    const r = Math.round(cx + w / 2) + grow
    const t = Math.max(26, Math.round(cy - h / 2) - grow)
    const b = Math.min(GROUND_Y + 3, Math.round(cy + h / 2) + grow)
    corner(ctx, l, t, 1, 1)
    corner(ctx, r, t, -1, 1)
    corner(ctx, l, b, 1, -1)
    corner(ctx, r, b, -1, -1)
  }

  /** (L4·4) Micro-meteoritos: chispas celestes que caen en diagonal sobre el escuadrón (sin estado). */
  drawMeteors(ctx: CanvasRenderingContext2D, x0: number, x1: number, time: number): void {
    const span = Math.max(1, x1 - x0 + 80)
    for (let i = 0; i < 12; i++) {
      const p = (time * (0.75 + (i % 4) * 0.14) + i * 0.173) % 1
      const x = Math.round(x0 - 40 + ((i * 61) % span) + p * 46)
      const y = Math.round(24 + p * (GROUND_Y - 30))
      ctx.globalAlpha = 0.95 * Math.min(1, p * 6, (1 - p) * 5)
      const s = i % 3 === 0 ? 3 : 2
      fill(ctx, x, y, s, s, '#ecfeff')
      for (let k = 1; k <= 9; k++) fill(ctx, x - k, y - k * 2, k < 6 ? 2 : 1, 2, k < 4 ? '#a5f3fc' : k < 7 ? '#22d3ee' : '#0891b2')
      if (p > 0.9) {
        fill(ctx, x - 4, y + 1, 11, 1, '#a5f3fc')
        fill(ctx, x + 1, y - 4, 1, 10, '#a5f3fc')
      }
    }
    ctx.globalAlpha = 1
  }

  /** (L4·7) Cristales sobre el lomo del portador; `k` = escala del dinosaurio, `row` = fila de la hoja. */
  drawCrystals(ctx: CanvasRenderingContext2D, sheet: HTMLCanvasElement, fw: number, fh: number, row: number, center: number, top: number, k: number, time: number): void {
    // El portador va reflejado: su lomo queda a la izquierda del centro.
    const cx = center - Math.round((BACK_AT - 0.5) * fw * k)
    let back = this.backs.get(sheet)
    if (back === undefined) {
      back = backLine(sheet, fw, fh, row)
      this.backs.set(sheet, back)
    }
    const bob = Math.floor(time * 10) % 2
    const y = Math.round(top + back * k) - this.crystals.height + 5 - bob
    ctx.globalAlpha = 0.28 + 0.12 * Math.sin(time * 6)
    oval(ctx, Math.round(cx), y + 6, 18, 12, '#fbbf24')
    ctx.globalAlpha = 1
    ctx.drawImage(this.crystals, Math.round(cx - this.crystals.width / 2), y)
    // Esquirlas que se desprenden detrás (el portador huye hacia la derecha).
    for (let i = 0; i < 5; i++) {
      const p = (time * 1.4 + i * 0.2) % 1
      ctx.globalAlpha = 1 - p
      fill(ctx, Math.round(cx - 12 - p * 44), Math.round(y + 8 + p * p * (GROUND_Y - y - 10)), 2, 2, i % 2 ? '#fde68a' : '#f59e0b')
    }
    ctx.globalAlpha = 1
  }
}

/** (L4·5) Fracción del plazo de rescate que queda. */
export function calfLeft(exp: ExpeditionSystem): number {
  return exp.calf.left / CALF.seconds
}

/** (L4·7) Fracción de la persecución que queda. */
export function feverLeft(exp: ExpeditionSystem): number {
  return exp.feverT / FEVER.seconds
}

/** Etiqueta 15x9: símbolo del pulso y flecha (verde arriba = vulnerable, roja abajo = resiste). */
function affinityTag(pulse: PulseKind, weak: boolean): HTMLCanvasElement {
  const c = createCanvas(15, 9)
  const ctx = ctx2d(c)
  fill(ctx, 0, 0, 15, 9, OUTLINE)
  fill(ctx, 1, 1, 13, 7, weak ? '#12351f' : '#3b1620')
  ctx.drawImage(pixels(PULSE_GLYPH[pulse]), weak ? 1 : 7, 1)
  const ax = weak ? 9 : 1
  const col = weak ? '#4ade80' : '#f87171'
  for (let i = 0; i < 3; i++) {
    const y = weak ? 2 + i : 6 - i
    fill(ctx, ax + 2 - i, y, 1 + i * 2, 1, col)
  }
  fill(ctx, ax + 1, weak ? 5 : 2, 3, 2, col)
  return c
}

function corner(ctx: CanvasRenderingContext2D, x: number, y: number, dx: 1 | -1, dy: 1 | -1): void {
  const hx = dx > 0 ? x : x - 8
  const vy = dy > 0 ? y : y - 8
  fill(ctx, hx - 1, y - 1, 10, 4, OUTLINE)
  fill(ctx, x - (dx > 0 ? 1 : 2), vy - 1, 4, 10, OUTLINE)
  fill(ctx, hx, y, 8, 2, '#fbbf24')
  fill(ctx, x - (dx > 0 ? 0 : 1), vy, 2, 8, '#fbbf24')
}

/** Media cúpula hexagonal translúcida con borde claro (alto suficiente para una persona de 1,75 m). */
function domeSprite(w: number, h: number): HTMLCanvasElement {
  const c = createCanvas(w, h)
  const ctx = ctx2d(c)
  const cx = w / 2
  for (let y = 0; y < h; y++) {
    const ny = (h - y) / h
    const half = cx * Math.sqrt(Math.max(0, 1 - ny * ny))
    for (let x = Math.floor(cx - half); x < Math.ceil(cx + half); x++) {
      const nx = (x + 0.5 - cx) / cx
      const d = nx * nx + ny * ny
      if (d > 1) continue
      // Malla hexagonal: filas de 12 px alternadas.
      const row = Math.floor(y / 12)
      const gx = (x + (row % 2) * 9) % 18
      const cell = y % 12 === 0 || gx === 0
      const a = d > 0.95 ? 0.95 : d > 0.86 ? 0.5 : cell ? 0.34 : 0.1 + 0.12 * d
      ctx.fillStyle = `rgba(${d > 0.95 ? '224,242,254' : '56,189,248'},${a})`
      ctx.fillRect(x, y, 1, 1)
    }
  }
  // Brillo arriba a la izquierda.
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  for (let i = 0; i < 22; i++) {
    const a = Math.PI * (0.68 + i * 0.006)
    ctx.fillRect(Math.round(cx + Math.cos(a) * cx * 0.88), Math.round(h - Math.sin(a) * h * 0.88), 2, 2)
  }
  return c
}

function bubbleSprite(w: number, h: number): HTMLCanvasElement {
  const c = createCanvas(w, h)
  const ctx = ctx2d(c)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = ((x + 0.5) / w) * 2 - 1
      const ny = ((y + 0.5) / h) * 2 - 1
      const d = nx * nx + ny * ny
      if (d > 1) continue
      const glint = nx < -0.35 && ny < -0.35 && d > 0.62 && d < 0.78
      ctx.fillStyle = d > 0.93 ? 'rgba(186,230,253,0.95)' : glint ? 'rgba(255,255,255,0.7)' : `rgba(56,189,248,${0.06 + d * 0.2})`
      ctx.fillRect(x, y, 1, 1)
    }
  }
  return c
}

/**
 * Fila del lomo: arranque del tramo opaco más largo de la columna (el cuerpo). Así no se confunde con una
 * cresta o una vela que sobresalga por encima dejando aire en medio.
 */
function backLine(sheet: HTMLCanvasElement, fw: number, fh: number, row: number): number {
  const data = ctx2d(sheet).getImageData(Math.floor(fw * BACK_AT), row * fh, 1, fh).data
  let best = 0
  let length = 0
  let start = 0
  for (let y = 0; y <= fh; y++) {
    if (y < fh && (data[y * 4 + 3] ?? 0) > 128) continue
    if (y - start > length) {
      length = y - start
      best = start
    }
    start = y + 1
  }
  return best
}
