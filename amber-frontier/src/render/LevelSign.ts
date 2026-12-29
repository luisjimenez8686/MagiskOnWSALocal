import { getLocale, t } from '../i18n'
import { GROUND_Y } from '../game/config'
import { levelText, type MineZone, type SkyZone } from '../game/world/Levels'
import { besideKeys } from './groundRow'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'

const LABEL_FONT = 'bold 9px "Courier New", monospace'
const TITLE_FONT = 'bold 26px "Courier New", monospace'
const ZONE_FONT = 'bold 11px "Courier New", monospace'
/** s que se queda el rótulo grande al llegar a un nivel. */
const TITLE = 3.6

/** ¿Se está leyendo el rótulo grande? `here` = s desde que llegaron al nivel (−1 = de paso). */
export function titleUp(here: number): boolean {
  return here >= 0 && here < TITLE
}

/** En qué nivel están, bajo tierra o en el cielo: siempre al pie y, al llegar a uno, un momento en grande. */
export class LevelSign {
  private level = 0
  private lang = ''
  private text = ''
  private half = 0
  private name = ''
  private zone = ''

  /** `area`: clave del nombre de la zona; `here` = s desde que llegaron (−1 = de paso). */
  draw(ctx: CanvasRenderingContext2D, level: number, area: `mine.zone.${MineZone}` | `sky.zone.${SkyZone}`, metres: number, ink: string, here: number, width: number): void {
    const lang = getLocale()
    if (this.level !== level || this.lang !== lang) {
      this.level = level
      this.lang = lang
      this.zone = t(area)
      this.name = t('level.name', { n: levelText(level) })
      this.half = 0
      this.text = t('mine.gallery', { n: levelText(level), zone: this.zone, m: metres })
    }
    const x = Math.round(width / 2)
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    // Con la barra de teclas delante se aparta; si no cabe, el nivel sigue en el mando de arriba.
    ctx.font = LABEL_FONT
    if (this.half === 0) this.half = Math.ceil(ctx.measureText(this.text).width / 2)
    const foot = besideKeys(x, this.half)
    if (foot + this.half < width) write(ctx, this.text, foot, GROUND_Y + 13, LABEL_FONT, ink, 3)
    if (titleUp(here)) {
      ctx.globalAlpha = Math.min(1, here / 0.5, (TITLE - here) / 1.1)
      write(ctx, this.name, x, 48, TITLE_FONT, '#fff7e0', 5)
      write(ctx, this.zone, x, 63, ZONE_FONT, ink, 3)
      ctx.globalAlpha = 1
    }
    ctx.textAlign = 'left'
  }
}

function write(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, font: string, color: string, edge: number): void {
  ctx.font = font
  ctx.lineWidth = edge
  ctx.strokeStyle = OUTLINE
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

let fade: HTMLCanvasElement | null = null
/** Lo alto de la franja se desvanece, como el cielo de cualquier isla. */
export function fadeTop(ctx: CanvasRenderingContext2D, width: number, k: number): void {
  if (k <= 0) return
  if (!fade) {
    fade = createCanvas(1, 26)
    const g = ctx2d(fade)
    for (let y = 0; y < 26; y++) {
      const u = 1 - y / 26
      g.globalAlpha = Math.min(1, u * u * 1.15)
      g.fillStyle = '#000'
      g.fillRect(0, y, 1, 1)
    }
  }
  ctx.globalCompositeOperation = 'destination-out'
  ctx.globalAlpha = k
  ctx.drawImage(fade, 0, 0, 1, 26, 0, 0, width, 26)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Cuatro esquinas alrededor de lo que se señala, `out` px hacia fuera. */
export function corners(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, out: number, color: string, a: number): void {
  const x0 = x - out
  const y0 = y - out
  const x1 = x + w + out
  const y1 = y + h + out
  ctx.globalAlpha = a
  for (let k = 0; k < 2; k++) {
    // Primero el filo oscuro, después el color.
    const o = k === 0 ? 1 : 0
    ctx.fillStyle = k === 0 ? OUTLINE : color
    ctx.fillRect(x0 + o, y0 + o, 6, 1)
    ctx.fillRect(x0 + o, y0 + o, 1, 6)
    ctx.fillRect(x1 - 6 + o, y0 + o, 6, 1)
    ctx.fillRect(x1 - 1 + o, y0 + o, 1, 6)
    ctx.fillRect(x0 + o, y1 - 1 + o, 6, 1)
    ctx.fillRect(x0 + o, y1 - 6 + o, 1, 6)
    ctx.fillRect(x1 - 6 + o, y1 - 1 + o, 6, 1)
    ctx.fillRect(x1 - 1 + o, y1 - 6 + o, 1, 6)
  }
  ctx.globalAlpha = 1
}
