import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { OuterBiomeId } from '../../game/world/biomes'
import { fill, ooval, ostroke, otri, oval, stroke, tri } from '../sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from '../sprites/pixelArt'
import { fadeTop, halo, rngOf, TILE_W, tint, wrap, type SceneTiles } from './bakeKit'
import { toonPass } from './toonPass'

/**
 * (L4·21–23) Las cinco islas exteriores, cada una con 4 planos y 4 fases del día:
 *  - Dunas de Ocre: mesetas y arcos de arenisca a franjas, dunas con cara de sol y de sombra, nidos fósiles;
 *  - Dosel Primordial: secuoyas que se pierden en la neblina, plataformas, puentes de cuerda, lianas y haces de luz;
 *  - Valle de las Magnolias: colinas en flor, cascadas y magnolios de ramas retorcidas;
 *  - Cuenca del Pérmico: badlands rojos, lagunas minerales, licopodios y conos de géiser;
 *  - Salar Espejo: cordillera y conos de sal reflejados en una lámina de agua.
 * Todo se hornea una vez por (bioma, fase); por frame solo se copia el lienzo.
 */
type Rand = () => number
type Sky = Readonly<Record<DayPhase, readonly [string, string]>>

const W = TILE_W
const TOP = GROUND_Y - 4
const TAU = Math.PI * 2

const SKY: Readonly<Record<OuterBiomeId, Sky>> = {
  ochre_dunes: { dawn: ['#e9a5a8', '#ffe3b8'], day: ['#6fbce6', '#fdf0cf'], dusk: ['#6b2d5c', '#fb9a4b'], night: ['#060922', '#2d2b62'] },
  primordial_canopy: { dawn: ['#a9cfc0', '#fdeccb'], day: ['#94cfc0', '#eefadf'], dusk: ['#3f3a6e', '#e6a56a'], night: ['#04141a', '#123a3a'] },
  magnolia_vale: { dawn: ['#c4b5fd', '#ffe4e6'], day: ['#94cfff', '#fdeaf4'], dusk: ['#7c3a8c', '#ffb199'], night: ['#0d0b2b', '#3b2a66'] },
  permian_basin: { dawn: ['#c98fae', '#ffd9b0'], day: ['#dba27c', '#fbe8cd'], dusk: ['#4a1d4f', '#f2733f'], night: ['#10061c', '#3a1a45'] },
  mirror_salt: { dawn: ['#a5b8ff', '#ffd6e7'], day: ['#5fb6f5', '#e6f6ff'], dusk: ['#5b3fa0', '#ffb38a'], night: ['#040820', '#29357a'] },
}

const SEED: Readonly<Record<OuterBiomeId, number>> = { ochre_dunes: 211, primordial_canopy: 223, magnolia_vale: 227, permian_basin: 229, mirror_salt: 233 }

/** Perfil que se repite sin costura: suma de senos de periodo entero en el tile. */
function wave(x: number, a: number, fa: number, b: number, fb: number, p = 0): number {
  return Math.sin((x / W) * TAU * fa + p) * a + Math.sin((x / W) * TAU * fb + p * 2.3) * b
}

// ================================================================= Dunas de Ocre


const STRATA = ['#c96f3b', '#e09a5c', '#b4562c', '#efc083', '#a34a28'] as const

/** Banda de duna: la cara que mira al sol es clara y la de sotavento, oscura; ondas finas encima. */
function duneBand(ctx: Ctx2D, base: number, amp: number, freq: number, phase: number, lit: string, shade: string, ripple: string): void {
  for (let x = 0; x < W; x++) {
    const y = Math.round(base + wave(x, amp, freq, amp * 0.35, freq * 2 + 1, phase))
    const next = base + wave(x + 4, amp, freq, amp * 0.35, freq * 2 + 1, phase)
    const up = next < y
    fill(ctx, x, y, 1, GROUND_Y - y, up ? lit : shade)
    for (let k = 5; k < GROUND_Y - y; k += 6) if ((x + k * 3) % 11 < 7) px(ctx, x, y + k + Math.round(Math.sin((x + k) * 0.18)), ripple)
  }
}

/** Tajo de arenisca con estratos: columna de ancho variable de `top` a `base`. */
function strataColumn(ctx: Ctx2D, cx: number, top: number, base: number, wTop: number, wBase: number, seed: number): void {
  for (let y = top; y <= base; y++) {
    const k = (y - top) / Math.max(1, base - top)
    const w = wTop + (wBase - wTop) * k * k + Math.sin(y * 0.55 + seed) * 1.4
    const c = STRATA[Math.floor((y + seed) / 5) % STRATA.length] ?? STRATA[0]
    fill(ctx, cx - w, y, Math.round(w * 2), 1, c)
    fill(ctx, cx + w * 0.35, y, Math.round(w * 0.65), 1, '#8f3f22')
    if (y % 5 === 0) fill(ctx, cx - w + 1, y, Math.round(w * 1.1), 1, '#f7d6a0')
  }
}

/** Arco natural: dos pilares y un dintel curvo que se adelgaza en el centro. */
function sandArch(ctx: Ctx2D, cx: number, base: number, span: number, h: number, thick: number): void {
  for (let i = 0; i <= 96; i++) {
    const a = Math.PI * (1 + i / 96)
    const t = thick * (1.25 - Math.sin((i / 96) * Math.PI) * 0.45)
    for (let r = 0; r < t; r++) {
      const x = cx + Math.cos(a) * (span + r)
      const y = base + Math.sin(a) * (h + r * 0.8)
      const c = STRATA[Math.floor((y + 400) / 4) % STRATA.length] ?? STRATA[0]
      fill(ctx, x, y, 2, 2, r > t * 0.7 ? '#f3c98d' : Math.cos(a) > 0.2 && r < t * 0.4 ? '#8f3f22' : c)
    }
  }
  // Pies del arco con derrubios.
  for (const s of [-1, 1] as const) {
    const fx = cx + s * (span + thick * 0.55)
    tri(ctx, fx - thick, base + 3, fx, base - 12, fx + thick, base + 3, s < 0 ? '#c96f3b' : '#a34a28')
    oval(ctx, fx + s * thick, base + 1, 5, 3, '#b4562c')
  }
}

function dunesFar(ctx: Ctx2D, r: Rand): void {
  for (let i = 0; i < 5; i++) {
    const x = 40 + i * 98 + r() * 30
    const w = 20 + r() * 24
    const top = 66 + Math.round(r() * 14)
    wrap((ox) => {
      strataColumn(ctx, x + ox, top, 108, w * 0.8, w, i * 7)
      fill(ctx, x + ox - w * 0.8, top, Math.round(w * 1.6), 2, '#f6d29a')
      if (i % 2 === 0) strataColumn(ctx, x + ox + w + 9, top + 14, 108, 4, 8, i * 5)
    })
  }
  wrap((ox) => sandArch(ctx, 246 + ox, 108, 20, 26, 8))
  duneBand(ctx, 101, 4, 3, 0.6, '#efc27c', '#d39a58', '#dcae6a')
  duneBand(ctx, 111, 4, 4, 2.1, '#e6b166', '#c68a48', '#d2994f')
}

