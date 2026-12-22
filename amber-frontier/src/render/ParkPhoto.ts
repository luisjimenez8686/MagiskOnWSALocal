import type { PhotoFrameId } from '../game/PhotoFrames'
import type { DayPhase } from '../game/world/DayNightSystem'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/** (L3·42) Fotografía de 1200×640: la escena se amplía sin suavizar (×4 a ×8), así cada píxel queda nítido. */
export const PHOTO_W = 1200
export const PHOTO_H = 640
/** El marco se dibuja en una rejilla de 300×160 (bloques de 4 px, como el resto del arte). */
const K = 4
const GW = PHOTO_W / K
const GH = PHOTO_H / K
/** Ventana de la escena dentro del marco (en la rejilla). */
export const PHOTO_SCENE = { x: 10, y: 8, w: 280, h: 122 } as const
export const PHOTO_ZOOMS = [1, 1.5, 2] as const
const FONT = '"Consolas", "Courier New", monospace'

/** Cielo opaco por fase: en el juego, el cielo de la franja es transparente (se ve el escritorio). */
const SKY: Readonly<Record<DayPhase, readonly [string, string, string]>> = {
  dawn: ['#6d7fb0', '#e8a9a0', '#ffd9a8'],
  day: ['#6fb7de', '#a9d8ea', '#dff1e6'],
  dusk: ['#4b4a86', '#c9727a', '#f7b26a'],
  night: ['#0d1430', '#1b2850', '#33457a'],
}

export interface PhotoShot {
  /** Fotograma limpio de la franja (sin HUD, avisos ni cifras flotantes). */
  scene: HTMLCanvasElement
  phase: DayPhase
  /** Esquina superior izquierda del encuadre, en px de la franja. */
  x: number
  y: number
  zoom: number
  frame: PhotoFrameId
  title: string
  subtitle: string
}

export function cropSize(zoom: number): { w: number; h: number } {
  return { w: PHOTO_SCENE.w / zoom, h: PHOTO_SCENE.h / zoom }
}

interface FramePaint {
  base: string
  text: string
  sub: string
  draw(ctx: CanvasRenderingContext2D): void
}

type Box = (x: number, y: number, w: number, h: number, c: string) => void
const boxer = (ctx: CanvasRenderingContext2D): Box => (x, y, w, h, c) => {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}
/** Filete de `t` px alrededor de la escena, `d` px hacia fuera. */
function ring(b: Box, d: number, t: number, c: string): void {
  const { x, y, w, h } = PHOTO_SCENE
  b(x - d - t, y - d - t, w + 2 * (d + t), t, c)
  b(x - d - t, y + h + d, w + 2 * (d + t), t, c)
  b(x - d - t, y - d, t, h + 2 * d, c)
  b(x + w + d, y - d, t, h + 2 * d, c)
}

