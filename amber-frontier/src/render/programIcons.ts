import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './sprites/hdDraw'
import { px, type Ctx2D } from './sprites/pixelArt'

/** (L5·41–50) Iconos del programa del Parque: comida, guía, garita de fotos, guirnalda y estilos. */
export type ProgramIconId = 'show_meal' | 'show_guide' | 'viewpoint' | 'garland' | 'style'

export const PROGRAM_ICONS: Readonly<Record<ProgramIconId, (ctx: Ctx2D) => void>> = {
  show_meal: (ctx) => {
    // Cubo de comida con dos peces y un haz de hojas.
    ooval(ctx, 5, 5, 3, 1.8, '#7fc0dc')
    otri(ctx, 0, 2, 0, 7, 3, 5, '#5a9cc0')
    px(ctx, 6, 4, '#12203a')
    ooval(ctx, 11, 4, 2, 3, '#5da044')
    ooval(ctx, 13, 6, 2, 2, '#7cc05a')
    px(ctx, 11, 2, '#c4e890')
    orect(ctx, 2, 8, 12, 7, '#a8b4c0')
    fill(ctx, 2, 8, 12, 1, '#dfe7ee')
    fill(ctx, 3, 9, 2, 5, '#d2dce4')
    fill(ctx, 2, 12, 12, 1, '#7a8694')
  },
  show_guide: (ctx) => {
    // Banderín en alto y sombrero de guía.
    ostroke(ctx, 4, 15, 4, 1, 1, '#b07a48')
    otri(ctx, 5, 1, 5, 7, 13, 4, '#f08a3c')
    tri(ctx, 5, 2, 5, 4, 9, 3, '#ffc48a')
    ooval(ctx, 11, 12, 4, 1.6, '#d8b070')
    orect(ctx, 9, 8, 5, 4, '#e8c890')
    fill(ctx, 9, 10, 5, 1, '#8a4a2c')
  },
  viewpoint: (ctx) => {
    // Telón con escudo y foco.
    orect(ctx, 1, 2, 11, 10, '#2f6f8c')
    fill(ctx, 1, 2, 11, 1, '#6fb4cc')
    otri(ctx, 3, 5, 10, 5, 6, 11, '#f5c04a')
    fill(ctx, 4, 5, 5, 2, '#fbe08a')
    ostroke(ctx, 2, 12, 2, 15, 1, '#8a929e')
    ostroke(ctx, 11, 12, 11, 15, 1, '#8a929e')
    ooval(ctx, 13, 5, 2, 2, '#fffbe4')
    stroke(ctx, 13, 7, 13, 14, 1, '#4a5260')
  },
  garland: (ctx) => {
    // Cuerda con banderines.
    stroke(ctx, 0, 2, 8, 5, 1, '#e8dcc0')
    stroke(ctx, 8, 5, 15, 2, 1, '#e8dcc0')
    otri(ctx, 0, 4, 4, 5, 1, 11, '#f0567a')
    otri(ctx, 5, 6, 10, 6, 7, 13, '#f5c04a')
    otri(ctx, 11, 5, 15, 4, 14, 11, '#3fb4c8')
    px(ctx, 1, 5, '#ffb4c4')
    px(ctx, 6, 7, '#fff0b4')
    px(ctx, 13, 6, '#b4f0f8')
  },
  style: (ctx) => {
    // Baranda con farola.
    orect(ctx, 0, 8, 11, 2, '#c8874c')
    fill(ctx, 0, 8, 11, 1, '#f0bc80')
    for (let i = 0; i < 3; i++) orect(ctx, 1 + i * 4, 10, 2, 5, '#a8683a')
    ostroke(ctx, 13, 15, 13, 5, 1, '#5a6472')
    ooval(ctx, 13, 3, 2, 2, '#ffe08a')
    oval(ctx, 13, 3, 1, 1, '#fffbe4')
  },
}

export const isProgramIcon = (id: string): id is ProgramIconId => id in PROGRAM_ICONS