/** Nido fosilizado: corona de huevos de piedra medio enterrados. */
function fossilNest(ctx: Ctx2D, x: number, y: number): void {
  ooval(ctx, x, y + 2, 19, 5, '#b98850', y + 5)
  oval(ctx, x, y + 1, 14, 3, '#8a5a30', y + 5)
  for (let i = 0; i < 6; i++) {
    const ex = x - 12 + i * 5
    ooval(ctx, ex, y - 1 - (i % 2), 2, 4, i % 3 === 0 ? '#d8cbb0' : '#eadfc6', y + 2)
    px(ctx, ex - 1, y - 3 - (i % 2), '#ffffff')
    if (i === 3) stroke(ctx, ex, y - 5, ex + 1, y - 1, 1, '#6b4a2a')
  }
}

function dunesMid(ctx: Ctx2D, r: Rand): void {
  wrap((ox) => sandArch(ctx, 118 + ox, TOP + 1, 34, 58, 15))
  // Chimeneas de hadas con sombrero de roca.
  for (const [x, h] of [[232, 48], [252, 34], [432, 56]] as const) wrap((ox) => {
    strataColumn(ctx, x + ox, TOP - h, TOP + 2, 4, 9, x)
    ooval(ctx, x + ox, TOP - h - 2, 9, 4, '#8f3f22')
    oval(ctx, x + ox - 3, TOP - h - 4, 4, 1, '#d98a52')
  })
  // Costillar y cráneo que asoman de la duna.
  wrap((ox) => {
    const x = 330 + ox
    for (let i = 0; i < 6; i++) {
      const h = 22 - Math.abs(2.5 - i) * 4
      ostroke(ctx, x + i * 8, TOP + 2, x + i * 8 + 3, TOP - h * 0.7, 2, '#ece1c8')
      ostroke(ctx, x + i * 8 + 3, TOP - h * 0.7, x + i * 8 + 9, TOP - h, 1, '#ece1c8')
    }
    ostroke(ctx, x - 4, TOP - 2, x + 50, TOP - 4, 2, '#d8cbb0')
  })
  wrap((ox) => fossilNest(ctx, 196 + ox, TOP))
  wrap((ox) => fossilNest(ctx, 402 + ox, TOP + 1))
  // Matas secas.
  for (let i = 0; i < 9; i++) {
    const x = r() * W
    wrap((ox) => {
      for (let k = -3; k <= 3; k++) stroke(ctx, x + ox + k, TOP + 1, x + ox + k * 2.4, TOP - 8 - r() * 3 + Math.abs(k), 1, k % 2 ? '#a8894a' : '#7d6a35')
    })
  }
}