const FRAMES: Readonly<Record<PhotoFrameId, FramePaint>> = {
  // Pizarra con filete ámbar, como la Tableta de Campo.
  amber: { base: '#1a2421', text: '#fbbf24', sub: '#cbd8d1', draw: (ctx) => {
    const b = boxer(ctx)
    ring(b, 0, 1, '#0b1210')
    ring(b, 1, 2, '#f59e0b')
    ring(b, 3, 1, '#92400e')
    for (const [x, y] of [[4, 3], [292, 3], [4, 153], [292, 153]] as const) {
      b(x, y, 4, 4, '#f59e0b')
      b(x + 1, y + 1, 1, 1, '#fde68a')
    }
  } },
  // Papel fotográfico con cinta adhesiva.
  polaroid: { base: '#f7f3e8', text: '#3b2f22', sub: '#6b5b47', draw: (ctx) => {
    const b = boxer(ctx)
    for (let i = 0; i < 160; i++) b((i * 73) % GW, (i * 41) % GH, 1, 1, '#efe8d6')
    ring(b, 0, 1, '#cfc4ac')
    b(0, GH - 1, GW, 1, '#d9ceb6')
    b(GW - 1, 0, 1, GH, '#d9ceb6')
    b(128, 0, 44, 6, '#e7d28f')
    b(128, 0, 44, 1, '#f5e6b3')
    for (let x = 128; x < 172; x += 4) b(x, 5, 2, 1, '#cdb46a')
  } },
  // Tablones del cercado, con vetas, clavos y cuerda en las esquinas.
  timber: { base: '#7c4a22', text: '#ffe9c2', sub: '#f3d3a0', draw: (ctx) => {
    const b = boxer(ctx)
    for (let y = 0; y < GH; y += 8) {
      b(0, y, GW, 1, '#96602f')
      b(0, y + 7, GW, 1, '#52300f')
      for (let k = 0; k < 9; k++) b((k * 41 + y * 7) % GW, y + 3 + (k % 3), 9 + (k % 4) * 3, 1, '#693c18')
    }
    ring(b, 0, 2, '#3a210b')
    for (const x of [1, GW - 9]) for (const y of [0, 124]) {
      for (let k = 0; k < 6; k++) b(x, y + k * 2, 8, 1, k % 2 === 0 ? '#e2c48d' : '#b08d55')
    }
    for (const [x, y] of [[60, 3], [150, 3], [240, 3]] as const) b(x, y, 2, 2, '#cbd5e1')
  } },
  // Frondas de helecho que entran desde las esquinas.
  fern: { base: '#12351f', text: '#d9f99d', sub: '#bfe3c4', draw: (ctx) => {
    const b = boxer(ctx)
    ring(b, 0, 1, '#07170d')
    ring(b, 1, 1, '#4d9b45')
    const frond = (x: number, y: number, dx: 1 | -1, dy: 1 | -1): void => {
      for (let i = 0; i < 34; i++) {
        const cx = x + dx * i
        const cy = y + dy * Math.round((i * i) / 160)
        b(cx, cy, 1, 1, '#2f6b2c')
        if (i % 3 !== 0) continue
        const len = Math.max(1, Math.round(7 - i / 6))
        for (let k = 1; k <= len; k++) {
          b(cx + dx * Math.floor(k / 2), cy + k, 1, 1, k > len - 2 ? '#a3e635' : '#5fae3f')
          b(cx + dx * Math.floor(k / 2), cy - k, 1, 1, k > len - 2 ? '#86cf48' : '#4d9b45')
        }
      }
    }
    frond(1, 5, 1, 1)
    frond(GW - 2, 5, -1, 1)
    frond(1, 133, 1, 1)
    frond(GW - 2, 133, -1, 1)
  } },
  // Hueso pulido: cuatro fémures cruzados en las esquinas.
  bone: { base: '#3a3129', text: '#fff7e0', sub: '#ddceb2', draw: (ctx) => {
    const b = boxer(ctx)
    ring(b, 0, 1, '#1a1410')
    const barH = (y: number): void => {
      b(12, y, GW - 24, 4, '#e9dcc0')
      b(12, y, GW - 24, 1, '#fffaf0')
      b(12, y + 3, GW - 24, 1, '#a99775')
    }
    barH(2)
    barH(132)
    for (const x of [2, GW - 6]) {
      b(x, 12, 4, 112, '#e9dcc0')
      b(x, 12, 1, 112, '#fffaf0')
      b(x + 3, 12, 1, 112, '#a99775')
    }
    for (const x of [1, GW - 12]) for (const y of [0, 126]) {
      b(x + 1, y, 4, 4, '#f5ead0')
      b(x + 6, y, 4, 4, '#f5ead0')
      b(x, y + 3, 11, 5, '#efe2c6')
      b(x + 1, y + 7, 4, 3, '#dccba6')
      b(x + 6, y + 7, 4, 3, '#dccba6')
      b(x + 5, y + 1, 1, 2, '#7d6c4f')
    }
  } },
  // Marco dorado de museo con placa.
  gold: { base: '#4a1420', text: '#3a2305', sub: '#5b3a0c', draw: (ctx) => {
    const b = boxer(ctx)
    ring(b, 0, 1, '#4a2c05')
    ring(b, 1, 2, '#b7791f')
    ring(b, 3, 2, '#f2c14e')
    ring(b, 5, 1, '#fff0b8')
    for (let x = 6; x < GW - 6; x += 6) for (const y of [3, 132]) b(x, y, 2, 1, '#8a5a12')
    for (let y = 10; y < 128; y += 6) for (const x of [5, GW - 6]) b(x, y, 1, 2, '#8a5a12')
    b(40, 139, 220, 19, '#8a5a12')
    b(41, 140, 218, 17, '#f2c14e')
    b(41, 140, 218, 1, '#fff0b8')
    b(43, 148, 1, 1, '#8a5a12')
    b(256, 148, 1, 1, '#8a5a12')
  } },
  // Aurora sobre la meseta: cortinas de luz y estrellas.
  aurora: { base: '#0b1230', text: '#d1fae5', sub: '#b9c7f5', draw: (ctx) => {
    const b = boxer(ctx)
    const hue = ['#22d3a5', '#34e0a1', '#5eead4', '#60a5fa', '#818cf8', '#c084fc']
    for (let x = 0; x < GW; x += 2) {
      const c = hue[Math.floor(((Math.sin(x / 26) + 1) / 2) * 5.99)] ?? '#5eead4'
      const h = 3 + Math.round((Math.sin(x / 9) + 1) * 2)
      ctx.globalAlpha = 0.75
      b(x, 0, 2, h, c)
      b(x, 131, 2, h, c)
      ctx.globalAlpha = 1
    }
    for (let i = 0; i < 40; i++) b((i * 67) % GW, i % 2 === 0 ? (i * 31) % 8 : 138 + ((i * 17) % 21), 1, 1, i % 3 === 0 ? '#ffffff' : '#93a5e8')
    ring(b, 0, 1, '#050816')
    ring(b, 1, 1, '#5eead4')
  } },
}

