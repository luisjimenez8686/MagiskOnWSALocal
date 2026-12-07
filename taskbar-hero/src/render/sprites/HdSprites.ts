import type { AnimName } from '../../game/graphics/SpriteAnimator'
import { DEFAULT_FRAMES, type SpriteKey } from '../../game/graphics/SpriteManifest'
import { px, type Ctx2D } from './pixelArt'
import { buildSheet, OUTLINE, T, type GeneratedSheet } from './ProceduralSprites'

/**
 * Sprites en alta resolución (32x32 nativos, dibujados a x2 en vez de 16x16 a x4): mismo tamaño
 * en pantalla, el doble de detalle. Héroes en estilo "chibi" (cabeza grande, ojos con brillo,
 * mejillas) y trolls con volumen. Formas con óvalos y trazos con contorno, sin antialias.
 */

// ---------------------------------------------------------------- Primitivas

function fill(ctx: Ctx2D, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

/** Óvalo relleno por scanlines (ancho 2rx+1, alto 2ry+1). `yMax` recorta por abajo. */
function oval(ctx: Ctx2D, cx: number, cy: number, rx: number, ry: number, c: string, yMax = Infinity): void {
  ctx.fillStyle = c
  for (let dy = -ry; dy <= ry; dy++) {
    if (cy + dy > yMax) break
    const t = dy / (ry + 0.5)
    const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t)))
    ctx.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2 + 1, 1)
  }
}

/** Óvalo con contorno de 1 px. */
function ooval(ctx: Ctx2D, cx: number, cy: number, rx: number, ry: number, c: string, yMax = Infinity, edge = OUTLINE): void {
  oval(ctx, cx, cy, rx + 1, ry + 1, edge, yMax + 1)
  oval(ctx, cx, cy, rx, ry, c, yMax)
}

function orect(ctx: Ctx2D, x: number, y: number, w: number, h: number, c: string, edge = OUTLINE): void {
  fill(ctx, x - 1, y - 1, w + 2, h + 2, edge)
  fill(ctx, x, y, w, h, c)
}

/** Trazo grueso (cuadrados de lado w a lo largo de la línea). */
function stroke(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, w: number, c: string): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
  const h = Math.floor(w / 2)
  ctx.fillStyle = c
  for (let i = 0; i <= n; i++) {
    ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n) - h, Math.round(y0 + ((y1 - y0) * i) / n) - h, w, w)
  }
}

/** Trazo grueso con contorno (brazos, piernas, armas). */
function ostroke(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, w: number, c: string, edge = OUTLINE): void {
  stroke(ctx, x0, y0, x1, y1, w + 2, edge)
  stroke(ctx, x0, y0, x1, y1, w, c)
}

/** Triángulo relleno por scanlines. */
function tri(ctx: Ctx2D, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: string): void {
  ctx.fillStyle = c
  const minY = Math.round(Math.min(ay, by, cy))
  const maxY = Math.round(Math.max(ay, by, cy))
  const edges = [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]] as const
  for (let y = minY; y <= maxY; y++) {
    let lo = Infinity
    let hi = -Infinity
    for (const [x0, y0, x1, y1] of edges) {
      if (y < Math.min(y0, y1) - 0.5 || y > Math.max(y0, y1) + 0.5) continue
      if (y1 === y0) {
        lo = Math.min(lo, x0, x1)
        hi = Math.max(hi, x0, x1)
      } else {
        const x = x0 + ((y - y0) / (y1 - y0)) * (x1 - x0)
        lo = Math.min(lo, x)
        hi = Math.max(hi, x)
      }
    }
    if (lo <= hi) ctx.fillRect(Math.round(lo), y, Math.max(1, Math.round(hi) - Math.round(lo) + 1), 1)
  }
}

/** Triángulo con contorno (dibuja la silueta desplazada 1 px en cruz). */
function otri(ctx: Ctx2D, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: string, edge = OUTLINE): void {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) tri(ctx, ax + dx, ay + dy, bx + dx, by + dy, cx + dx, cy + dy, edge)
  tri(ctx, ax, ay, bx, by, cx, cy, c)
}

// ---------------------------------------------------------------- Héroes chibi