function dunesGround(ctx: Ctx2D, r: Rand): void {
  for (let x = 0; x < W; x++) {
    const y = TOP + Math.round(wave(x, 1, 5, 0.6, 13))
    fill(ctx, x, y, 1, GAME_HEIGHT - y, '#dca45a')
    fill(ctx, x, y, 1, 2, '#f8d99c')
  }
  // Rizos de viento: líneas onduladas de luz y sombra.
  for (let row = 0; row < 4; row++) for (let x = 0; x < W; x++) {
    const y = TOP + 5 + row * 4 + Math.round(wave(x, 1.2, 9 + row * 2, 0.8, 23, row))
    if ((x + row * 17) % 23 > 3) {
      px(ctx, x, y, '#cd9550')
      px(ctx, x, y + 1, '#e8b56c')
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = r() * W
    const y = GROUND_Y + 4 + r() * 9
    wrap((ox) => ooval(ctx, x + ox, Math.round(y), 2 + (i % 2), 1, i % 3 ? '#a86a38' : '#e9dfc8', undefined, '#6e431f'))
  }
  // Amonites medio enterrados.
  for (const x of [86, 300, 447]) {
    ooval(ctx, x, GROUND_Y + 8, 4, 3, '#cdb48a', undefined, '#7a5530')
    px(ctx, x, GROUND_Y + 8, '#7a5530')
    px(ctx, x + 2, GROUND_Y + 7, '#7a5530')
    px(ctx, x - 2, GROUND_Y + 9, '#7a5530')
  }
}

// ================================================================= Dosel Primordial

const FOG = ['#c5dccd', '#a3c5b2', '#7ba78f'] as const

/** Secuoya: fuste colosal con canales de corteza, luz a la izquierda y raíces en contrafuerte. */
function redwood(ctx: Ctx2D, x: number, w: number, base: number, r: Rand): void {
  for (let y = 0; y <= base; y++) {
    const flare = y > base - 26 ? ((y - base + 26) / 26) ** 2 * w * 0.55 : 0
    const hw = w / 2 + flare
    fill(ctx, x - hw, y, Math.round(hw * 2), 1, '#8a4b2e')
    fill(ctx, x - hw, y, Math.round(hw * 0.5), 1, '#a9633c')
    fill(ctx, x + hw * 0.45, y, Math.round(hw * 0.55), 1, '#66331f')
  }
  for (let i = 0; i < Math.round(w / 3); i++) {
    const cx = x - w / 2 + 2 + i * 3
    for (let y = Math.round(r() * 8); y < base - 4; y += 9 + Math.round(r() * 8)) fill(ctx, cx + Math.sin(y * 0.12) * 1.2, y, 1, 6 + Math.round(r() * 5), i % 2 ? '#5a2c1a' : '#c07a4c')
  }
  // Musgo en la base.
  for (let i = 0; i < 6; i++) oval(ctx, x - w * 0.7 + r() * w * 1.4, base - 2 - r() * 7, 4, 2, i % 2 ? '#5d8f3c' : '#7db34f', base + 1)
}

/**
 * Bóveda de hojas: cuelga del borde superior en racimos irregulares (nunca óvalos sueltos en el aire),
 * con tres tonos por profundidad y ramas que entran desde arriba.
 */
function leafRoof(ctx: Ctx2D, r: Rand): void {
  const tones = [['#235a34', 0, 1], ['#38793e', 5, 0.8], ['#5d9d4a', 11, 0.55]] as const
  for (const [c, up, k] of tones) {
    for (let i = 0; i < 46; i++) {
      const x = i * (W / 46) + r() * 8
      const y = 25 + wave(x, 7, 5, 4, 11, 0.7) * k - up + r() * 5
      const rx = 7 + Math.round(r() * 6)
      wrap((ox) => {
        oval(ctx, x + ox, y, rx, 5, c)
        // Puntas de rama con hojas finas que rompen la silueta.
        for (let q = -1; q <= 1; q++) {
          const len = 4 + ((i * 5 + q * 3 + 9) % 6)
          stroke(ctx, x + ox + q * rx * 0.6, y + 3, x + ox + q * rx * 0.8, y + 3 + len * k, 1, c)
          px(ctx, x + ox + q * rx * 0.8 + 1, y + 1 + len * k, c)
        }
      })
    }
  }
  for (let x = 0; x < W; x++) fill(ctx, x, 0, 1, 20, '#2c6a39')
}

function canopyFar(ctx: Ctx2D, r: Rand): void {
  for (let band = 0; band < 3; band++) {
    const c = FOG[band] ?? FOG[0]
    const n = 13 - band * 3
    for (let i = 0; i < n; i++) {
      const x = (i + r() * 0.7) * (W / n)
      const w = 4 + band * 4 + r() * 4
      wrap((ox) => {
        fill(ctx, x + ox - w / 2, 0, Math.round(w), GROUND_Y, c)
        if (band > 0) fill(ctx, x + ox - w / 2 + 1, 0, 2, GROUND_Y, band === 1 ? '#b8d5c3' : '#96bda5')
        for (let k = 0; k < 3; k++) {
          const y = 28 + k * 17 + ((i * 13) % 9)
          const s = k % 2 ? 1 : -1
          stroke(ctx, x + ox, y, x + ox + s * (9 + band * 4), y - 4, 1, c)
          oval(ctx, x + ox + s * (9 + band * 4), y - 4, 6 + band * 2, 2, c)
        }
      })
    }
    // Banco de niebla entre cada fila de troncos.
    ctx.save()
    ctx.globalAlpha = 0.42
    for (let x = 0; x < W; x += 2) {
      const y = 82 + band * 9 + Math.round(wave(x, 4, 2 + band, 2, 5, band))
      fill(ctx, x, y, 2, 12, '#e8f4ea')
    }
    ctx.restore()
  }
  for (let x = 0; x < W; x += 2) {
    const y = 110 + Math.round(wave(x, 2, 6, 1.5, 15))
    fill(ctx, x, y, 2, GROUND_Y - y, '#4f8058')
  }
}

/** Plataforma de observación abrazada al tronco, con barandilla, tirantes y escala de cuerda. */
function platform(ctx: Ctx2D, x: number, y: number, half: number, base: number): void {
  stroke(ctx, x - half + 3, y + 2, x - 6, y + 15, 2, '#6b4526')
  stroke(ctx, x + half - 3, y + 2, x + 6, y + 15, 2, '#6b4526')
  fill(ctx, x - half, y, half * 2, 4, '#b98348')
  fill(ctx, x - half, y, half * 2, 1, '#e0b074')
  for (let k = -half + 5; k < half; k += 6) fill(ctx, x + k, y + 1, 1, 3, '#7a5230')
  for (let k = -half; k <= half; k += half / 2) fill(ctx, x + k - (k > 0 ? 1 : 0), y - 13, 2, 13, '#8a5d34')
  fill(ctx, x - half, y - 13, half * 2, 1, '#c89458')
  fill(ctx, x - half, y - 7, half * 2, 1, '#a87443')
  // Escala.
  const lx = x + half - 7
  fill(ctx, lx, y + 4, 1, base - y - 4, '#caa36a')
  fill(ctx, lx + 5, y + 4, 1, base - y - 4, '#caa36a')
  for (let yy = y + 7; yy < base; yy += 4) fill(ctx, lx, yy, 6, 1, '#e0c08a')
}

function ropeBridge(ctx: Ctx2D, x0: number, x1: number, y: number): void {
  const n = x1 - x0
  for (let i = 0; i <= n; i++) {
    const s = Math.round(Math.sin((i / n) * Math.PI) * 9)
    px(ctx, x0 + i, y - 11 + s, '#caa36a')
    if (i % 4 < 3) fill(ctx, x0 + i, y + s, 1, 2, '#a87443')
    if (i % 12 === 0) fill(ctx, x0 + i, y - 11 + s, 1, 11, '#8f6d40')
  }
}

function canopyMid(ctx: Ctx2D, r: Rand): void {
  wrap((ox) => ropeBridge(ctx, 98 + ox, 256 + ox, 66))
  for (const [x, w] of [[74, 34], [282, 38], [408, 26]] as const) wrap((ox) => redwood(ctx, x + ox, w, TOP + 2, rngOf(x)))
  wrap((ox) => {
    platform(ctx, 74 + ox, 66, 30, TOP + 1)
    platform(ctx, 282 + ox, 66, 32, TOP + 1)
    platform(ctx, 408 + ox, 88, 24, TOP + 1)
    // Cabaña de observación en la plataforma grande y farol.
    fill(ctx, 296 + ox, 50, 15, 16, '#a9713e')
    for (let k = 0; k < 4; k++) fill(ctx, 296 + ox, 53 + k * 4, 15, 1, '#84552d')
    tri(ctx, 292 + ox, 50, 303 + ox, 41, 315 + ox, 50, '#4b8f45')
    fill(ctx, 301 + ox, 55, 5, 6, '#fde68a')
  })
  // Lianas que cuelgan del techo con hojas.
  for (let i = 0; i < 15; i++) {
    const x = 10 + i * 32 + r() * 18
    const len = 34 + r() * 48
    wrap((ox) => {
      for (let y = 18; y < 18 + len; y++) {
        const lx = x + ox + Math.sin(y * 0.09 + i) * 2.5
        px(ctx, lx, y, '#3f7a35')
        if (y % 7 === i % 7) fill(ctx, lx - 2 + (y % 2) * 3, y, 2, 2, '#6fae4a')
      }
    })
  }
  leafRoof(ctx, r)
  // Sotobosque de helechos al pie de los troncos.
  for (let i = 0; i < 12; i++) {
    const x = r() * W
    const h = 9 + r() * 7
    wrap((ox) => {
      for (let k = -3; k <= 3; k++) stroke(ctx, x + ox, TOP + 1, x + ox + k * 4, TOP + 1 - h + Math.abs(k) * 2.4, 1, k % 2 ? '#3f7f3a' : '#69a848')
    })
  }
}

function canopyGround(ctx: Ctx2D, r: Rand): void {
  fill(ctx, 0, TOP, W, GAME_HEIGHT - TOP, '#6b4a2f')
  for (let x = 0; x < W; x++) {
    const y = TOP + Math.round(wave(x, 1, 7, 1, 19))
    fill(ctx, x, y, 1, 4 + (x % 5 === 0 ? 1 : 0), x % 9 < 5 ? '#5f9440' : '#4c8037')
    px(ctx, x, y, '#97c863')
  }
  // Acículas y raíces.
  for (let i = 0; i < 90; i++) px(ctx, Math.round(r() * W), GROUND_Y + 2 + Math.round(r() * 13), i % 3 ? '#8d633e' : '#b47e4b')
  for (let i = 0; i < 5; i++) {
    const x = 40 + i * 92 + r() * 24
    wrap((ox) => {
      ostroke(ctx, x + ox, GROUND_Y + 3, x + ox + 18, GROUND_Y + 7, 2, '#85492c', '#3a1f12')
      ostroke(ctx, x + ox + 18, GROUND_Y + 7, x + ox + 34, GROUND_Y + 5, 1, '#85492c', '#3a1f12')
    })
  }
  for (let i = 0; i < 8; i++) {
    const x = Math.round(r() * W)
    fill(ctx, x, GROUND_Y + 7, 1, 3, '#efe5d0')
    fill(ctx, x - 1, GROUND_Y + 6, 3, 1, i % 2 ? '#d9633f' : '#e8c06a')
  }
}

/** Haces de luz oblicuos que se cuelan entre las copas. */
function lightShafts(ctx: Ctx2D, phase: DayPhase): void {
  ctx.save()
  ctx.fillStyle = phase === 'night' ? '#a5c8ff' : phase === 'dusk' ? '#ffc58a' : '#fffbe0'
  for (let i = 0; i < 6; i++) {
    const x = 20 + i * 82
    const w = 9 + (i % 3) * 6
    ctx.globalAlpha = (phase === 'night' ? 0.07 : phase === 'day' ? 0.2 : 0.15) * (i % 2 ? 0.75 : 1)
    for (const ox of [0, -W]) {
      ctx.beginPath()
      ctx.moveTo(x + ox + 34, 18)
      ctx.lineTo(x + ox + 34 + w, 18)
      ctx.lineTo(x + ox + w * 1.7, TOP + 2)
      ctx.lineTo(x + ox - 6, TOP + 2)
      ctx.closePath()
      ctx.fill()
    }
  }
  ctx.restore()
}

// ================================================================= Valle de las Magnolias

const PETAL = ['#f9a8c9', '#fbcfe0', '#fff1f5', '#e879a8'] as const

/** Flor de magnolia abierta (copa de pétalos con corazón dorado). */
function bloom(ctx: Ctx2D, x: number, y: number, big: boolean): void {
  if (!big) {
    fill(ctx, x - 1, y, 3, 1, PETAL[1])
    px(ctx, x, y - 1, PETAL[2])
    return
  }
  fill(ctx, x - 2, y - 1, 5, 3, PETAL[0])
  fill(ctx, x - 1, y - 2, 3, 4, PETAL[1])
  px(ctx, x - 2, y - 2, PETAL[2])
  px(ctx, x + 2, y - 2, PETAL[2])
  px(ctx, x, y, '#fde047')
}

/** Magnolio: tronco retorcido, ramas abiertas y copa por almohadillas cargada de flores. */
function magnolia(ctx: Ctx2D, x: number, base: number, h: number, r: Rand): void {
  const fork = base - h * 0.42
  ostroke(ctx, x, base + 1, x - 3, base - h * 0.2, 6, '#7b5a56')
  ostroke(ctx, x - 3, base - h * 0.2, x + 1, fork, 5, '#7b5a56')
  const tips: [number, number][] = []
  for (const [dx, dy] of [[-0.46, 0.7], [-0.2, 0.92], [0.14, 0.98], [0.44, 0.74]] as const) {
    const tx = x + dx * h
    const ty = base - dy * h
    ostroke(ctx, x + 1, fork, x + dx * h * 0.55, fork - (fork - ty) * 0.45, 3, '#7b5a56')
    ostroke(ctx, x + dx * h * 0.55, fork - (fork - ty) * 0.45, tx, ty, 2, '#7b5a56')
    tips.push([tx, ty])
  }
  stroke(ctx, x - 2, base, x - 4, base - h * 0.2, 1, '#a88680')
  for (const [tx, ty] of tips) {
    // Copa por ramilletes pequeños: sombra, tono medio y luz, con el borde irregular.
    const n = 9
    for (const [c, k, up] of [['#cf5c90', 1, 0], ['#ef94bb', 0.8, 2], ['#fac4d9', 0.48, 4]] as const) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + tx
        const rr = 0.55 + ((i * 7) % 5) * 0.11
        oval(ctx, tx + Math.cos(a) * h * 0.2 * rr * k - up * 0.4, ty + Math.sin(a) * h * 0.115 * rr * k - up, Math.max(2, Math.round(h * 0.085 * k)), Math.max(2, Math.round(h * 0.06 * k)), c)
      }
      oval(ctx, tx - up * 0.4, ty - up, Math.round(h * 0.16 * k), Math.round(h * 0.09 * k), c)
    }
  }
  for (let i = 0; i < 44; i++) {
    const p = tips[i % tips.length]
    if (!p) continue
    bloom(ctx, Math.round(p[0] + (r() - 0.5) * h * 0.44), Math.round(p[1] + (r() - 0.5) * h * 0.24), i % 3 === 0)
  }
  for (let i = 0; i < 8; i++) fill(ctx, x - h * 0.45 + r() * h * 0.9, base - h * 0.66 - r() * h * 0.2, 2, 1, '#5f9a4e')
}

