import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './sprites/hdDraw'
import { px, type Ctx2D } from './sprites/pixelArt'

/** Iconos del cielo: el helicóptero, volver a la isla, las cuatro mejoras y los tres materiales. */
export type SkyIconId = 'dome' | 'heli' | 'heli_down' | 'wing' | 'rope' | 'scope' | 'tank' | 'fiber' | 'orchid' | 'skystone'

const O = '#1a1c2c'

function chopper(ctx: Ctx2D, y: number): void {
  fill(ctx, 1, y, 14, 1, '#e2e8f0')
  fill(ctx, 8, y + 1, 1, 2, O)
  ooval(ctx, 9, y + 6, 5, 3, '#e8a33d')
  fill(ctx, 6, y + 4, 6, 1, '#ffd58a')
  oval(ctx, 11, y + 5, 2, 2, '#a5e3f7')
  px(ctx, 12, y + 4, '#f0fdff')
  ostroke(ctx, 1, y + 4, 5, y + 5, 1, '#c97f22')
  orect(ctx, 0, y + 2, 2, 4, '#64748b')
  fill(ctx, 5, y + 11, 9, 1, '#94a3b8')
  px(ctx, 7, y + 10, '#94a3b8')
  px(ctx, 11, y + 10, '#94a3b8')
}

export const SKY_ICONS: Readonly<Record<SkyIconId, (ctx: Ctx2D) => void>> = {
  dome: (ctx) => {
    // Cúpula de cobre abierta, con el telescopio asomando.
    orect(ctx, 3, 9, 10, 6, '#cfc3a8')
    fill(ctx, 3, 9, 10, 1, '#fff3d4')
    fill(ctx, 11, 10, 2, 5, '#9a8f7c')
    ooval(ctx, 8, 9, 6, 6, '#4fae98')
    fill(ctx, 1, 10, 14, 6, '#cfc3a8')
    fill(ctx, 1, 10, 1, 6, '#1a1c2c')
    fill(ctx, 14, 10, 1, 6, '#1a1c2c')
    fill(ctx, 1, 9, 14, 1, '#1a1c2c')
    fill(ctx, 1, 15, 14, 1, '#1a1c2c')
    fill(ctx, 4, 5, 2, 3, '#9be3cf')
    ostroke(ctx, 8, 7, 13, 2, 2, '#f1f5f9')
    fill(ctx, 6, 11, 4, 4, '#2c4a78')
    px(ctx, 9, 13, '#ffd27a')
  },
  heli: (ctx) => {
    chopper(ctx, 1)
    fill(ctx, 1, 14, 14, 2, '#8fbf5a')
    fill(ctx, 1, 14, 14, 1, '#b7e07a')
  },
  heli_down: (ctx) => {
    chopper(ctx, 0)
    tri(ctx, 1, 9, 9, 9, 5, 16, O)
    tri(ctx, 2, 10, 8, 10, 5, 15, '#4ade80')
  },
  wing: (ctx) => {
    // Ala delta con su barra.
    otri(ctx, 0, 9, 15, 8, 9, 2, '#e8553d')
    tri(ctx, 9, 2, 15, 8, 9, 8, '#ffd58a')
    stroke(ctx, 9, 2, 9, 8, 1, O)
    stroke(ctx, 8, 8, 5, 14, 1, '#cbd5e1')
    stroke(ctx, 9, 8, 11, 14, 1, '#cbd5e1')
    fill(ctx, 5, 14, 7, 1, '#f8fafc')
  },
  rope: (ctx) => {
    // Rollo de cuerda con su mosquetón.
    ooval(ctx, 7, 9, 6, 5, '#d8a86a')
    oval(ctx, 7, 9, 4, 3, '#a8713e')
    oval(ctx, 7, 9, 2, 1, O)
    stroke(ctx, 3, 6, 11, 12, 1, '#f3d7a4')
    ostroke(ctx, 11, 6, 14, 2, 1, '#d8a86a')
    ooval(ctx, 13, 3, 2, 2, '#94a3b8')
    px(ctx, 13, 3, O)
  },
  scope: (ctx) => {
    ostroke(ctx, 3, 9, 12, 4, 4, '#b7791f')
    ostroke(ctx, 11, 4, 14, 3, 4, '#f0c060')
    fill(ctx, 14, 1, 1, 5, '#a5e3f7')
    ostroke(ctx, 7, 9, 3, 15, 1, '#94a3b8')
    ostroke(ctx, 8, 9, 12, 15, 1, '#94a3b8')
    ostroke(ctx, 7, 9, 8, 15, 1, '#64748b')
  },
  tank: (ctx) => {
    // Bidón de combustible.
    orect(ctx, 3, 4, 10, 12, '#4d8f5b')
    fill(ctx, 3, 4, 2, 11, '#7cc48a')
    fill(ctx, 3, 8, 10, 1, '#2f6440')
    fill(ctx, 3, 12, 10, 1, '#2f6440')
    orect(ctx, 5, 1, 6, 3, '#4d8f5b')
    fill(ctx, 6, 2, 4, 1, O)
    tri(ctx, 6, 11, 10, 11, 8, 6, '#fbbf24')
    fill(ctx, 7, 10, 2, 1, '#fff7cf')
  },
  fiber: (ctx) => {
    // Un manojo de liana, atado.
    for (const [a, b] of [[3, 2], [6, 5], [10, 9], [13, 14]] as const) ostroke(ctx, a, 1, b, 15, 1, '#8cc152')
    stroke(ctx, 6, 2, 6, 14, 1, '#c9ec93')
    orect(ctx, 3, 7, 10, 3, '#d8a86a')
    fill(ctx, 3, 7, 10, 1, '#f3d7a4')
  },
  orchid: (ctx) => {
    ostroke(ctx, 8, 9, 7, 15, 1, '#65a30d')
    for (const [x, y] of [[8, 3], [4, 6], [12, 6], [5, 10], [11, 10]] as const) ooval(ctx, x, y, 2, 2, '#e879f9')
    for (const [x, y] of [[8, 2], [4, 5], [12, 5]] as const) px(ctx, x, y, '#fbe3ff')
    oval(ctx, 8, 7, 2, 2, '#fde047')
    px(ctx, 8, 8, '#be185d')
  },
  skystone: (ctx) => {
    // Un prisma azul que flota sobre su sombra.
    otri(ctx, 3, 7, 13, 7, 8, 0, '#a5b4fc')
    otri(ctx, 3, 7, 13, 7, 8, 13, '#6366f1')
    tri(ctx, 4, 7, 8, 7, 8, 1, '#e0e7ff')
    tri(ctx, 4, 7, 8, 7, 8, 12, '#818cf8')
    ctx.globalAlpha = 0.4
    oval(ctx, 8, 15, 5, 1, O)
    ctx.globalAlpha = 1
  },
}

export function isSkyIcon(id: string): id is SkyIconId {
  return id in SKY_ICONS
}
