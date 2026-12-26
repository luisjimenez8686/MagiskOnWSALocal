import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './sprites/hdDraw'
import { px, type Ctx2D } from './sprites/pixelArt'

/** Iconos de la mina: la bocamina, sus cuatro mejoras, el ascensor y las flechas de una galería a otra. */
export type MineIconId = 'relay' | 'seismo' | 'vault' | 'mine' | 'pickaxe' | 'lantern' | 'minecart' | 'timber' | 'lift_up' | 'nav_up' | 'nav_down'

const O = '#1a1c2c'
const ARROW = '#e7d9b0'

export const MINE_ICONS: Readonly<Record<MineIconId, (ctx: Ctx2D) => void>> = {
  relay: (ctx) => {
    // Caseta de relevo con su farol encendido.
    ctx.globalAlpha = 0.3
    oval(ctx, 8, 10, 7, 5, '#fbbf24')
    ctx.globalAlpha = 1
    orect(ctx, 3, 7, 10, 8, '#8a5a34')
    fill(ctx, 3, 9, 10, 1, '#6b4326')
    fill(ctx, 3, 12, 10, 1, '#6b4326')
    otri(ctx, 0, 8, 16, 8, 8, 1, '#c8553a')
    fill(ctx, 3, 7, 10, 1, '#f0a07a')
    orect(ctx, 6, 9, 4, 6, '#fde68a')
    fill(ctx, 7, 10, 2, 5, '#fff7cf')
    px(ctx, 13, 10, '#fbbf24')
    px(ctx, 13, 11, '#ea580c')
  },
  seismo: (ctx) => {
    // Tambor de papel con la aguja y su sacudida.
    orect(ctx, 1, 13, 14, 2, '#7a5236')
    orect(ctx, 2, 3, 9, 9, '#f3ead0')
    fill(ctx, 2, 3, 9, 1, '#fffaf0')
    fill(ctx, 2, 11, 9, 1, '#c9b98e')
    ostroke(ctx, 13, 12, 13, 3, 1, '#94a3b8')
    stroke(ctx, 13, 3, 9, 7, 1, '#475569')
    for (const [x0, y0, x1, y1] of [[2, 7, 4, 7], [4, 7, 5, 4], [5, 4, 6, 10], [6, 10, 7, 5], [7, 5, 8, 8], [8, 8, 9, 7]] as const) stroke(ctx, x0, y0, x1, y1, 1, '#e11d48')
  },
  vault: (ctx) => {
    // Losa partida con cristales detrás.
    orect(ctx, 2, 2, 12, 13, '#6d5a78')
    fill(ctx, 2, 2, 12, 1, '#a48fb4')
    fill(ctx, 2, 14, 12, 1, '#463a52')
    fill(ctx, 6, 3, 4, 11, '#1c1230')
    for (const [x, y, c] of [[7, 8, '#c4a7ff'], [8, 6, '#8fe8ff'], [8, 10, '#ffd27a']] as const) otri(ctx, x - 2, y + 4, x + 2, y + 4, x, y - 2, c)
    px(ctx, 4, 6, '#d9c8e6')
    px(ctx, 11, 9, '#463a52')
  },
  mine: (ctx) => {
    // Castillete con su polea sobre la boca del pozo.
    fill(ctx, 0, 13, 16, 3, '#7a5236')
    fill(ctx, 0, 13, 16, 1, '#8fbf5a')
    orect(ctx, 5, 12, 6, 4, '#0c0a14')
    ostroke(ctx, 2, 13, 6, 4, 2, '#b07a3c')
    ostroke(ctx, 13, 13, 9, 4, 2, '#8a5a2a')
    fill(ctx, 4, 9, 8, 1, O)
    fill(ctx, 4, 8, 8, 1, '#c89048')
    ooval(ctx, 8, 3, 3, 3, '#94a3b8')
    oval(ctx, 8, 3, 1, 1, O)
    fill(ctx, 8, 6, 1, 7, '#e2e8f0')
    px(ctx, 6, 14, '#fbbf24')
    px(ctx, 10, 14, '#a78bfa')
  },
  pickaxe: (ctx) => {
    ostroke(ctx, 3, 14, 11, 5, 2, '#b45309')
    stroke(ctx, 4, 12, 10, 5, 1, '#f0a860')
    ostroke(ctx, 4, 2, 10, 4, 2, '#cbd5e1')
    ostroke(ctx, 11, 4, 14, 10, 2, '#94a3b8')
    px(ctx, 5, 2, '#f8fafc')
    px(ctx, 8, 3, '#f8fafc')
    orect(ctx, 9, 3, 3, 3, '#64748b')
  },
  lantern: (ctx) => {
    // Farol de latón encendido.
    ctx.globalAlpha = 0.35
    oval(ctx, 8, 9, 7, 6, '#fbbf24')
    ctx.globalAlpha = 1
    ostroke(ctx, 6, 3, 10, 3, 1, '#d6a24a')
    orect(ctx, 7, 1, 2, 2, '#d6a24a')
    orect(ctx, 5, 4, 6, 2, '#b7791f')
    orect(ctx, 5, 6, 6, 6, '#fef3c7')
    fill(ctx, 6, 8, 4, 4, '#fbbf24')
    fill(ctx, 7, 7, 2, 4, '#fff7cf')
    fill(ctx, 7, 10, 2, 2, '#ea580c')
    orect(ctx, 4, 12, 8, 2, '#b7791f')
    fill(ctx, 5, 12, 6, 1, '#f0c060')
  },
  minecart: (ctx) => {
    fill(ctx, 0, 14, 16, 1, '#94a3b8')
    fill(ctx, 0, 15, 16, 1, '#7a5236')
    for (const [x, y, c] of [[4, 5, '#8b8078'], [8, 4, '#fbbf24'], [11, 5, '#a78bfa']] as const) ooval(ctx, x, y, 2, 2, c)
    px(ctx, 7, 3, '#fff7cf')
    px(ctx, 10, 4, '#ede9fe')
    otri(ctx, 1, 6, 15, 6, 8, 13, '#64748b')
    fill(ctx, 3, 7, 10, 4, '#64748b')
    fill(ctx, 2, 6, 12, 1, '#cbd5e1')
    fill(ctx, 4, 8, 8, 1, '#475569')
    ooval(ctx, 5, 13, 1, 1, '#cbd5e1')
    ooval(ctx, 11, 13, 1, 1, '#cbd5e1')
  },
  timber: (ctx) => {
    // Dos puntales y la trabanca que aguanta la roca.
    fill(ctx, 0, 0, 16, 3, '#6b625c')
    for (const x of [2, 7, 12]) px(ctx, x, 1, '#8b8078')
    orect(ctx, 2, 5, 3, 11, '#a1652f')
    orect(ctx, 11, 5, 3, 11, '#a1652f')
    fill(ctx, 2, 5, 1, 11, '#cf9152')
    fill(ctx, 11, 5, 1, 11, '#cf9152')
    orect(ctx, 0, 3, 16, 3, '#c0803f')
    fill(ctx, 1, 3, 14, 1, '#e5ad6c')
    px(ctx, 3, 4, O)
    px(ctx, 12, 4, O)
    ostroke(ctx, 5, 9, 7, 6, 1, '#8a5a2a')
    ostroke(ctx, 10, 9, 8, 6, 1, '#8a5a2a')
  },
  lift_up: (ctx) => {
    // La jaula, con la flecha de subir.
    orect(ctx, 1, 4, 8, 11, '#475569')
    fill(ctx, 2, 5, 6, 8, '#0f172a')
    for (const x of [3, 6]) fill(ctx, x, 5, 1, 8, '#94a3b8')
    fill(ctx, 1, 13, 8, 2, '#b07a3c')
    fill(ctx, 4, 0, 2, 4, '#e2e8f0')
    tri(ctx, 9, 8, 13, 2, 17, 8, O)
    tri(ctx, 10, 7, 13, 3, 16, 7, '#4ade80')
    fill(ctx, 11, 7, 4, 7, O)
    fill(ctx, 12, 7, 2, 6, '#4ade80')
    px(ctx, 12, 5, '#dcfce7')
  },
  nav_up: (ctx) => otri(ctx, 3, 11, 13, 11, 8, 4, ARROW),
  nav_down: (ctx) => otri(ctx, 3, 5, 13, 5, 8, 12, ARROW),
}

export function isMineIcon(id: string): id is MineIconId {
  return id in MINE_ICONS
}