function magnoliaFar(ctx: Ctx2D, r: Rand): void {
  // Sierra lila con cascadas.
  for (let x = 0; x < W; x++) {
    const y = 74 + Math.round(wave(x, 9, 3, 4, 7, 1.2))
    fill(ctx, x, y, 1, GROUND_Y - y, '#b3a4dc')
    if (y < 72) fill(ctx, x, y, 1, 4, '#d6cbf2')
  }
  for (const x of [104, 262, 424]) {
    const y = 74 + Math.round(wave(x, 9, 3, 4, 7, 1.2))
    fill(ctx, x, y + 3, 4, 108 - y, '#f2fbff')
    fill(ctx, x + 1, y + 3, 1, 108 - y, '#bfe3fb')
    oval(ctx, x + 2, 101, 9, 3, '#eef8ff')
  }
  for (let x = 0; x < W; x++) {
    const y = 97 + Math.round(wave(x, 5, 4, 2, 9, 0.4))
    fill(ctx, x, y, 1, GROUND_Y - y, '#9cc68a')
  }
  // Bosquecillos en flor y manchas de color en la ladera.
  for (let i = 0; i < 24; i++) {
    const x = r() * W
    const y = 97 + Math.round(wave(x, 5, 4, 2, 9, 0.4))
    wrap((ox) => {
      fill(ctx, x + ox, y - 3, 1, 5, '#7b5a56')
      oval(ctx, x + ox, y - 5, 5 + (i % 3), 3, i % 2 ? '#ef9fc0' : '#f7c4d8')
      oval(ctx, x + ox - 1, y - 6, 3, 1, '#fde3ec')
    })
  }
  for (let x = 0; x < W; x++) {
    const y = 109 + Math.round(wave(x, 3, 3, 1.5, 11, 2.6))
    fill(ctx, x, y, 1, GROUND_Y - y, '#79ad66')
    if ((x * 7) % 13 < 5) px(ctx, x, y + 3 + (x % 4), x % 3 ? '#f4a3c6' : '#fef3c7')
  }
}

