import { t } from '../i18n'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_IDS } from '../game/SpecialistSystem'
import { SPECIES_IDS } from '../game/speciesCatalog'
import { dinoPortrait } from './sprites/HdDinosaurs'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { specialistPortrait } from './sprites/SpecialistPaperDoll'

export const CARD_WIDTH = 520
export const CARD_HEIGHT = 280
const FONT = '"Consolas", "Courier New", monospace'

/**
 * Tarjeta de guarda compartible (520x280): el equipo, el parque y las estadísticas de enfoque.
 * Es una imagen para exportar: aquí sí lleva fondo propio (no se dibuja sobre el escritorio).
 */
export function renderStatsCard(world: GameWorld): HTMLCanvasElement {
  const canvas = createCanvas(CARD_WIDTH, CARD_HEIGHT)
  const ctx = ctx2d(canvas)
  ctx.fillStyle = '#1a2421'
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  ctx.fillStyle = '#f59e0b'
  ctx.fillRect(4, 4, CARD_WIDTH - 8, 2)
  ctx.fillRect(4, CARD_HEIGHT - 6, CARD_WIDTH - 8, 2)
  ctx.fillRect(4, 4, 2, CARD_HEIGHT - 8)
  ctx.fillRect(CARD_WIDTH - 6, 4, 2, CARD_HEIGHT - 8)

  ctx.font = `bold 18px ${FONT}`
  ctx.fillStyle = '#f59e0b'
  ctx.fillText('AMBER FRONTIER', 18, 30)
  ctx.font = `12px ${FONT}`
  ctx.fillStyle = '#a8b5ad'
  ctx.fillText(t('card.subtitle'), 18, 46)

  // Equipo a x3.
  SPECIALIST_IDS.forEach((id, i) => {
    const m = world.team.member(id)
    const p = specialistPortrait(id, { ...m.gear, ...world.wardrobe[id] })
    ctx.fillStyle = '#24312d'
    ctx.fillRect(18 + i * 60, 58, 56, 74)
    ctx.drawImage(p, 0, 0, 32, 32, 22 + i * 60, 60, 48, 48)
    ctx.fillStyle = '#e7e5e4'
    ctx.font = `11px ${FONT}`
    ctx.fillText(t('card.level', { level: m.level }), 24 + i * 60, 126)
  })

  // Especies del parque (silueta si aún no está).
  SPECIES_IDS.forEach((id, i) => {
    const has = world.park.enclosure(id) !== undefined
    const img = dinoPortrait(id, (world.park.enclosure(id)?.rare ?? 0) > 0)
    const x = 18 + (i % 3) * 80
    const y = 144 + Math.floor(i / 3) * 60
    ctx.fillStyle = '#24312d'
    ctx.fillRect(x, y, 76, 54)
    ctx.globalAlpha = has ? 1 : 0.18
    ctx.drawImage(img, x + (76 - img.width * 1.5) / 2, y + 52 - img.height * 1.5, img.width * 1.5, img.height * 1.5)
    ctx.globalAlpha = 1
  })

  const rows: readonly (readonly [string, string])[] = [
    [t('card.rescues'), formatNumber(world.expedition.state.rescues)],
    [t('card.species'), `${world.park.speciesCount}/${SPECIES_IDS.length}`],
    [t('card.hatched'), formatNumber(world.incubator.state.hatched)],
    [t('card.parkLevel'), String(world.park.state.level)],
    [t('card.funds'), formatNumber(Math.floor(world.totalFunds))],
    [t('card.pomodoros'), formatNumber(world.pomodoro.completed)],
    [t('card.focus'), formatNumber(Math.floor(world.incubator.state.focusSeconds / 3600))],
    [t('card.streak'), formatNumber(world.streak.state.current)],
  ]
  ctx.font = `13px ${FONT}`
  rows.forEach(([label, value], i) => {
    const y = 76 + i * 23
    ctx.fillStyle = '#a8b5ad'
    ctx.fillText(label, 270, y)
    ctx.fillStyle = '#fde68a'
    ctx.textAlign = 'right'
    ctx.fillText(value, CARD_WIDTH - 20, y)
    ctx.textAlign = 'left'
  })
  return canvas
}
