import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_IDS } from '../game/SpecialistSystem'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import type { BackgroundRenderer } from './backgrounds/BackgroundRenderer'
import { parkScene } from './backgrounds/biomeKit'
import { dinoPortrait, dinoSheets } from './sprites/HdDinosaurs'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import type { BakedSheet } from './sprites/sheet'
import { CELL_H, CELL_W } from './people/Figure'
import type { SpecialistSheets } from './people/SpecialistSheets'
import { crestArt } from './Crest'
import type { ParkCard } from '../game/ParkVisitCodec'
import { variantSheet } from './sprites/DinoVariants'
import { iconCanvas } from './IconArt'
import type { SceneLight } from './SceneLight'

/** (F6·47) «Postal del Santuario»: 920x340, la escena del parque a x2 con marco, sello y datos. */
export const POSTCARD_WIDTH = 920
export const POSTCARD_HEIGHT = 340
const SCENE_W = 450
const SCENE_H = 140
const GROUND = 112
const CREW_STEP = 35
export const FONT = '"Consolas", "Courier New", monospace'

export function frame(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, sheet: BakedSheet, anim: string, cx: number, bottom: number, flip: boolean): void {
  const row = sheet.rows[anim] ?? 0
  const fw = sheet.frameWidth
  const fh = sheet.frameHeight
  const x = Math.round(cx - fw / 2)
  const y = Math.round(bottom - fh)
  if (!flip) {
    ctx.drawImage(img, 0, row * fh, fw, fh, x, y, fw, fh)
    return
  }
  ctx.save()
  ctx.translate(x + fw, y)
  ctx.scale(-1, 1)
  ctx.drawImage(img, 0, row * fh, fw, fh, 0, 0, fw, fh)
  ctx.restore()
}

/** Las especies más vistosas de un parque (el propio o el visitado) en un medio: tierra, aire o agua. */
function stars(ids: readonly SpeciesId[], medium: 'land' | 'air' | 'water', max: number): SpeciesId[] {
  const own = ids.filter((id) => {
    const { diet } = SPECIES[id]
    return (diet === 'swimmer' ? 'water' : diet === 'flyer' ? 'air' : 'land') === medium
  })
  own.sort((a, b) => SPECIES[b].appeal - SPECIES[a].appeal)
  return own.slice(0, max)
}

/** Recorta un texto a `max` px, con puntos suspensivos si no cabe. */
export function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let s = [...text]
  while (s.length > 1 && ctx.measureText(`${s.join('')}\u2026`).width > max) s = s.slice(0, -1)
  return `${s.join('').trimEnd()}\u2026`
}