function magnoliaMid(ctx: Ctx2D, r: Rand): void {
  for (const [x, h] of [[70, 76], [196, 58], [318, 84], [440, 62]] as const) wrap((ox) => magnolia(ctx, x + ox, TOP + 2, h, rngOf(x)))
  // Charca con nenúfares (flores tan antiguas como las magnolias).
  wrap((ox) => {
    const x = 256 + ox
    ooval(ctx, x, TOP, 28, 4, '#7cc4e8', TOP + 3)
    fill(ctx, x - 18, TOP - 2, 14, 1, '#d8f1ff')
    for (const dx of [-12, 2, 15] as const) {
      oval(ctx, x + dx, TOP + 1, 4, 1, '#4f8f4a')
      bloom(ctx, x + dx, TOP - 1, true)
    }
  })
  // Praderas: varas floridas de alturas distintas.
  for (let i = 0; i < 60; i++) {
    const x = Math.round(r() * W)
    const h = 5 + Math.round(r() * 9)
    fill(ctx, x, TOP - h, 1, h + 2, i % 2 ? '#5f9a4e' : '#4a8440')
    if (i % 4 === 0) bloom(ctx, x, TOP - h - 1, true)
    else fill(ctx, x - 1, TOP - h - 1, 3, 2, i % 4 === 1 ? '#fef08a' : i % 4 === 2 ? '#c4b5fd' : '#f9a8c9')
  }
}

function magnoliaGround(ctx: Ctx2D, r: Rand): void {
  fill(ctx, 0, TOP, W, GAME_HEIGHT - TOP, '#8a6146')
  for (let x = 0; x < W; x++) {
    const y = TOP + Math.round(wave(x, 1, 6, 0.8, 17))
    fill(ctx, x, y, 1, 6 + (x % 4 === 0 ? 2 : x % 3), x % 7 < 4 ? '#74b052' : '#63a047')
    px(ctx, x, y, '#b6e07c')
  }
  for (let i = 0; i < 46; i++) {
    const x = Math.round(r() * W)
    const y = GROUND_Y + 1 + Math.round(r() * 13)
    fill(ctx, x, y, 2, 1, PETAL[i % PETAL.length] ?? PETAL[0])
    if (i % 3 === 0) px(ctx, x + 1, y - 1, PETAL[2])
  }
  for (let i = 0; i < 22; i++) px(ctx, Math.round(r() * W), GROUND_Y + 6 + Math.round(r() * 9), '#a87a58')
}

// ================================================================= Cuenca del Pérmico

const RED = ['#a8412b', '#c45a37', '#8a2f24', '#d97b4c', '#e8a878'] as const

function badland(ctx: Ctx2D, x: number, base: number, w: number, h: number): void {
  for (let y = 0; y < h; y++) {
    const k = y / h
    const hw = w * (0.34 + 0.66 * k ** 0.8) + Math.sin(y * 0.8 + x) * 1.2
    const c = RED[Math.floor((y + x) / 4) % RED.length] ?? RED[0]
    fill(ctx, x - hw, base - h + y, Math.round(hw * 2), 1, c)
    fill(ctx, x + hw * 0.4, base - h + y, Math.round(hw * 0.6), 1, '#742619')
  }
  for (let i = 0; i < 4; i++) stroke(ctx, x - w * 0.5 + i * w * 0.3, base - h * 0.5, x - w * 0.6 + i * w * 0.34, base, 1, '#742619')
}

function permianFar(ctx: Ctx2D, r: Rand): void {
  // Volcán escudo en el horizonte.
  wrap((ox) => {
    tri(ctx, 298 + ox, 108, 372 + ox, 62, 380 + ox, 62, '#8b4a52')
    tri(ctx, 372 + ox, 62, 380 + ox, 62, 460 + ox, 108, '#7a3d48')
    tri(ctx, 298 + ox, 108, 380 + ox, 62, 460 + ox, 108, '#7f424c')
    fill(ctx, 370 + ox, 61, 12, 2, '#d98a70')
  })
  for (let i = 0; i < 8; i++) {
    const x = i * 60 + r() * 26
    const w = 18 + r() * 18
    const h = 18 + r() * 24
    wrap((ox) => badland(ctx, x + ox, 109, w, h))
  }
  fill(ctx, 0, 107, W, GROUND_Y - 107, '#b5553a')
  // Lagunas minerales lejanas, en anillos.
  for (let i = 0; i < 5; i++) {
    const x = 46 + i * 97 + r() * 20
    wrap((ox) => {
      oval(ctx, x + ox, 113, 25, 3, '#e9c46a')
      oval(ctx, x + ox, 113, 21, 2, '#5cc9b5')
      fill(ctx, x + ox - 12, 112, 16, 1, '#c6f5e6')
    })
  }
}

/** Licopodio escamoso (Lepidodendron): fuste de rombos y copa en horquilla. */
function scaleTree(ctx: Ctx2D, x: number, base: number, h: number): void {
  ostroke(ctx, x, base, x, base - h * 0.74, 5, '#6d5a3c')
  for (let y = 4; y < h * 0.72; y += 4) {
    px(ctx, x - 1, base - y, '#a48c5c')
    px(ctx, x + 1, base - y - 2, '#a48c5c')
    px(ctx, x + 2, base - y, '#4b3d28')
  }
  for (const s of [-1, 1] as const) {
    ostroke(ctx, x, base - h * 0.74, x + s * h * 0.14, base - h * 0.88, 3, '#6d5a3c')
    for (const q of [-1, 1] as const) {
      const ex = x + s * h * 0.14 + q * h * 0.09
      ostroke(ctx, x + s * h * 0.14, base - h * 0.88, ex, base - h, 2, '#6d5a3c')
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * (1 + k / 6)
        stroke(ctx, ex, base - h, ex + Math.cos(a) * 8, base - h + Math.sin(a) * 7, 1, k % 2 ? '#7f9a3e' : '#5a7a34')
      }
    }
  }
}

/** Helecho arcaico de tronco corto, con frondas arqueadas. */
function seedFern(ctx: Ctx2D, x: number, base: number, h: number): void {
  ostroke(ctx, x, base, x + 1, base - h * 0.5, 3, '#5c4630')
  for (let k = 0; k < 8; k++) {
    const a = Math.PI * (1.05 + k * 0.129)
    const len = h * 0.55
    for (let i = 0; i < len; i++) {
      const t = i / len
      const lx = x + Math.cos(a) * i
      const ly = base - h * 0.5 + Math.sin(a) * i + t * t * h * 0.26
      px(ctx, lx, ly, '#4d6b2c')
      if (i % 2 === 0) fill(ctx, lx, ly + 1, 1, Math.max(1, Math.round((1 - t) * 4)), k % 2 ? '#8aa646' : '#6d8c38')
    }
  }
}

