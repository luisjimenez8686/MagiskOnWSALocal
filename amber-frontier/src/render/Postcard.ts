import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_IDS } from '../game/SpecialistSystem'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import type { BackgroundRenderer } from './backgrounds/BackgroundRenderer'
import { dinoSheets } from './sprites/HdDinosaurs'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import type { BakedSheet } from './sprites/sheet'
import type { SpecialistPaperDollCache } from './sprites/SpecialistPaperDollCache'

/** (F6·47) «Postal del Santuario»: 600x340, la escena del parque a x2 con marco, sello y datos. */
export const POSTCARD_WIDTH = 600
export const POSTCARD_HEIGHT = 340
const SCENE_W = 290
const SCENE_H = 140
const GROUND = 112
const FONT = '"Consolas", "Courier New", monospace'

function frame(ctx: CanvasRenderingContext2D, sheet: BakedSheet, anim: string, cx: number, bottom: number, flip: boolean): void {
  const row = sheet.rows[anim] ?? 0
  const fw = sheet.frameWidth
  const fh = sheet.frameHeight
  const x = Math.round(cx - fw / 2)
  const y = Math.round(bottom - fh)
  if (!flip) {
    ctx.drawImage(sheet.canvas, 0, row * fh, fw, fh, x, y, fw, fh)
    return
  }
  ctx.save()
  ctx.translate(x + fw, y)
  ctx.scale(-1, 1)
  ctx.drawImage(sheet.canvas, 0, row * fh, fw, fh, 0, 0, fw, fh)
  ctx.restore()
}

/** Los dinosaurios más vistosos del parque (máx. 3). */
function stars(w: GameWorld): SpeciesId[] {
  const own = SPECIES_IDS.filter((id) => w.park.enclosure(id) !== undefined)
  own.sort((a, b) => SPECIES[b].appeal - SPECIES[a].appeal)
  return own.slice(0, 3)
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, on: boolean): void {
  ctx.fillStyle = on ? '#fde047' : '#475569'
  ctx.fillRect(x + 3, y, 2, 2)
  ctx.fillRect(x, y + 2, 8, 2)
  ctx.fillRect(x + 1, y + 4, 6, 2)
  ctx.fillRect(x + 1, y + 6, 2, 2)
  ctx.fillRect(x + 5, y + 6, 2, 2)
}

/** Se genera solo al exportar (no por frame). */
export function renderPostcard(w: GameWorld, bg: BackgroundRenderer, dolls: SpecialistPaperDollCache): HTMLCanvasElement {
  const scene = createCanvas(SCENE_W, SCENE_H)
  const sc = ctx2d(scene)
  sc.imageSmoothingEnabled = false
  bg.draw(sc, 'park', w.dayNight.phase, 0, SCENE_W, 'full', 1, w.park.state.level)
  // Dinosaurios al fondo, el equipo delante.
  const list = stars(w)
  list.forEach((id, i) => {
    const rare = (w.park.enclosure(id)?.rare ?? 0) > 0
    const sheet = dinoSheets(id)[rare ? 'rare' : 'normal']
    frame(sc, sheet, 'idle', 120 + i * 70, GROUND + 4, i % 2 === 1)
  })
  SPECIALIST_IDS.forEach((id, i) => {
    const sheet = dolls.sheetFor(id, w.team.member(id), w.wardrobe[id])
    frame(sc, sheet, 'cheer', 30 + i * 38, GROUND + 14, false)
  })

  const canvas = createCanvas(POSTCARD_WIDTH, POSTCARD_HEIGHT)
  const ctx = ctx2d(canvas)
  ctx.imageSmoothingEnabled = false
  // Papel y marco.
  ctx.fillStyle = '#f5ecd7'
  ctx.fillRect(0, 0, POSTCARD_WIDTH, POSTCARD_HEIGHT)
  ctx.fillStyle = '#d9c7a1'
  for (let y = 0; y < POSTCARD_HEIGHT; y += 4) ctx.fillRect(0, y, POSTCARD_WIDTH, 1)
  // Escena a x2 (se recorta la franja superior de cielo vacío).
  ctx.drawImage(scene, 0, 10, SCENE_W, SCENE_H - 10, 10, 12, SCENE_W * 2, (SCENE_H - 10) * 2)
  ctx.strokeStyle = '#f59e0b'
  ctx.lineWidth = 2
  ctx.strokeRect(10, 12, SCENE_W * 2, (SCENE_H - 10) * 2)

  // Sello (nivel del santuario).
  ctx.fillStyle = '#fef3c7'
  ctx.fillRect(POSTCARD_WIDTH - 82, 20, 60, 64)
  ctx.strokeStyle = '#b45309'
  ctx.setLineDash([3, 3])
  ctx.strokeRect(POSTCARD_WIDTH - 78, 24, 52, 56)
  ctx.setLineDash([])
  ctx.fillStyle = '#b45309'
  ctx.font = `bold 22px ${FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(String(w.park.state.level), POSTCARD_WIDTH - 52, 60)
  ctx.font = `9px ${FONT}`
  ctx.fillText(t('postcard.level'), POSTCARD_WIDTH - 52, 74)
  ctx.textAlign = 'left'

  // Pie: título, datos y estrellas.
  ctx.fillStyle = '#7c2d12'
  ctx.font = `bold 18px ${FONT}`
  ctx.fillText(t('postcard.title'), 16, 298)
  ctx.fillStyle = '#44403c'
  ctx.font = `11px ${FONT}`
  const species = w.park.speciesCount
  ctx.fillText(t('postcard.stats', { species, photos: formatNumber(w.album.state.totalPhotos), funds: formatNumber(w.totalFunds) }), 16, 316)
  ctx.fillText(t('postcard.date', { date: new Date().toLocaleDateString(LOCALE_INFO[getLocale()].htmlLang) }), 16, 331)
  const three = w.album.threeStarCount
  ctx.fillText(t('postcard.stars', { n: three }), POSTCARD_WIDTH - 210, 316)
  for (let i = 0; i < 3; i++) star(ctx, POSTCARD_WIDTH - 210 + i * 12, 322, three > i * 5)
  return canvas
}
