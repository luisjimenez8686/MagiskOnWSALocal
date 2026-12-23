import type { PhotoFrameId, PhotoSticker } from '../game/PhotoFrames'
import type { DayPhase } from '../game/world/DayNightSystem'
import { crestArt } from './Crest'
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
  /** (L4·47) Pegatinas puestas y lo que cuentan: apodo o especie, fecha y las tres líneas de la ficha. */
  stickers: readonly PhotoSticker[]
  name: string
  date: string
  facts: readonly string[]
}

export function cropSize(zoom: number): { w: number; h: number } {
  return { w: PHOTO_SCENE.w / zoom, h: PHOTO_SCENE.h / zoom }
}

interface FramePaint {
  base: string
  text: string
  sub: string
  /** Tinta del matasellos, si no vale la del título. */
  ink?: string
  draw(ctx: CanvasRenderingContext2D): void
  /** Lo que va por encima de la escena (un clip, la cinta adhesiva). */
  over?(ctx: CanvasRenderingContext2D): void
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
  gold: { base: '#4a1420', text: '#3a2305', sub: '#5b3a0c', ink: '#f2c14e', draw: (ctx) => {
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
  // Cuaderno de campo: papel rayado, espiral, margen rojo y apuntes a lápiz.
  field: { base: '#f3ecd6', text: '#3a4a6a', sub: '#6a6250', ink: '#b8443c', draw: (ctx) => {
    const b = boxer(ctx)
    for (let y = 5; y < GH; y += 7) b(0, y, GW, 1, '#c9d8e2')
    b(24, 0, 1, GH, '#e2a09a')
    b(GW - 1, 0, 1, GH, '#d2c6a4')
    b(0, GH - 1, GW, 1, '#d2c6a4')
    for (let y = 4; y < GH; y += 9) {
      b(3, y, 3, 3, '#5a5040')
      b(0, y + 1, 5, 1, '#9aa6b4')
      b(0, y, 4, 1, '#dfe6ee')
    }
    ring(b, 0, 1, '#8a7c5c')
    ring(b, 1, 1, '#fffaf0')
    // Regla graduada bajo la escena y dos huellas a lápiz.
    for (let x = 0; x <= 60; x += 3) b(32 + x, 135, 1, x % 15 === 0 ? 4 : 2, '#8a8470')
    b(32, 134, 61, 1, '#8a8470')
    for (const [x, y] of [[262, 136], [276, 142]] as const) {
      b(x, y + 4, 5, 4, '#a49c84')
      for (const d of [0, 2, 4]) b(x + d, y + (d === 2 ? 0 : 1), 1, 4, '#a49c84')
    }
  }, over: (ctx) => {
    // Esquinas de celo.
    const b = boxer(ctx)
    for (const [x, y] of [[4, 3], [284, 3], [4, 126], [284, 126]] as const) {
      b(x, y, 12, 5, '#f0dfa0')
      b(x, y, 12, 1, '#fff4c8')
    }
  } },
  // Expediente: carpeta de cartón con pestaña, clip, líneas tachadas y sello rojo.
  dossier: { base: '#c99e62', text: '#3a2414', sub: '#5e4024', ink: '#a8282c', draw: (ctx) => {
    const b = boxer(ctx)
    for (let i = 0; i < 260; i++) b((i * 83) % GW, (i * 47) % GH, 2, 1, i % 2 === 0 ? '#c09458' : '#d4ab70')
    b(0, 0, GW, 1, '#e8c890')
    b(0, GH - 1, GW, 1, '#8a6232')
    b(196, 0, 84, 5, '#e2bd82')
    b(196, 0, 84, 1, '#f6dcaa')
    b(204, 2, 40, 1, '#6e4a26')
    // Hoja blanca que asoma por detrás de la fotografía.
    b(5, 4, 291, 130, '#f2ecdc')
    b(5, 133, 291, 1, '#a88050')
    ring(b, 0, 1, '#4a3620')
    // Tachones de tinta en el margen inferior.
    for (const [x, y, w] of [[8, 138, 26], [38, 138, 9], [8, 143, 14], [26, 143, 24], [8, 148, 33], [8, 153, 20]] as const) b(x, y, w, 3, '#241a14')
  }, over: (ctx) => {
    // Clip metálico que sujeta la fotografía.
    const b = boxer(ctx)
    b(262, 0, 9, 1, '#8a94a4')
    b(261, 1, 2, 18, '#aab4c4')
    b(263, 18, 6, 2, '#8a94a4')
    b(269, 1, 2, 18, '#8a94a4')
    b(264, 4, 1, 11, '#dfe6ee')
    b(265, 14, 3, 1, '#aab4c4')
    b(267, 4, 1, 11, '#8a94a4')
  } },
  // Casco del submarino: chapa amarilla remachada, junta de goma y manómetros.
  submarine: { base: '#e8a83a', text: '#123a4a', sub: '#2a4a50', ink: '#0f5a66', draw: (ctx) => {
    const b = boxer(ctx)
    b(0, 0, GW, 2, '#ffd97a')
    b(0, GH - 3, GW, 3, '#a8641e')
    b(0, 136, GW, 3, '#2f9f96')
    b(0, 139, GW, 1, '#fff2c4')
    for (let x = 60; x < GW; x += 90) b(x, 140, 1, 17, '#b87426')
    ring(b, 0, 3, '#2a3444')
    ring(b, 1, 1, '#56657a')
    for (let x = 14; x < GW - 8; x += 12) for (const y of [2, 134]) {
      b(x, y, 2, 2, '#fff0b0')
      b(x + 1, y + 1, 1, 1, '#9a5a1a')
    }
    for (let y = 14; y < 128; y += 12) for (const x of [3, GW - 5]) {
      b(x, y, 2, 2, '#fff0b0')
      b(x + 1, y + 1, 1, 1, '#9a5a1a')
    }
    const dial = (x: number, y: number, a: number): void => {
      for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) {
        const d = Math.hypot(i, j)
        if (d < 7.4) b(x + i, y + j, 1, 1, d > 6 ? '#3a4454' : d > 5 ? '#aab4c4' : '#f4f8ee')
      }
      for (let k = 0; k < 7; k++) b(x + Math.round(Math.cos(Math.PI * (1 + k / 6)) * 4), y + Math.round(Math.sin(Math.PI * (1 + k / 6)) * 4), 1, 1, k > 4 ? '#d8483c' : '#3a4454')
      for (let k = 0; k < 4; k++) b(x + Math.round(Math.cos(a) * k), y + Math.round(Math.sin(a) * k), 1, 1, '#d8483c')
      b(x, y, 1, 1, '#1a2230')
    }
    dial(14, 149, -2.2)
    dial(33, 149, -0.9)
    for (let i = 0; i < 14; i++) {
      const x = 7 + ((i * 53) % 286)
      b(x, 2 + ((i * 19) % 4), i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, '#dff6ff')
    }
  } },
  // Basalto agrietado con lava por dentro y brasas que suben.
  volcanic: { base: '#2c2634', text: '#ffd89a', sub: '#e8a888', ink: '#ff9a4c', draw: (ctx) => {
    const b = boxer(ctx)
    // Losas: cada punto es de la semilla más cercana; en la junta asoma la lava.
    const seeds: [number, number][] = []
    for (let i = 0; i < 90; i++) seeds.push([((i * 97) % 317) - 8, ((i * 61) % 173) - 6])
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      if (x > 10 && x < 289 && y > 8 && y < 129) continue
      let d1 = 1e9
      let d2 = 1e9
      let who = 0
      for (let k = 0; k < seeds.length; k++) {
        const s = seeds[k]
        if (!s) continue
        const d = Math.hypot(x - s[0], (y - s[1]) * 1.15)
        if (d < d1) {
          d2 = d1
          d1 = d
          who = k
        } else if (d < d2) d2 = d
      }
      const e = d2 - d1
      b(x, y, 1, 1, e < 0.7 ? '#ffd070' : e < 1.5 ? '#f0662a' : e < 2.4 ? '#7a2430' : ['#2c2634', '#363042', '#272130'][who % 3] ?? '#2c2634')
    }
    // Zona lisa tras el título.
    ctx.globalAlpha = 0.82
    b(48, 138, 204, 19, '#1c1622')
    ctx.globalAlpha = 1
    ring(b, 0, 1, '#120c18')
    ring(b, 1, 1, '#f0662a')
    for (let i = 0; i < 26; i++) b((i * 71) % GW, i % 2 === 0 ? (i * 5) % 7 : 132 + ((i * 11) % 24), 1, 1, i % 3 === 0 ? '#fff0b0' : '#ffb050')
  } },
  // Estratos del Pérmico: capas ocres y rojas con trilobites y helechos fósiles.
  permian: { base: '#a8623c', text: '#fff0d0', sub: '#f4d0a4', draw: (ctx) => {
    const b = boxer(ctx)
    const beds = ['#c98a54', '#a8553a', '#d8a468', '#8a4234', '#b86a42', '#e0b880', '#9a4c38', '#c07848']
    for (let x = 0; x < GW; x++) {
      let y = -3 + Math.round(Math.sin(x * 0.03) * 2)
      for (let k = 0; y < GH; k++) {
        const h = 5 + ((k * 7) % 6)
        b(x, y, 1, h, beds[k % beds.length] ?? '#a8553a')
        b(x, y, 1, 1, k % 2 === 0 ? '#ecc890' : '#74342c')
        if ((x * 7 + k * 13) % 23 === 0) b(x, y + 2, 2, 1, '#74342c')
        y += h
      }
    }
    b(56, 138, 188, 19, '#6a3228')
    b(56, 138, 188, 1, '#e0b880')
    b(56, 156, 188, 1, '#4a201e')
    ring(b, 0, 1, '#3a1a18')
    ring(b, 1, 1, '#ecc890')
    const trilobite = (x: number, y: number): void => {
      for (let j = 0; j < 13; j++) {
        const w = j < 4 ? 3 + j : 7 - Math.floor((j - 4) * 0.65)
        b(x - w, y + j, w * 2 + 1, 1, j % 2 === 0 && j > 3 ? '#5a2a24' : '#7a4030')
        b(x - 1, y + j, 3, 1, j % 2 === 0 ? '#d8a468' : '#b87a50')
      }
      b(x - 4, y + 2, 2, 1, '#f4d8a8')
      b(x + 3, y + 2, 2, 1, '#f4d8a8')
    }
    trilobite(18, 140)
    trilobite(40, 144)
    const fossilFern = (x: number, y: number): void => {
      for (let i = 0; i < 20; i++) {
        b(x + i, y - Math.round(i * 0.35), 1, 1, '#4a201e')
        if (i % 3 === 0) for (let k = 1; k < 6 - i / 5; k++) {
          b(x + i + Math.floor(k / 2), y - Math.round(i * 0.35) + k, 1, 1, '#5a2a24')
          b(x + i + Math.floor(k / 2), y - Math.round(i * 0.35) - k, 1, 1, '#5a2a24')
        }
      }
    }
    fossilFern(250, 153)
    fossilFern(274, 146)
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
  if (paint.over) {
    ctx.save()
    ctx.scale(K, K)
    paint.over(ctx)
    ctx.restore()
  }

  ctx.textAlign = 'center'
  ctx.fillStyle = paint.text
  ctx.font = `bold 34px ${FONT}`
  ctx.fillText(shot.title, PHOTO_W / 2, 592, 820)
  ctx.fillStyle = paint.sub
  ctx.font = `20px ${FONT}`
  ctx.fillText(shot.subtitle, PHOTO_W / 2, 618, 820)
  if (shot.stickers.includes('crest')) crestSticker(ctx)
  if (shot.stickers.includes('tag')) specimenTag(ctx, shot)
  if (shot.stickers.includes('stamp')) postmark(ctx, shot, paint.ink ?? paint.text)
}

/** Emblema de la Reserva troquelado: borde blanco de adhesivo y sombra corta. */
function crestSticker(ctx: CanvasRenderingContext2D): void {
  const art = crestArt(12)
  const cut = createCanvas(art.width + 2, art.height + 2)
  const g = ctx2d(cut)
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 2], [0, 2], [2, 0]] as const) g.drawImage(art, x, y)
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, cut.width, cut.height)
  const x = 30
  const y = PHOTO_H - cut.height * K - 2
  ctx.save()
  ctx.globalAlpha = 0.3
  ctx.filter = 'brightness(0)'
  ctx.drawImage(cut, x + K, y + K, cut.width * K, cut.height * K)
  ctx.restore()
  ctx.drawImage(cut, x, y, cut.width * K, cut.height * K)
  ctx.drawImage(art, x + K, y + K, art.width * K, art.height * K)
}