interface Pool { x: number; y: number; rx: number }

function permianMid(ctx: Ctx2D, r: Rand, vents: Pool[]): void {
  for (const [x, h] of [[42, 78], [172, 64], [300, 84], [404, 58]] as const) wrap((ox) => scaleTree(ctx, x + ox, TOP + 1, h))
  for (const [x, h] of [[74, 34], [210, 40], [334, 30], [446, 38]] as const) wrap((ox) => seedFern(ctx, x + ox, TOP + 1, h))
  // Conos de géiser con costra violeta y terrazas de travertino.
  for (const [x, h] of PERMIAN_VENTS) {
    wrap((ox) => {
      for (let k = 0; k < 3; k++) {
        oval(ctx, x + ox, TOP + 1 - k * 2, 25 - k * 5, 3, k % 2 ? '#e8c9d4' : '#cfa0b8', TOP + 3)
        fill(ctx, x + ox - 16 + k * 4, TOP - k * 2 - 1, 18 - k * 4, 1, '#fbeaf0')
      }
      for (let y = 0; y < h; y++) {
        const hw = 4 + (y / h) ** 1.6 * 9
        fill(ctx, x + ox - hw, TOP - h - 2 + y, Math.round(hw * 2), 1, y % 5 < 2 ? '#c792ad' : '#a8708f')
        fill(ctx, x + ox + hw * 0.35, TOP - h - 2 + y, Math.round(hw * 0.65), 1, '#7d4a6b')
      }
      oval(ctx, x + ox, TOP - h - 2, 4, 1, '#4c1d5f')
    })
    vents.push({ x, y: TOP - h - 2, rx: 5 })
  }
  // Tronco petrificado.
  wrap((ox) => {
    ostroke(ctx, 356 + ox, TOP, 384 + ox, TOP - 4, 6, '#9a6a52')
    ooval(ctx, 386 + ox, TOP - 4, 2, 4, '#e8b98a')
    px(ctx, 386 + ox, TOP - 4, '#a8412b')
  })
  for (let i = 0; i < 10; i++) {
    const x = r() * W
    wrap((ox) => ooval(ctx, x + ox, TOP + 1, 4 + (i % 3), 2, i % 2 ? '#8a2f24' : '#c45a37', TOP + 2))
  }
}

function permianGround(ctx: Ctx2D, r: Rand, pools: Pool[]): void {
  fill(ctx, 0, TOP, W, GAME_HEIGHT - TOP, '#b04a30')
  for (let x = 0; x < W; x++) {
    const y = TOP + Math.round(wave(x, 1, 4, 0.8, 15))
    fill(ctx, x, y, 1, 3, '#dd8255')
    px(ctx, x, y, '#f3b184')
  }
  // Costra agrietada.
  for (let i = 0; i < 44; i++) {
    const x = Math.round(r() * W)
    const y = GROUND_Y + 1 + Math.round(r() * 13)
    const dx = 3 + Math.round(r() * 6)
    stroke(ctx, x, y, x + dx, y + (r() < 0.5 ? 2 : -1), 1, '#7a2c1d')
    px(ctx, x + dx, y + 3, '#d06a45')
  }
  // Charcos minerales: borde de azufre y agua turquesa.
  for (let i = 0; i < 4; i++) {
    const x = 60 + i * 118 + r() * 30
    const rx = 15 + Math.round(r() * 10)
    const y = GROUND_Y + 7 + (i % 2) * 3
    pools.push({ x, y, rx })
    wrap((ox) => {
      ooval(ctx, x + ox, y, rx + 3, 3, '#edc75c', undefined, '#7a2c1d')
      oval(ctx, x + ox, y, rx, 2, '#f08c4a')
      oval(ctx, x + ox, y, rx - 3, 1, '#3fb8a8')
      fill(ctx, x + ox - rx * 0.4, y - 1, Math.round(rx * 0.5), 1, '#c9fbef')
    })
  }
}

// ================================================================= Salar Espejo

/** Línea del horizonte: por debajo, la lámina de agua refleja lo de arriba. */
const HORIZON = 104

function saltFar(ctx: Ctx2D, r: Rand): void {
  for (let i = 0; i < 9; i++) {
    const x = i * 54 + r() * 20
    const w = 34 + r() * 26
    const h = 16 + r() * 26
    const c = i % 2 ? '#7f93c9' : '#94a6d8'
    wrap((ox) => {
      tri(ctx, x + ox - w, HORIZON, x + ox, HORIZON - h, x + ox + w, HORIZON, c)
      tri(ctx, x + ox, HORIZON - h, x + ox + w, HORIZON, x + ox + w * 0.2, HORIZON, '#6c7fb6')
      tri(ctx, x + ox - w * 0.26, HORIZON - h * 0.74, x + ox, HORIZON - h, x + ox + w * 0.26, HORIZON - h * 0.74, '#f8fbff')
    })
  }
}

/** Cono de sal amontonada, con granos de luz. */
function saltCone(ctx: Ctx2D, x: number, base: number, w: number, h: number, r: Rand): void {
  otri(ctx, x - w, base, x, base - h, x + w, base, '#f4f8ff')
  tri(ctx, x, base - h, x + w, base, x + w * 0.15, base, '#b9cbe8')
  for (let i = 0; i < h * 0.8; i++) {
    const y = r() * h
    px(ctx, x - (w * y) / h + r() * w * 1.4 * (y / h), base - h + y, r() < 0.5 ? '#ffffff' : '#d5e2f5')
  }
}

/** Racimo de cristales de halita rosados. */
function crystals(ctx: Ctx2D, x: number, base: number, h: number): void {
  for (const [dx, k, w] of [[-9, 0.55, 4], [8, 0.62, 4], [-3, 1, 6], [4, 0.8, 5]] as const) {
    const top = base - h * k
    fill(ctx, x + dx - w / 2 - 1, top - 1, w + 2, Math.round(h * k) + 2, '#3b3f66')
    fill(ctx, x + dx - w / 2, top, w, Math.round(h * k) + 1, '#f7c6d9')
    fill(ctx, x + dx - w / 2, top, Math.max(1, Math.round(w * 0.35)), Math.round(h * k), '#fff0f6')
    fill(ctx, x + dx + w / 2 - 1, top, 1, Math.round(h * k), '#c98bb0')
    tri(ctx, x + dx - w / 2, top, x + dx, top - 4, x + dx + w / 2, top, '#ffe3ee')
  }
}