type Face = 'normal' | 'blink' | 'hurt' | 'focus'

interface HeroPose {
  /** Desplazamiento vertical del torso y la cabeza (respiración / paso). */
  oy: number
  /** Zancada: + adelanta la pierna delantera. */
  stride: number
  /** Fase de ataque 0..3, -1 sin atacar. */
  atk: number
  face: Face
}

interface HeroLook {
  skin: string
  hair: string
  hairDark: string
  iris: string
  outfit: string
  outfitDark: string
  outfitLight: string
  trim: string
  pants: string
  boots: string
  /** Detrás de todo (capa, escudo, carcaj). */
  back: (ctx: Ctx2D, p: HeroPose) => void
  /** Pelo/casco/capucha/sombrero (sobre la cabeza, antes de la cara). */
  headwear: (ctx: Ctx2D, p: HeroPose) => void
  /** Detalles sobre la cara (barba, flequillo). */
  faceExtra?: (ctx: Ctx2D, p: HeroPose) => void
  /** Brazo delantero y arma. */
  weapon: (ctx: Ctx2D, p: HeroPose) => void
  /** Túnica larga que tapa las piernas (Archimago). */
  robe?: boolean
}

const HEAD_X = 16
const HEAD_Y = 10

function drawEyes(ctx: Ctx2D, look: HeroLook, p: HeroPose): void {
  const y = 11 + p.oy
  for (const x of [14, 19]) {
    if (p.face === 'blink') {
      fill(ctx, x, y + 1, 2, 1, OUTLINE)
    } else if (p.face === 'hurt') {
      // Ojos apretados ">" "<".
      px(ctx, x, y, OUTLINE)
      px(ctx, x + 1, y + 1, OUTLINE)
      px(ctx, x, y + 2, OUTLINE)
    } else {
      fill(ctx, x, y, 2, 1, OUTLINE) // pestañas
      fill(ctx, x, y + 1, 2, 2, look.iris)
      px(ctx, x, y + 1, '#ffffff') // brillo
      if (p.face === 'focus') fill(ctx, x, y, 2, 1, look.hairDark)
    }
  }
}

function drawFace(ctx: Ctx2D, look: HeroLook, p: HeroPose): void {
  const oy = p.oy
  // Cabeza grande y redonda.
  ooval(ctx, HEAD_X, HEAD_Y + oy, 7, 7, look.skin)
  oval(ctx, HEAD_X - 4, HEAD_Y + 2 + oy, 2, 4, '#e9b48a') // sombra lateral (nuca)
  look.headwear(ctx, p)
  drawEyes(ctx, look, p)
  // Mejillas sonrosadas y boca pequeña.
  fill(ctx, 12, 14 + oy, 2, 1, '#f9a8a8')
  fill(ctx, 20, 14 + oy, 2, 1, '#f9a8a8')
  if (p.face === 'hurt') fill(ctx, 17, 15 + oy, 2, 1, OUTLINE)
  else if (p.atk === 1 || p.atk === 2) fill(ctx, 17, 15 + oy, 2, 2, '#7f1d1d') // grito de ataque
  else {
    px(ctx, 17, 15 + oy, OUTLINE)
    px(ctx, 18, 15 + oy, OUTLINE)
    px(ctx, 16, 14 + oy, OUTLINE)
  }
  look.faceExtra?.(ctx, p)
}

function drawLegs(ctx: Ctx2D, look: HeroLook, p: HeroPose): void {
  const s = p.stride
  ostroke(ctx, 14, 24, 14 - s, 28, 3, look.pants)
  orect(ctx, 12 - s, 28, 4, 2, look.boots)
  ostroke(ctx, 18, 24, 18 + s, 28, 3, look.pants)
  orect(ctx, 17 + s, 28, 4, 2, look.boots)
}