/** Compone la fotografía en `out` (se reutiliza para la vista previa y para el PNG: lo que se ve es lo que sale). */
export function composePhoto(out: HTMLCanvasElement, shot: PhotoShot): void {
  out.width = PHOTO_W
  out.height = PHOTO_H
  const ctx = ctx2d(out)
  ctx.imageSmoothingEnabled = false
  const paint = FRAMES[shot.frame]
  ctx.save()
  ctx.scale(K, K)
  ctx.fillStyle = paint.base
  ctx.fillRect(0, 0, GW, GH)
  paint.draw(ctx)
  ctx.restore()
  // Escena: cielo por franjas (sin degradado suave, a juego con el pixel art) y el fotograma congelado.
  const { x, y, w, h } = PHOTO_SCENE
  const crop = cropSize(shot.zoom)
  ctx.save()
  ctx.beginPath()
  ctx.rect(x * K, y * K, w * K, h * K)
  ctx.clip()
  const [a, b, c] = SKY[shot.phase]
  const g = ctx2d(createCanvas(1, 64))
  const grad = g.createLinearGradient(0, 0, 0, 64)
  grad.addColorStop(0, a)
  grad.addColorStop(0.55, b)
  grad.addColorStop(1, c)
  g.fillStyle = grad
  g.fillRect(0, 0, 1, 64)
  // El cielo acompaña al encuadre: 124 px de alto sobre la línea de suelo.
  ctx.drawImage(g.canvas, 0, 0, 1, 64, x * K, (y - shot.y * shot.zoom) * K, w * K, 124 * shot.zoom * K)
  ctx.drawImage(shot.scene, shot.x, shot.y, crop.w, crop.h, x * K, y * K, w * K, h * K)
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.fillStyle = paint.text
  ctx.font = `bold 34px ${FONT}`
  ctx.fillText(shot.title, PHOTO_W / 2, 592, 820)
  ctx.fillStyle = paint.sub
  ctx.font = `20px ${FONT}`
  ctx.fillText(shot.subtitle, PHOTO_W / 2, 618, 820)
}