/** Ficha de campo de cartón colgada de un cordel en la esquina de la escena: número, periodo y longitud. */
function specimenTag(ctx: CanvasRenderingContext2D, shot: PhotoShot): void {
  ctx.save()
  ctx.translate(64, 52)
  ctx.rotate(-0.05)
  ctx.scale(K, K)
  const b = boxer(ctx)
  for (let i = 0; i < 9; i++) b(-i, -i - 1, 1, 2, '#efe6d2')
  ctx.globalAlpha = 0.28
  b(2, 2, 58, 25, '#000000')
  ctx.globalAlpha = 1
  b(1, 0, 57, 25, '#5e3a1c')
  b(0, 4, 59, 17, '#5e3a1c')
  b(1, 1, 57, 23, '#dcb078')
  b(1, 1, 57, 1, '#f6dcaa')
  b(1, 23, 57, 1, '#b4834a')
  b(3, 3, 4, 4, '#8a5a2c')
  b(4, 4, 2, 2, '#2a1c10')
  ctx.restore()
  ctx.save()
  ctx.translate(64, 52)
  ctx.rotate(-0.05)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#3a2414'
  shot.facts.forEach((f, i) => {
    ctx.font = i === 0 ? `bold 24px ${FONT}` : `19px ${FONT}`
    ctx.fillText(f, i === 0 ? 38 : 16, 30 + i * 26, i === 0 ? 184 : 204)
  })
  ctx.restore()
}