function drawRobe(ctx: Ctx2D, look: HeroLook, p: HeroPose): void {
  const sway = p.stride
  // Puntas de las botas asomando bajo la túnica.
  orect(ctx, 12 - sway, 29, 3, 1, look.boots)
  orect(ctx, 18 + sway, 29, 3, 1, look.boots)
  otri(ctx, 11, 19 + p.oy, 21, 19 + p.oy, 16, 19 + p.oy, look.outfit)
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1]] as const) {
    tri(ctx, 12 + dx, 19 + p.oy, 20 + dx, 19 + p.oy, 9 - sway + dx, 29 + dy, OUTLINE)
    tri(ctx, 20 + dx, 19 + p.oy, 9 - sway + dx, 29 + dy, 23 - sway + dx, 29 + dy, OUTLINE)
  }
  tri(ctx, 12, 19 + p.oy, 20, 19 + p.oy, 9 - sway, 28, look.outfit)
  tri(ctx, 20, 19 + p.oy, 9 - sway, 28, 23 - sway, 28, look.outfit)
  tri(ctx, 12, 19 + p.oy, 14, 19 + p.oy, 9 - sway, 28, look.outfitDark)
  fill(ctx, 9 - sway, 27, 15, 2, look.trim) // ribete dorado del bajo
  for (let x = 11 - sway; x < 23 - sway; x += 4) px(ctx, x, 25, look.trim)
}

function drawTorso(ctx: Ctx2D, look: HeroLook, p: HeroPose): void {
  const oy = p.oy
  orect(ctx, 12, 18 + oy, 9, 7, look.outfit)
  fill(ctx, 12, 18 + oy, 2, 7, look.outfitDark)
  fill(ctx, 18, 19 + oy, 2, 3, look.outfitLight)
  fill(ctx, 12, 23 + oy, 9, 1, look.trim) // cinturón
  px(ctx, 17, 23 + oy, '#fff7cc')
}

function heroPose(look: HeroLook, p: HeroPose): (ctx: Ctx2D) => void {
  return (ctx) => {
    look.back(ctx, p)
    // Brazo trasero.
    ostroke(ctx, 13, 19 + p.oy, 11, 24 + p.oy, 3, look.outfitDark)
    px(ctx, 11, 25 + p.oy, look.skin)
    if (look.robe) drawRobe(ctx, look, p)
    else drawLegs(ctx, look, p)
    drawTorso(ctx, look, p)
    drawFace(ctx, look, p)
    look.weapon(ctx, p)
  }
}

function heroSheet(look: HeroLook): GeneratedSheet {
  return buildSheet(32, 32, DEFAULT_FRAMES, (anim: AnimName, i: number) => {
    switch (anim) {
      case 'idle':
        return { pose: heroPose(look, { oy: [0, 0, 1, 1][i] ?? 0, stride: 0, atk: -1, face: i === 3 ? 'blink' : 'normal' }), t: T() }
      case 'walk':
        return { pose: heroPose(look, { oy: [1, 0, 1, 0][i] ?? 0, stride: [0, 2, 0, -2][i] ?? 0, atk: -1, face: 'normal' }), t: T() }
      case 'attack':
        return { pose: heroPose(look, { oy: 0, stride: i === 2 ? 2 : 0, atk: i, face: 'focus' }), t: T(i === 2 ? 2 : 0) }
      case 'hit':
        return { pose: heroPose(look, { oy: 0, stride: 0, atk: -1, face: 'hurt' }), t: T(i === 0 ? -2 : -1) }
      case 'death': {
        const sy = [0.85, 0.6, 0.42, 0.3][i] ?? 0.3
        return { pose: heroPose(look, { oy: 0, stride: 0, atk: -1, face: 'hurt' }), t: T(-i * 2, 0, 1 + i * 0.08, sy, 1 - i * 0.1) }
      }
    }
  })
}

// ---- Paladín: yelmo plateado abierto con penacho, pelo rubio, escudo con cruz y espada.

