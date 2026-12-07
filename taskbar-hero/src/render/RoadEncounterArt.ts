import { toonPass } from './backgrounds/toonPass'
import { fill, ooval, orect, ostroke, otri, oval, stroke } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import type { RoadKind } from '../game/world/WorldEventSystem'

/**
 * Arte de los Encuentros de Camino al estilo «Dragón Carmesí»: cada parte con su contorno
 * (hdDraw) y pasada toon al hornear. Se hornea UNA vez (2 fotogramas por encuentro) y se dibuja
 * a x2; por frame solo hay drawImage.
 */
export const ROAD_ART: Readonly<Record<RoadKind, { w: number; h: number }>> = {
  altar: { w: 18, h: 22 },
  bard: { w: 16, h: 24 },
  caravan: { w: 40, h: 22 },
}
export const ORB_ART = 7

type Ctx = CanvasRenderingContext2D

function altar(ctx: Ctx, f: number): void {
  // Peana de piedra escalonada.
  orect(ctx, 2, 18, 14, 3, '#78716c')
  fill(ctx, 2, 18, 14, 1, '#a8a29e')
  orect(ctx, 4, 9, 10, 9, '#a8a29e')
  fill(ctx, 4, 9, 10, 1, '#d6d3d1')
  fill(ctx, 12, 10, 2, 8, '#78716c')
  // Losa superior con cresta dorada.
  orect(ctx, 3, 6, 12, 3, '#d6d3d1')
  otri(ctx, 6, 6, 12, 6, 9, 2, '#eab308')
  fill(ctx, 8, 4, 2, 1, '#fde68a')
  // Runa del Reino que late (fotograma 1 más brillante).
  const glow = f === 0 ? '#60a5fa' : '#bfdbfe'
  fill(ctx, 8, 11, 2, 5, glow)
  fill(ctx, 7, 12, 4, 1, glow)
  fill(ctx, 7, 14, 4, 1, f === 0 ? '#3b82f6' : '#93c5fd')
  // Musgo y velas.
  fill(ctx, 4, 17, 3, 1, '#4d7c0f')
  orect(ctx, 1, 14, 1, 4, '#fef3c7')
  orect(ctx, 16, 14, 1, 4, '#fef3c7')
  fill(ctx, 1, 12 + f, 1, 1, '#fb923c')
  fill(ctx, 16, 13 - f, 1, 1, '#fb923c')
}

function bard(ctx: Ctx, f: number): void {
  // Piernas y botas.
  ostroke(ctx, 6, 17, 6, 22, 2, '#4338ca')
  ostroke(ctx, 10, 17, 10, 22, 2, '#4338ca')
  fill(ctx, 5, 22, 3, 1, '#78350f')
  fill(ctx, 9, 22, 3, 1, '#78350f')
  // Jubón a cuadros.
  orect(ctx, 4, 10, 8, 8, '#b91c1c')
  fill(ctx, 4, 10, 4, 4, '#facc15')
  fill(ctx, 8, 14, 4, 4, '#facc15')
  fill(ctx, 4, 17, 8, 1, '#7f1d1d')
  // Cabeza con mejillas y ojo con brillo.
  ooval(ctx, 8, 7, 3, 3, '#fcd7b6')
  fill(ctx, 9, 7, 1, 1, '#1f2937')
  fill(ctx, 10, 8, 1, 1, '#fca5a5')
  // Sombrero con pluma.
  orect(ctx, 4, 3, 8, 2, '#166534')
  fill(ctx, 6, 2, 4, 1, '#15803d')
  stroke(ctx, 11, 3, 14, 0, 1, '#f8fafc')
  fill(ctx, 13, 1, 1, 1, '#e2e8f0')
  // Laúd: caja de madera y mástil; el brazo rasguea (2 fotogramas).
  ooval(ctx, 10, 15, 3, 2, '#b45309')
  fill(ctx, 10, 15, 1, 1, '#451a03')
  ostroke(ctx, 12, 14, 15, 10, 1, '#78350f')
  ostroke(ctx, 5, 12, f === 0 ? 9 : 10, f === 0 ? 15 : 13, 1, '#fcd7b6')
}

function caravan(ctx: Ctx, f: number): void {
  // Buey.
  ooval(ctx, 32, 14, 5, 3, '#a16207')
  ooval(ctx, 37, 12, 2, 2, '#a16207')
  fill(ctx, 38, 9, 1, 2, '#f5f5f4')
  fill(ctx, 36, 9, 1, 2, '#f5f5f4')
  fill(ctx, 38, 12, 1, 1, '#1f2937')
  ostroke(ctx, 29, 17, 29 - f, 20, 1, '#854d0e')
  ostroke(ctx, 35, 17, 35 + f, 20, 1, '#854d0e')
  // Lanza del carro.
  stroke(ctx, 22, 15, 28, 14, 1, '#78350f')
  // Carro con lona.
  orect(ctx, 3, 12, 20, 4, '#92400e')
  fill(ctx, 3, 12, 20, 1, '#b45309')
  oval(ctx, 13, 11, 10, 7, '#1f1206', 11)
  oval(ctx, 13, 11, 9, 6, '#f5f0dc', 11)
  fill(ctx, 8, 6, 1, 6, '#d6cfb4')
  fill(ctx, 13, 5, 1, 7, '#d6cfb4')
  fill(ctx, 18, 6, 1, 6, '#d6cfb4')
  // Estandarte del Reino.
  stroke(ctx, 4, 3, 4, 11, 1, '#57534e')
  otri(ctx, 5, 3, 9, 4, 5, 6, '#2563eb')
  // Ruedas con radios que giran.
  for (const cx of [7, 19]) {
    ooval(ctx, cx, 17, 3, 3, '#78350f')
    oval(ctx, cx, 17, 1, 1, '#451a03')
    if (f === 0) {
      fill(ctx, cx - 2, 17, 5, 1, '#d6a15c')
      fill(ctx, cx, 15, 1, 5, '#d6a15c')
    } else {
      stroke(ctx, cx - 2, 15, cx + 2, 19, 1, '#d6a15c')
      stroke(ctx, cx + 2, 15, cx - 2, 19, 1, '#d6a15c')
    }
  }
}

const PAINT: Readonly<Record<RoadKind, (ctx: Ctx, f: number) => void>> = { altar, bard, caravan }

/** 2 fotogramas por encuentro, horneados con contorno toon. */
export function generateRoadArt(): Record<RoadKind, HTMLCanvasElement[]> {
  const out = {} as Record<RoadKind, HTMLCanvasElement[]>
  for (const kind of Object.keys(PAINT) as RoadKind[]) {
    const { w, h } = ROAD_ART[kind]
    out[kind] = [0, 1].map((f) => {
      const c = createCanvas(w, h)
      PAINT[kind](ctx2d(c), f)
      toonPass(c, 'mid')
      return c
    })
  }
  return out
}

/** Orbes de elección del Altar: oro y saber (XP). */
export function generateBlessingOrbs(): { gold: HTMLCanvasElement; xp: HTMLCanvasElement } {
  const orb = (base: string, light: string): HTMLCanvasElement => {
    const c = createCanvas(ORB_ART, ORB_ART)
    const ctx = ctx2d(c)
    ooval(ctx, 3, 3, 2, 2, base)
    fill(ctx, 2, 2, 1, 1, light)
    fill(ctx, 3, 2, 1, 1, '#ffffff')
    return c
  }
  return { gold: orb('#eab308', '#fef08a'), xp: orb('#3b82f6', '#bfdbfe') }
}