function saltMid(ctx: Ctx2D, r: Rand): void {
  const base = HORIZON + 6
  // Islote de roca con araucarias, en medio del salar.
  wrap((ox) => {
    const x = 300 + ox
    ooval(ctx, x, base, 52, 11, '#8c7a78', base)
    oval(ctx, x - 8, base - 2, 34, 7, '#ab9892', base)
    for (const [dx, h] of [[-26, 38], [-6, 52], [18, 44], [34, 26]] as const) {
      const b0 = base - 8 + Math.abs(dx) * 0.12
      fill(ctx, x + dx, b0 - h, 2, h, '#6b4f3f')
      for (let k = 0; k < 5; k++) {
        const y = b0 - h + k * (h * 0.13)
        const s = 5 + k * 1.8
        stroke(ctx, x + dx - s, y - 2, x + dx, y, 2, '#2f6b52')
        stroke(ctx, x + dx + s, y - 2, x + dx, y, 2, '#25573f')
      }
    }
  })
  for (const [x, w, h] of [[56, 24, 30], [92, 15, 19], [176, 28, 36], [420, 20, 25], [452, 12, 15]] as const) wrap((ox) => saltCone(ctx, x + ox, base, w, h, rngOf(x)))
  for (const [x, h] of [[130, 24], [226, 32], [386, 27]] as const) wrap((ox) => crystals(ctx, x + ox, base, h))
  for (let i = 0; i < 8; i++) {
    const x = r() * W
    wrap((ox) => oval(ctx, x + ox, base, 5, 2, '#eef4ff', base))
  }
}

function saltGround(ctx: Ctx2D, phase: DayPhase, r: Rand): void {
  // La lámina toma el color del cielo invertido: claro junto al horizonte y más hondo a los pies.
  const [top, bottom] = SKY.mirror_salt[phase]
  const g = ctx.createLinearGradient(0, TOP, 0, GAME_HEIGHT)
  g.addColorStop(0, bottom)
  g.addColorStop(1, top)
  ctx.fillStyle = g
  ctx.fillRect(0, TOP, W, GAME_HEIGHT - TOP)
  const crust = phase === 'night' ? '#6f7fc0' : phase === 'dusk' ? '#ffd9c4' : '#ffffff'
  const seam = phase === 'night' ? '#3a4688' : phase === 'dusk' ? '#c98ba0' : '#a9c6e6'
  // Polígonos de sal en perspectiva: más anchos cuanto más cerca.
  const rows = [TOP + 2, TOP + 6, TOP + 11, TOP + 18] as const
  for (let k = 0; k < 3; k++) {
    const y0 = rows[k] ?? TOP
    const y1 = rows[k + 1] ?? GAME_HEIGHT
    const step = [30, 40, 60][k] ?? 40
    for (let x = 0; x < W; x++) {
      const y = y0 + (Math.floor(x / (step / 2)) % 2 ? 1 : 0)
      if ((x * 5 + k) % 17 > 2) px(ctx, x, y, crust)
      px(ctx, x, y + 1, seam)
    }
    for (let x = (k * step) / 3; x < W; x += step) {
      stroke(ctx, x, y0 + 1, x + (k % 2 ? 3 : -3), y1, 1, crust)
      stroke(ctx, x + 1, y0 + 2, x + (k % 2 ? 4 : -2), y1, 1, seam)
    }
  }
  for (let i = 0; i < 40; i++) px(ctx, Math.round(r() * W), TOP + 2 + Math.round(r() * 17), i % 4 ? crust : seam)
  fill(ctx, 0, TOP, W, 1, crust)
}

/** Copia invertida y atenuada de lo que hay por encima de `y`, con cortes de brillo del agua. */
function mirrorBelow(c: HTMLCanvasElement, y: number, depth: number, alpha: number): void {
  const copy = createCanvas(W, y)
  ctx2d(copy).drawImage(c, 0, 0)
  const ctx = ctx2d(c)
  ctx.save()
  ctx.globalAlpha = alpha
  for (let k = 0; k < depth; k++) {
    const sy = y - 1 - Math.round(k * 1.5)
    if (sy < 0) break
    // Cada tres filas, un desplazamiento de 1 px: el agua tiembla.
    const dx = k % 3 === 2 ? 1 : 0
    ctx.drawImage(copy, 0, sy, W, 1, dx, y + k, W, 1)
    if (dx) ctx.drawImage(copy, W - 1, sy, 1, 1, 0, y + k, 1, 1)
  }
  ctx.restore()
}

// ================================================================= primer plano

/** Matas bajas (≤ 14 px) y con huecos amplios: van por delante del equipo. */
function drawNear(ctx: Ctx2D, place: OuterBiomeId, r: Rand): void {
  const b = GAME_HEIGHT + 1
  for (let i = 0; i < 5; i++) {
    const x = 30 + i * 96 + r() * 40
    const s = 0.8 + r() * 0.5
    wrap((ox) => {
      const cx = x + ox
      switch (place) {
        case 'ochre_dunes':
          ooval(ctx, cx + 9, b - 2, 6, 3, '#7a4320')
          for (const dx of [-7, -4, -1, 2] as const) stroke(ctx, cx + dx, b, cx + dx * 2.1, b - 12 * s, 1, dx % 2 ? '#6a5426' : '#8a7034')
          break
        case 'primordial_canopy':
          for (const dx of [-9, -4, 1, 6] as const) otri(ctx, cx + dx, b, cx + dx * 1.7, b - 12 * s, cx + dx + 3, b, '#173d22')
          fill(ctx, cx + 11, b - 6, 1, 6, '#d9ceb4')
          fill(ctx, cx + 9, b - 7, 5, 2, '#a8452c')
          break
        case 'magnolia_vale':
          for (const [dx, h] of [[-8, 9], [-2, 13], [5, 10], [10, 7]] as const) {
            fill(ctx, cx + dx, Math.round(b - h * s), 1, 14, '#2f5a2a')
            bloom(ctx, Math.round(cx + dx), Math.round(b - h * s), true)
          }
          break
        case 'permian_basin':
          for (const dx of [-9, -5, -1, 3, 7] as const) {
            stroke(ctx, cx, b, cx + dx * 1.5, b - (13 - Math.abs(dx)) * s, 1, '#3a4a1c')
            px(ctx, cx + dx * 1.5, b - (13 - Math.abs(dx)) * s, '#7f9a3e')
          }
          ooval(ctx, cx + 14, b - 2, 5, 3, '#4c1b16')
          break
        case 'mirror_salt':
          for (const [dx, h] of [[-5, 7], [0, 12], [5, 8]] as const) {
            otri(ctx, cx + dx - 2, b, cx + dx, b - h * s, cx + dx + 2, b, '#dfa3c0')
            fill(ctx, cx + dx - 1, Math.round(b - h * s * 0.6), 1, 5, '#ffe9f2')
          }
          break
      }
    })
  }
}

// ================================================================= cielo

const STARS = ['#ffffff', '#fef9c3', '#bfdbfe', '#fbcfe8'] as const