const PALADIN: HeroLook = {
  skin: '#fcd5b5', hair: '#facc15', hairDark: '#a16207', iris: '#2563eb',
  outfit: '#cbd5e1', outfitDark: '#94a3b8', outfitLight: '#f1f5f9', trim: '#eab308',
  pants: '#64748b', boots: '#475569',
  back: (ctx, p) => {
    // Capa roja.
    otri(ctx, 13, 18 + p.oy, 9, 27, 16, 26, '#b91c1c')
    tri(ctx, 12, 19 + p.oy, 10, 26, 13, 26, '#7f1d1d')
    // Escudo en el brazo trasero: rojo con cruz dorada.
    ooval(ctx, 8, 22 + p.oy, 4, 5, '#b91c1c')
    oval(ctx, 8, 22 + p.oy, 3, 4, '#dc2626')
    fill(ctx, 7, 18 + p.oy, 2, 9, '#facc15')
    fill(ctx, 5, 21 + p.oy, 6, 2, '#facc15')
    px(ctx, 6, 19 + p.oy, '#fca5a5')
  },
  headwear: (ctx, p) => {
    const oy = p.oy
    // Mechones rubios por detrás del yelmo.
    oval(ctx, 11, 12 + oy, 2, 4, '#facc15')
    px(ctx, 10, 15 + oy, '#a16207')
    // Yelmo: cúpula, banda dorada y guardas de mejilla.
    ooval(ctx, 16, 8 + oy, 8, 6, '#e2e8f0', 8 + oy)
    oval(ctx, 18, 5 + oy, 3, 2, '#ffffff', 5 + oy)
    fill(ctx, 8, 8 + oy, 17, 2, '#94a3b8')
    fill(ctx, 8, 7 + oy, 17, 1, '#facc15')
    fill(ctx, 7, 7 + oy, 1, 4, OUTLINE)
    fill(ctx, 25, 7 + oy, 1, 3, OUTLINE)
    orect(ctx, 9, 9 + oy, 2, 5, '#cbd5e1')
    // Penacho rojo.
    ostroke(ctx, 16, 1 + oy, 11, 1 + oy, 2, '#dc2626')
    ostroke(ctx, 11, 1 + oy, 8, 4 + oy, 2, '#dc2626')
    px(ctx, 14, 0 + oy, '#fca5a5')
    px(ctx, 16, 2 + oy, '#facc15')
  },
  weapon: (ctx, p) => {
    const angles = [-2.1, -1.1, -0.05, 0.5]
    const a = p.atk < 0 ? -1.2 : (angles[p.atk] ?? -1.2)
    const hx = 22
    const hy = 21 + p.oy
    const c = Math.cos(a)
    const s = Math.sin(a)
    ostroke(ctx, 19, 19 + p.oy, hx, hy, 3, '#94a3b8')
    // Hoja ancha con filo brillante, guarda y pomo dorados.
    ostroke(ctx, hx + c * 3, hy + s * 3, hx + c * 13, hy + s * 13, 2, '#e2e8f0')
    stroke(ctx, hx + c * 4, hy + s * 4, hx + c * 12, hy + s * 12, 1, '#ffffff')
    ostroke(ctx, hx + c * 2 - s * 3, hy + s * 2 + c * 3, hx + c * 2 + s * 3, hy + s * 2 - c * 3, 1, '#eab308')
    px(ctx, hx - c, hy - s, '#eab308')
    ooval(ctx, hx, hy, 1, 1, PALADIN.skin)
    if (p.atk === 2) {
      // Destello del tajo.
      stroke(ctx, hx + 8, hy - 8, hx + 12, hy + 2, 1, '#fef9c3')
    }
  },
}

// ---- Montaraz: capucha verde, flequillo castaño, pecas, capa, carcaj y arco largo.