/** Se genera solo al exportar (no por frame). `guest` (L5·8): recuerdo de la visita a otra Reserva, con sus animales y su emblema. */
export function renderPostcard(w: GameWorld, bg: BackgroundRenderer, dolls: SpecialistSheets, light: SceneLight, guest: ParkCard | null = null): HTMLCanvasElement {
  const ids = guest ? guest.pens.map((p) => p.species) : SPECIES_IDS.filter((id) => w.park.enclosure(id) !== undefined)
  const level = guest?.level ?? w.park.state.level
  const scene = createCanvas(SCENE_W, SCENE_H)
  const sc = ctx2d(scene)
  sc.imageSmoothingEnabled = false
  // Un santuario solo marino se retrata bajo el agua, con el equipo de buceo; si no, en tierra firme.
  const land = stars(ids, 'land', 2)
  const air = stars(ids, 'air', 1)
  const sea = land.length + air.length === 0 ? stars(ids, 'water', 2) : []
  const wet = sea.length > 0
  bg.draw(sc, wet ? 'coral_lagoon' : 'park', w.dayNight.phase, 0, SCENE_W, 'full', 1, parkScene(level, !guest && w.park.state.clinic))
  const sheetOf = (id: SpeciesId): BakedSheet => {
    const p = guest?.pens.find((q) => q.species === id)
    return p ? variantSheet(id, false, p.morph, false, 0, false, false, p.region) : dinoSheets(id)[(w.park.enclosure(id)?.rare ?? 0) > 0 ? 'rare' : 'normal']
  }
  // El equipo saluda a la izquierda y los animales más vistosos posan a su lado, sin taparse.
  const crewW = SPECIALIST_IDS.length * CREW_STEP + 10
  const posing = wet ? sea : land
  for (const [i, id] of posing.entries()) {
    const sheet = sheetOf(id)
    const half = sheet.frameWidth / 2
    const x = posing.length === 1 ? (crewW + SCENE_W) / 2 : i === 0 ? crewW + half - 6 : SCENE_W - half + 6
    frame(sc, light.of(sheet.canvas), sheet, 'idle', x, GROUND + 6 - (wet ? 44 - i * 30 : i * 6), false)
  }
  for (const id of air) {
    // El volador cruza el cielo por encima del grupo.
    const sheet = sheetOf(id)
    frame(sc, light.of(sheet.canvas), sheet, sheet.rows['fly'] === undefined ? 'idle' : 'fly', crewW * 0.56, 14 + sheet.frameHeight, false)
  }
  SPECIALIST_IDS.forEach((id, i) => {
    dolls.frame()
    const s = dolls.strip(id, w.team.member(id), w.wardrobe[id], wet ? 'dive' : null, 'cheer')
    // Cada uno en un momento distinto del salto.
    const k = [3, 0, 4, 7, 2, 5][i % 6] ?? 0
    sc.drawImage(light.of(s.canvas), k * CELL_W, 0, CELL_W, CELL_H, 26 + i * CREW_STEP - CELL_W / 2, GROUND + 17 - CELL_H, CELL_W, CELL_H)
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

  // Sello dentado con el animal estrella y el nivel del santuario, y el matasellos encima.
  const sx = POSTCARD_WIDTH - 92
  ctx.fillStyle = '#fff8e4'
  ctx.fillRect(sx, 20, 70, 76)
  ctx.fillStyle = '#8a7350'
  for (let k = 0; k < 9; k++) for (const [px, py] of [[sx + 2 + k * 8, 18], [sx + 2 + k * 8, 94], [sx - 2, 22 + k * 8], [sx + 68, 22 + k * 8]] as const) ctx.fillRect(px, py, 4, 4)
  ctx.fillStyle = '#bfe3ea'
  ctx.fillRect(sx + 7, 27, 56, 44)
  ctx.drawImage(dinoPortrait(land[0] ?? sea[0] ?? air[0] ?? 'triceratops', false), sx + 11, 27, 48, 48)
  ctx.strokeStyle = '#b45309'
  ctx.strokeRect(sx + 7, 27, 56, 44)
  ctx.fillStyle = '#7c2d12'
  ctx.textAlign = 'center'
  ctx.font = `bold 11px ${FONT}`
  ctx.fillText(`${t('postcard.level')} ${level}`, sx + 35, 86)
  ctx.textAlign = 'left'
  ctx.globalAlpha = 0.6
  ctx.strokeStyle = '#4a2c5a'
  ctx.lineWidth = 2
  for (const r of [27, 21]) {
    ctx.beginPath()
    ctx.arc(sx - 14, 62, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (let k = 0; k < 4; k++) {
    ctx.beginPath()
    for (let i = 0; i <= 60; i += 3) ctx.lineTo(sx + 14 + i, 46 + k * 11 + Math.sin(i * 0.3) * 3)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  // Pie: emblema de la Reserva (L4·48), título, datos y estrellas.
  const emblem = crestArt(12, guest?.crest)
  ctx.drawImage(emblem, 12, 278, emblem.width * 2, emblem.height * 2)
  ctx.fillStyle = '#7c2d12'
  ctx.font = `bold 18px ${FONT}`
  ctx.fillText(t(guest ? 'postcard.visit' : 'postcard.title'), 78, 298)
  ctx.fillStyle = '#44403c'
  ctx.font = `11px ${FONT}`
  const day = t('postcard.date', { date: new Date().toLocaleDateString(LOCALE_INFO[getLocale()].htmlLang) })
  if (guest) {
    // Los nombres de quienes viven allí y, a la derecha, el emblema de quien fue a verlos.
    ctx.fillText(fit(ctx, t('postcard.met', { names: guest.pens.map((p) => p.nickname || SPECIES[p.species].name).join(', ') }), POSTCARD_WIDTH - 190), 78, 316)
    ctx.fillText(day, 78, 331)
    const own = crestArt(9)
    ctx.drawImage(own, POSTCARD_WIDTH - 60, 286, own.width * 2, own.height * 2)
    return canvas
  }
  const species = w.park.speciesCount
  ctx.fillText(t('postcard.stats', { species, photos: formatNumber(w.album.state.totalPhotos), funds: formatNumber(w.totalFunds) }), 78, 316)
  ctx.fillText(day, 78, 331)
  const three = w.album.threeStarCount
  ctx.fillText(t('postcard.stars', { n: three }), POSTCARD_WIDTH - 210, 316)
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = three > i * 5 ? 1 : 0.25
    ctx.drawImage(iconCanvas('camera'), POSTCARD_WIDTH - 210 + i * 18, 320, 16, 16)
  }
  ctx.globalAlpha = 1
  return canvas
}