function drawSky(ctx: Ctx2D, place: OuterBiomeId, phase: DayPhase, r: Rand): void {
  const [top, bottom] = SKY[place][phase]
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
  g.addColorStop(0, top)
  g.addColorStop(0.86, bottom)
  g.addColorStop(1, bottom)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, GROUND_Y)
  if (phase === 'night') {
    const clear = place === 'ochre_dunes' || place === 'mirror_salt'
    if (clear) {
      // Vía Láctea: banda diagonal de polvo de estrellas que envuelve el tile.
      ctx.save()
      for (let i = 0; i < 900; i++) {
        const x = r() * W
        const mid = 62 + Math.sin((x / W) * TAU) * 17
        const y = mid + (r() + r() + r() - 1.5) * 15
        ctx.globalAlpha = 0.1 + r() * 0.28
        fill(ctx, x, y, 1 + (i % 5 === 0 ? 1 : 0), 1, i % 7 === 0 ? '#f0abfc' : i % 3 === 0 ? '#a5b4fc' : '#e0e7ff')
      }
      ctx.restore()
    }
    const n = clear ? 130 : 38
    for (let i = 0; i < n; i++) {
      const x = Math.round(r() * W)
      const y = 22 + Math.round(r() * 78)
      px(ctx, x, y, STARS[i % STARS.length] ?? STARS[0])
      if (clear && i % 16 === 0) {
        ctx.save()
        ctx.globalAlpha = 0.45
        fill(ctx, x - 1, y, 3, 1, '#ffffff')
        fill(ctx, x, y - 1, 1, 3, '#ffffff')
        ctx.restore()
      }
    }
    return
  }
  if (place === 'primordial_canopy') return
  // Nubes largas: finas en el desierto, algodonosas en el valle y el salar.
  const puffy = place === 'magnolia_vale' || place === 'mirror_salt'
  const c = phase === 'dusk' ? '#ffb98a' : phase === 'dawn' ? '#fff0e6' : '#ffffff'
  ctx.save()
  for (let i = 0; i < 4; i++) {
    const x = 50 + i * 120 + r() * 50
    const y = 36 + r() * 22
    ctx.globalAlpha = puffy ? 0.85 : 0.5
    wrap((ox) => {
      oval(ctx, x + ox, y, puffy ? 19 : 30, puffy ? 3 : 1, c)
      if (puffy) {
        oval(ctx, x + ox + 7, y - 3, 9, 4, c)
        oval(ctx, x + ox - 6, y - 2, 6, 3, c)
      } else oval(ctx, x + ox + 16, y + 4, 18, 1, c)
    })
  }
  ctx.restore()
}

// ================================================================= horneado

/** Conos de géiser del Pérmico en el plano medio: [x, alto]. El vapor animado sale de aquí. */
export const PERMIAN_VENTS: ReadonlyArray<readonly [number, number]> = [[122, 20], [256, 27]]

export function bakeOuter(place: OuterBiomeId, phase: DayPhase): SceneTiles {
  const seed = SEED[place]
  const far = createCanvas(W, GAME_HEIGHT)
  const fctx = ctx2d(far)
  drawSky(fctx, place, phase, rngOf(seed + 5))
  const hills = createCanvas(W, GAME_HEIGHT)
  const h = ctx2d(hills)
  const fr = rngOf(seed)
  if (place === 'ochre_dunes') dunesFar(h, fr)
  else if (place === 'primordial_canopy') canopyFar(h, fr)
  else if (place === 'magnolia_vale') magnoliaFar(h, fr)
  else if (place === 'permian_basin') permianFar(h, fr)
  else saltFar(h, fr)
  toonPass(hills, 'far')
  tint(hills, phase, place === 'primordial_canopy' && phase === 'night' ? 1.5 : 1)
  fctx.drawImage(hills, 0, 0)
  if (place === 'mirror_salt') {
    mirrorBelow(far, HORIZON, GROUND_Y - HORIZON, 0.82)
    fill(fctx, 0, HORIZON, W, 1, phase === 'night' ? '#93a4e8' : '#ffffff')
  }
  if (place === 'primordial_canopy') lightShafts(fctx, phase)
  fadeTop(far)

  const mid = createCanvas(W, GAME_HEIGHT)
  const m = ctx2d(mid)
  const mr = rngOf(seed + 1)
  const vents: Pool[] = []
  if (place === 'ochre_dunes') dunesMid(m, mr)
  else if (place === 'primordial_canopy') canopyMid(m, mr)
  else if (place === 'magnolia_vale') magnoliaMid(m, mr)
  else if (place === 'permian_basin') permianMid(m, mr, vents)
  else saltMid(m, mr)
  if (place === 'mirror_salt') {
    // El contorno se pasa antes de reflejar para que la imagen invertida también lo lleve.
    const above = createCanvas(W, GAME_HEIGHT)
    ctx2d(above).drawImage(mid, 0, 0)
    toonPass(above, 'mid')
    m.clearRect(0, 0, W, GAME_HEIGHT)
    m.drawImage(above, 0, 0, W, HORIZON + 7, 0, 0, W, HORIZON + 7)
    tint(mid, phase)
    mirrorBelow(mid, HORIZON + 7, TOP - HORIZON - 6, 0.5)
  } else {
    toonPass(mid, 'mid')
    tint(mid, phase)
  }
  if (place === 'primordial_canopy') {
    // Neblina en altura entre los fustes, farol de la cabaña y haces de luz delante de los troncos.
    const lamp = phase === 'night' || phase === 'dusk'
    if (lamp) wrap((ox) => {
      fill(m, 301 + ox, 55, 5, 6, '#fde68a')
      halo(m, 303 + ox, 58, 11, 9, '#fbbf24', 0.6)
    })
    m.save()
    m.globalCompositeOperation = 'source-atop'
    lightShafts(m, phase)
    m.restore()
  }
  if (place === 'permian_basin') for (const v of vents) wrap((ox) => halo(m, v.x + ox, v.y, 9, 5, '#c084fc', phase === 'night' ? 0.8 : 0.4))
  fadeTop(mid)

  const ground = createCanvas(W, GAME_HEIGHT)
  const g = ctx2d(ground)
  const gr = rngOf(seed + 2)
  const pools: Pool[] = []
  if (place === 'ochre_dunes') dunesGround(g, gr)
  else if (place === 'primordial_canopy') canopyGround(g, gr)
  else if (place === 'magnolia_vale') magnoliaGround(g, gr)
  else if (place === 'permian_basin') permianGround(g, gr, pools)
  else saltGround(g, phase, gr)
  if (place !== 'mirror_salt') {
    toonPass(ground, 'mid')
    tint(ground, phase)
  }
  if (phase === 'night') for (const p of pools) wrap((ox) => halo(g, p.x + ox, p.y, p.rx, 3, '#5eead4', 0.5))

  const near = createCanvas(W, GAME_HEIGHT)
  drawNear(ctx2d(near), place, rngOf(seed + 3))
  tint(near, phase === 'day' ? 'dusk' : phase, phase === 'day' ? 0.5 : 1)
  return { far, mid, ground, near }
}