const RANGER: HeroLook = {
  skin: '#f8cfa8', hair: '#92400e', hairDark: '#451a03', iris: '#16a34a',
  outfit: '#4d7c0f', outfitDark: '#365314', outfitLight: '#84cc16', trim: '#a16207',
  pants: '#57534e', boots: '#78350f',
  back: (ctx, p) => {
    // Capa marrón al viento.
    otri(ctx, 13, 17 + p.oy, 7, 27 - p.stride, 15, 26, '#78350f')
    tri(ctx, 12, 18 + p.oy, 8, 26 - p.stride, 12, 25, '#92400e')
    // Carcaj con flechas de plumas rojas y blancas.
    ostroke(ctx, 10, 15 + p.oy, 8, 24 + p.oy, 3, '#92400e')
    fill(ctx, 8, 18 + p.oy, 3, 1, '#a16207')
    px(ctx, 9, 13 + p.oy, '#dc2626')
    px(ctx, 11, 13 + p.oy, '#ffffff')
    px(ctx, 10, 12 + p.oy, '#dc2626')
  },
  headwear: (ctx, p) => {
    const oy = p.oy
    // Capucha: cubre la parte de arriba y la nuca, con punta hacia atrás.
    otri(ctx, 10, 5 + oy, 9, 14 + oy, 3, 12 + oy, '#4d7c0f')
    ooval(ctx, 15, 8 + oy, 8, 6, '#4d7c0f', 9 + oy)
    oval(ctx, 17, 5 + oy, 4, 2, '#65a30d', 6 + oy)
    fill(ctx, 8, 9 + oy, 3, 7, '#4d7c0f')
    fill(ctx, 7, 9 + oy, 1, 7, OUTLINE)
    fill(ctx, 11, 9 + oy, 1, 6, '#365314')
    // Flequillo castaño.
    fill(ctx, 12, 9 + oy, 11, 1, '#92400e')
    px(ctx, 13, 10 + oy, '#92400e')
    px(ctx, 17, 10 + oy, '#92400e')
    px(ctx, 21, 10 + oy, '#92400e')
    // Pecas.
    px(ctx, 13, 13 + oy, '#d97706')
    px(ctx, 21, 13 + oy, '#d97706')
  },
  faceExtra: (ctx, p) => {
    // Bufanda verde clara.
    fill(ctx, 12, 17 + p.oy, 8, 2, '#86efac')
    px(ctx, 11, 18 + p.oy, '#86efac')
    px(ctx, 10, 19 + p.oy, '#86efac')
  },
  weapon: (ctx, p) => {
    const bx = 24
    const top = 7 + p.oy
    const bottom = 29
    const pull = p.atk === 0 ? 3 : p.atk === 1 ? 5 : 0
    // Brazo delantero hacia la empuñadura.
    ostroke(ctx, 19, 19 + p.oy, bx - 1, 19 + p.oy, 2, RANGER.outfitDark)
    // Arco largo curvado.
    let prevX = bx - 1
    let prevY = top
    for (let i = 1; i <= 11; i++) {
      const y = top + ((bottom - top) * i) / 11
      const x = bx - 1 + Math.round(3 * Math.sin((Math.PI * i) / 11))
      ostroke(ctx, prevX, prevY, x, y, 1, '#a16207')
      prevX = x
      prevY = y
    }
    px(ctx, bx + 2, 18 + p.oy, '#fde68a')
    // Cuerda y flecha.
    const sx = bx - 1 - pull
    const sy = 18 + p.oy
    stroke(ctx, bx - 1, top, sx, sy, 1, '#e5e7eb')
    stroke(ctx, sx, sy, bx - 1, bottom, 1, '#e5e7eb')
    if (p.atk === 0 || p.atk === 1) {
      stroke(ctx, sx, sy, 30, sy, 1, '#d6d3d1')
      px(ctx, 31, sy, '#94a3b8')
      px(ctx, sx - 1, sy - 1, '#ffffff')
      ooval(ctx, sx, sy, 1, 1, RANGER.skin) // mano tensando
    }
    ooval(ctx, bx - 1, 19 + p.oy, 1, 1, RANGER.skin)
  },
}

// ---- Archimago: sombrero puntiagudo con estrellas, barba blanca, túnica larga y báculo de cristal.