/** Matasellos con el apodo (o la especie), la fecha y las ondas de cancelación. */
function postmark(ctx: CanvasRenderingContext2D, shot: PhotoShot, ink: string): void {
  ctx.save()
  ctx.translate(1122, 578)
  ctx.rotate(-0.16)
  ctx.globalAlpha = 0.9
  ctx.strokeStyle = ctx.fillStyle = ink
  for (const [r, w] of [[52, 4], [45, 2]] as const) {
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.lineWidth = 3
  for (let k = 0; k < 4; k++) {
    ctx.beginPath()
    for (let i = 0; i <= 44; i += 4) ctx.lineTo(-100 + i, -24 + k * 16 + Math.sin(i * 0.28) * 4)
    ctx.stroke()
  }
  ctx.fillRect(-44, -13, 88, 2)
  ctx.fillRect(-44, 11, 88, 2)
  ctx.textAlign = 'center'
  ctx.font = `bold 17px ${FONT}`
  ctx.fillText(shot.date, 0, 6, 82)
  ctx.font = `bold 15px ${FONT}`
  ctx.fillText(shot.name, 0, -20, 70)
  // Huella de tres dedos en la mitad de abajo.
  ctx.fillRect(-4, 24, 8, 12)
  for (const x of [-12, -3, 6]) ctx.fillRect(x, x === -3 ? 16 : 19, 6, 11)
  ctx.restore()
}
