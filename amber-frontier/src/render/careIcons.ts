import { type GestureId } from '../game/park/Care'
import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './sprites/hdDraw'
import { px, type Ctx2D } from './sprites/pixelArt'

/** (L5·33) El gesto de vínculo de cada familia de animales. */
export type CareIconId = `care_${GestureId}`

export const CARE_ICONS: Readonly<Record<CareIconId, (ctx: Ctx2D) => void>> = {
  care_plates: (ctx) => {
    // Cepillo sobre dos placas dorsales.
    otri(ctx, 0, 15, 9, 15, 4, 6, '#d98a4a')
    otri(ctx, 7, 15, 16, 15, 12, 7, '#c8743c')
    tri(ctx, 2, 14, 5, 14, 4, 9, '#f2b878')
    tri(ctx, 9, 14, 12, 14, 12, 10, '#e8a060')
    orect(ctx, 4, 0, 11, 3, '#a8703c')
    fill(ctx, 5, 0, 9, 1, '#d9a566')
    for (let i = 0; i < 5; i++) fill(ctx, 5 + i * 2, 3, 1, 3, '#fff0c4')
  },
  care_horns: (ctx) => {
    // Cuerno reluciente.
    otri(ctx, 1, 15, 10, 15, 13, 1, '#e8dcc0')
    tri(ctx, 3, 14, 6, 14, 12, 4, '#fff8e4')
    stroke(ctx, 3, 12, 10, 12, 1, '#c4ae88')
    stroke(ctx, 6, 9, 11, 9, 1, '#c4ae88')
    fill(ctx, 3, 1, 1, 5, '#fff7cc')
    fill(ctx, 1, 3, 5, 1, '#fff7cc')
    px(ctx, 3, 3, '#ffffff')
  },
  care_browse: (ctx) => {
    // Haz de follaje colgado del gancho.
    fill(ctx, 1, 1, 13, 1, '#e8a02c')
    fill(ctx, 1, 2, 13, 1, '#a8602c')
    fill(ctx, 8, 3, 1, 4, '#e2e8f0')
    ooval(ctx, 5, 11, 4, 3, '#4d8c3f')
    ooval(ctx, 11, 11, 4, 3, '#3f7a3c')
    ooval(ctx, 8, 9, 4, 3, '#6cb14c')
    px(ctx, 7, 8, '#c4e890')
    px(ctx, 5, 10, '#a4d46c')
    px(ctx, 11, 10, '#8cc45c')
    px(ctx, 8, 14, '#6cb14c')
  },
  care_scratch: (ctx) => {
    // Rascador: mano de madera de mango largo.
    ostroke(ctx, 2, 14, 9, 7, 2, '#b07a48')
    orect(ctx, 8, 3, 5, 5, '#d9a566')
    fill(ctx, 8, 3, 5, 1, '#f4cf94')
    for (let i = 0; i < 3; i++) stroke(ctx, 8 + i * 2, 3, 9 + i * 2, 0, 1, '#f0dcb4')
    stroke(ctx, 1, 6, 4, 3, 1, '#fff7cc')
    stroke(ctx, 11, 13, 14, 10, 1, '#fff7cc')
  },
  care_target: (ctx) => {
    // Diana de adiestramiento.
    ostroke(ctx, 2, 14, 8, 8, 2, '#c89058')
    ooval(ctx, 11, 5, 4, 4, '#d8433c')
    fill(ctx, 7, 5, 8, 1, '#ffffff')
    px(ctx, 9, 3, '#ffc0a0')
    px(ctx, 10, 2, '#ffe4d4')
  },
  care_mud: (ctx) => {
    // Cubo de barro tibio.
    ctx.globalAlpha = 0.7
    fill(ctx, 5, 0, 1, 3, '#fff4e4')
    fill(ctx, 9, 1, 1, 3, '#fff4e4')
    ctx.globalAlpha = 1
    orect(ctx, 3, 8, 10, 7, '#93a0ad')
    fill(ctx, 4, 8, 2, 6, '#d6e0e8')
    fill(ctx, 3, 11, 10, 1, '#65727f')
    ooval(ctx, 8, 7, 6, 2, '#7a5034')
    oval(ctx, 7, 6, 3, 1, '#b08058')
  },
  care_perch: (ctx) => {
    // Percha forrada de cuerda con sus cascabeles.
    ostroke(ctx, 8, 15, 8, 7, 1, '#b07a48')
    orect(ctx, 1, 4, 14, 3, '#dcc08c')
    for (let i = 0; i < 6; i++) px(ctx, 2 + i * 2, 5, '#a88858')
    fill(ctx, 1, 4, 14, 1, '#fff0c8')
    ooval(ctx, 3, 10, 1.6, 1.6, '#f5b83c')
    ooval(ctx, 13, 10, 1.6, 1.6, '#f5b83c')
  },
  care_barnacles: (ctx) => {
    // Rasqueta y dos percebes.
    ostroke(ctx, 14, 1, 10, 5, 2, '#d8433c')
    otri(ctx, 6, 5, 11, 9, 5, 10, '#c8d4de')
    otri(ctx, 0, 15, 6, 15, 3, 10, '#e9dcc4')
    otri(ctx, 7, 15, 13, 15, 10, 11, '#d8c4a4')
    fill(ctx, 3, 10, 1, 2, '#5d5668')
    fill(ctx, 10, 11, 1, 2, '#5d5668')
    px(ctx, 2, 13, '#fffaf0')
    px(ctx, 9, 14, '#fffaf0')
  },
  care_cub: (ctx) => {
    // Cepillo suave con un corazoncito.
    ostroke(ctx, 2, 14, 7, 9, 2, '#b07a48')
    orect(ctx, 6, 5, 6, 4, '#d9a566')
    for (let i = 0; i < 3; i++) fill(ctx, 7 + i * 2, 9, 1, 3, '#fff0c4')
    fill(ctx, 11, 1, 2, 2, '#f0506a')
    fill(ctx, 14, 1, 2, 2, '#f0506a')
    fill(ctx, 11, 3, 5, 1, '#f0506a')
    fill(ctx, 12, 4, 3, 1, '#d8344e')
    px(ctx, 13, 5, '#d8344e')
    px(ctx, 11, 1, '#ffb0bc')
  },
}

export const isCareIcon = (id: string): id is CareIconId => id in CARE_ICONS