const ARCHMAGE: HeroLook = {
  skin: '#fcd5b5', hair: '#f1f5f9', hairDark: '#cbd5e1', iris: '#7c3aed',
  outfit: '#1d4ed8', outfitDark: '#1e3a8a', outfitLight: '#3b82f6', trim: '#facc15',
  pants: '#1e3a8a', boots: '#4c1d95',
  robe: true,
  back: (ctx, p) => {
    // Pelo blanco largo por detrás.
    ooval(ctx, 10, 15 + p.oy, 3, 5, '#f1f5f9')
  },
  headwear: (ctx, p) => {
    const oy = p.oy
    // Ala ancha del sombrero y cono que se dobla hacia atrás.
    otri(ctx, 9, 6 + oy, 23, 6 + oy, 18, -1 + oy, '#1e40af')
    tri(ctx, 9, 6 + oy, 14, 6 + oy, 18, -1 + oy, '#1e3a8a')
    ostroke(ctx, 17, 0 + oy, 12, 1 + oy, 2, '#1e40af')
    px(ctx, 11, 2 + oy, '#facc15')
    ooval(ctx, 16, 7 + oy, 11, 1, '#1e3a8a')
    fill(ctx, 10, 5 + oy, 13, 1, '#facc15')
    // Estrellas y luna.
    px(ctx, 17, 3 + oy, '#fde047')
    px(ctx, 20, 4 + oy, '#fde047')
    px(ctx, 15, 1 + oy, '#fef9c3')
    // Cejas blancas pobladas.
    fill(ctx, 13, 10 + oy, 3, 1, '#f1f5f9')
    fill(ctx, 18, 10 + oy, 3, 1, '#f1f5f9')
  },
  faceExtra: (ctx, p) => {
    // Barba blanca y bigote.
    ooval(ctx, 17, 18 + p.oy, 4, 3, '#f8fafc')
    oval(ctx, 16, 20 + p.oy, 2, 1, '#e2e8f0')
    fill(ctx, 15, 15 + p.oy, 5, 1, '#f8fafc')
    if (p.atk === 1 || p.atk === 2) fill(ctx, 17, 16 + p.oy, 2, 1, '#7f1d1d')
  },
  weapon: (ctx, p) => {
    const tilt = p.atk === 1 || p.atk === 2 ? 2 : p.atk === 0 ? -1 : 0
    const sx = 23 + tilt
    const top = 7 + p.oy
    ostroke(ctx, 19, 20 + p.oy, 22, 21 + p.oy, 2, ARCHMAGE.outfit)
    ostroke(ctx, 23, 30, sx, top, 1, '#92400e')
    // Garras doradas sujetando el cristal.
    px(ctx, sx - 1, top - 1, '#facc15')
    px(ctx, sx + 1, top - 1, '#facc15')
    const glow = p.atk === 1 || p.atk === 2
    ooval(ctx, sx, top - 3, 2, 2, glow ? '#a5f3fc' : '#22d3ee')
    px(ctx, sx - 1, top - 4, '#ffffff')
    if (glow) {
      px(ctx, sx + 3, top - 6, '#e0e7ff')
      px(ctx, sx - 3, top - 5, '#c4b5fd')
      px(ctx, sx + 4, top - 2, '#c4b5fd')
      px(ctx, sx, top - 7, '#ffffff')
    }
    ooval(ctx, 22, 21 + p.oy, 1, 1, ARCHMAGE.skin)
  },
}

// ---------------------------------------------------------------- Trolls con volumen

interface TrollLook {
  skin: string
  shade: string
  belly: string
  cloth: string
  eye: string
  club: string
  clubDark: string
  /** Borde interior suave (separa brazo, cabeza y cuerpo sin líneas negras). */
  deep: string
  kind: 'cave' | 'frost' | 'ancient'
}

interface TrollPose {
  walk: number
  atk: number
}

const CAVE: TrollLook = {
  skin: '#9aa37a', shade: '#6b7350', belly: '#d1d5ae', cloth: '#8b5a2b', eye: '#facc15',
  club: '#a16207', clubDark: '#713f12', deep: '#4b5236', kind: 'cave',
}
const FROST: TrollLook = {
  skin: '#9fd3f0', shade: '#5b9fd0', belly: '#e0f2fe', cloth: '#64748b', eye: '#1e3a8a',
  club: '#e0f2fe', clubDark: '#7dd3fc', deep: '#3b77a8', kind: 'frost',
}
const ANCIENT: TrollLook = {
  skin: '#6f8f2a', shade: '#4a611b', belly: '#b5c96a', cloth: '#5b3a1a', eye: '#fde047',
  club: '#a8a29e', clubDark: '#57534e', deep: '#33450f', kind: 'ancient',
}

function trollPose(look: TrollLook, p: TrollPose, ox: number, oy: number): (ctx: Ctx2D) => void {
  return (ctx) => {
    ctx.save()
    ctx.translate(ox, oy)
    const lo = [0, 1, 0, -1][p.walk] ?? 0
    // Brazo trasero largo (hasta las rodillas) con puño.
    ostroke(ctx, 8, 14, 5, 23, 3, look.shade)
    ooval(ctx, 5, 25, 2, 2, look.shade)
    // Pierna trasera y pie.
    orect(ctx, 8 + lo, 23, 4, 5, look.shade)
    orect(ctx, 6 + lo, 28, 7, 2, look.shade)
    // Cuerpo jorobado con sombra en media luna y barriga clara.
    ooval(ctx, 13, 17, 8, 7, look.skin)
    oval(ctx, 10, 20, 5, 4, look.shade)
    oval(ctx, 12, 17, 5, 5, look.skin)
    oval(ctx, 11, 13, 3, 1, look.belly)
    oval(ctx, 16, 20, 4, 3, look.belly)
    px(ctx, 16, 20, look.shade)
    // Taparrabos con cinturón.
    fill(ctx, 7, 22, 13, 1, look.deep)
    fill(ctx, 7, 23, 13, 2, look.cloth)
    px(ctx, 8, 25, look.cloth)
    px(ctx, 12, 25, look.cloth)
    px(ctx, 16, 25, look.cloth)
    px(ctx, 13, 22, '#e7e5e4')
    // Pierna delantera y pie con uñas.
    orect(ctx, 16 - lo, 23, 4, 5, look.skin)
    orect(ctx, 15 - lo, 28, 7, 2, look.skin)
    px(ctx, 21 - lo, 28, '#f5f5f4')
    px(ctx, 19 - lo, 28, '#f5f5f4')
    // Rasgos de espalda por tipo.
    if (look.kind === 'frost') {
      ooval(ctx, 12, 11, 6, 2, '#f8fafc') // manto de piel
      px(ctx, 7, 14, '#f8fafc')
      px(ctx, 10, 14, '#f8fafc')
      px(ctx, 14, 14, '#f8fafc')
      otri(ctx, 7, 9, 10, 9, 7, 4, '#a5f3fc') // cristales de hielo
      otri(ctx, 11, 9, 14, 9, 12, 3, '#e0f2fe')
    } else if (look.kind === 'ancient') {
      oval(ctx, 11, 11, 5, 1, '#a3e635') // musgo
      px(ctx, 8, 13, '#a3e635')
      px(ctx, 14, 13, '#84cc16')
      px(ctx, 9, 18, look.deep) // corteza
      px(ctx, 10, 19, look.deep)
      px(ctx, 13, 15, look.deep)
      ooval(ctx, 8, 9, 2, 1, '#dc2626') // setas
      px(ctx, 7, 9, '#fef3c7')
      fill(ctx, 8, 11, 1, 1, '#fef3c7')
      ooval(ctx, 13, 8, 1, 1, '#dc2626')
    } else {
      // Pelo en la joroba.
      px(ctx, 9, 10, '#44403c')
      px(ctx, 11, 10, '#44403c')
      px(ctx, 13, 10, '#44403c')
    }
    // Oreja puntiaguda.
    otri(ctx, 19, 6, 20, 9, 15, 3, look.skin)
    px(ctx, 18, 6, look.shade)
    // Cabeza bien separada, adelantada.
    ooval(ctx, 24, 9, 5, 5, look.skin)
    oval(ctx, 22, 7, 2, 1, look.belly)
    // Mandíbula grande con colmillos hacia arriba.
    orect(ctx, 21, 12, 9, 3, look.skin)
    fill(ctx, 21, 12, 9, 1, '#5c1d1d')
    fill(ctx, 21, 14, 9, 1, look.shade)
    orect(ctx, 22, 10, 1, 2, '#fffbeb')
    orect(ctx, 28, 10, 1, 2, '#fffbeb')
    // Narizota.
    ooval(ctx, 29, 8, 2, 2, look.skin)
    px(ctx, 30, 9, look.deep)
    // Ceja gruesa y ojo con pupila.
    fill(ctx, 21, 5, 7, 1, look.deep)
    fill(ctx, 24, 6, 2, 2, '#ffffff')
    px(ctx, 25, 7, look.kind === 'ancient' ? look.eye : OUTLINE)
    px(ctx, 25, 6, look.eye)
    // Pelo / barba por tipo.
    if (look.kind === 'cave') {
      fill(ctx, 21, 3, 6, 1, '#44403c')
      px(ctx, 22, 2, '#44403c')
      px(ctx, 25, 2, '#44403c')
    } else if (look.kind === 'frost') {
      otri(ctx, 22, 16, 25, 16, 23, 19, '#f8fafc') // barba de carámbanos
      otri(ctx, 25, 16, 28, 16, 27, 18, '#e0f2fe')
    } else {
      fill(ctx, 21, 3, 6, 1, '#a3e635')
      px(ctx, 23, 2, '#a3e635')
    }
    // Brazo delantero y garrote.
    const angles = [-2.4, -1.7, 0.2, 0.7]
    const idle = p.atk < 0
    const a = idle ? 1.0 : (angles[p.atk] ?? 1.0)
    const sx = 18
    const sy = 15
    const hx = sx + Math.cos(a) * 7
    const hy = sy + Math.sin(a) * 7
    ostroke(ctx, sx, sy, hx, hy, 3, look.skin)
    const ca = idle ? 1.15 : a
    const ex = hx + Math.cos(ca) * 9
    const ey = hy + Math.sin(ca) * 9
    ostroke(ctx, hx, hy, ex, ey, 2, look.clubDark)
    ooval(ctx, ex, ey, 3, 3, look.club)
    oval(ctx, ex - 1, ey - 1, 1, 1, look.kind === 'frost' ? '#ffffff' : look.belly)
    if (look.kind === 'cave') {
      px(ctx, ex - 4, ey, '#e5e7eb')
      px(ctx, ex + 4, ey, '#e5e7eb')
      px(ctx, ex, ey - 4, '#e5e7eb')
    } else if (look.kind === 'ancient') {
      px(ctx, ex, ey, '#22d3ee')
      px(ctx, ex + 1, ey + 1, '#67e8f9')
    } else {
      px(ctx, ex + 2, ey - 3, '#a5f3fc')
    }
    ooval(ctx, hx, hy, 2, 2, look.skin)
    if (p.atk === 2) {
      px(ctx, ex + 2, 30, '#d6d3d1')
      px(ctx, ex - 3, 30, '#d6d3d1')
    }
    ctx.restore()
  }
}

function trollSheet(look: TrollLook, size: number): GeneratedSheet {
  const ox = size > 32 ? 1 : 0
  const oy = size - 32
  return buildSheet(size, size, DEFAULT_FRAMES, (anim: AnimName, i: number) => {
    const pose = (p: TrollPose) => trollPose(look, p, ox, oy)
    switch (anim) {
      case 'idle':
        return { pose: pose({ walk: 0, atk: -1 }), t: T(0, 0, 1, [1, 0.98, 1, 1.02][i] ?? 1) }
      case 'walk':
        return { pose: pose({ walk: i, atk: -1 }), t: T(0, i % 2 === 1 ? -1 : 0) }
      case 'attack':
        return { pose: pose({ walk: 0, atk: i }), t: T(i === 2 ? 2 : 0) }
      case 'hit':
        return { pose: pose({ walk: 0, atk: -1 }), t: T(i === 0 ? -2 : -1) }
      case 'death':
        return { pose: pose({ walk: 0, atk: -1 }), t: T(-i, 0, 1 + i * 0.06, [0.85, 0.62, 0.42, 0.25][i] ?? 0.25, 1 - i * 0.18) }
    }
  })
}

// ---------------------------------------------------------------- API

/** Hojas en alta resolución; null si la clave no usa este estilo. */
export function hdSheet(key: SpriteKey, frameSize: number): GeneratedSheet | null {
  switch (key) {
    case 'hero_warrior':
      return heroSheet(PALADIN)
    case 'hero_archer':
      return heroSheet(RANGER)
    case 'hero_mage':
      return heroSheet(ARCHMAGE)
    case 'cave_troll':
      return trollSheet(CAVE, frameSize)
    case 'frost_troll':
      return trollSheet(FROST, frameSize)
    case 'troll_ancient':
      return trollSheet(ANCIENT, frameSize)
    default:
      return null
  }
}
