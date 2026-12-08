import { t } from '../i18n'
import { CLASSES } from '../game/classes/ClassRegistry'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { itemName, RARITIES } from '../game/items/ItemCatalog'
import { STAT_COUNTERS } from '../game/progression/ProductivityStats'
import type { SpriteLibrary } from './sprites/AssetLoader'
import type { SpriteKey } from '../game/graphics/SpriteManifest'
import { createCanvas, ctx2d } from './sprites/pixelArt'

export const CARD_WIDTH = 520
export const CARD_HEIGHT = 280

const FONT = '"Consolas", "Courier New", monospace'

const HERO_SPRITE: Readonly<Record<string, SpriteKey>> = {
  warrior: 'hero_warrior',
  archer: 'hero_archer',
  mage: 'hero_mage',
}

/**
 * Tarjeta RPG compartible (520x280) con el héroe y las estadísticas de productividad.
 * Es una imagen para exportar: aquí sí lleva fondo propio (no se dibuja sobre el escritorio).
 */
export function renderStatsCard(world: GameWorld, sprites: SpriteLibrary, now: number): HTMLCanvasElement {
  const canvas = createCanvas(CARD_WIDTH, CARD_HEIGHT)
  const ctx = ctx2d(canvas)
  const p = world.progress

  // Marco pixel art.
  ctx.fillStyle = '#0f111a'
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  ctx.fillStyle = '#facc15'
  ctx.fillRect(4, 4, CARD_WIDTH - 8, 2)
  ctx.fillRect(4, CARD_HEIGHT - 6, CARD_WIDTH - 8, 2)
  ctx.fillRect(4, 4, 2, CARD_HEIGHT - 8)
  ctx.fillRect(CARD_WIDTH - 6, 4, 2, CARD_HEIGHT - 8)
  ctx.fillStyle = '#1a1d2e'
  ctx.fillRect(14, 40, 150, 200)

  // Héroe (frame idle 0) a escala entera grande.
  const sheet = sprites[HERO_SPRITE[p.classId] ?? 'hero_warrior']
  const scale = Math.max(1, Math.floor(130 / sheet.frameWidth))
  const dw = sheet.frameWidth * scale
  const dh = sheet.frameHeight * scale
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(sheet.image, 0, 0, sheet.frameWidth, sheet.frameHeight, 14 + (150 - dw) / 2, 40 + 170 - dh, dw, dh)
  ctx.fillStyle = '#4ade80'
  ctx.fillRect(24, 214, 130, 4)

  ctx.textBaseline = 'top'
  ctx.fillStyle = '#fde68a'
  ctx.font = `bold 16px ${FONT}`
  ctx.fillText(`TASKBAR HERO · ${t('card.title')}`, 14, 14)
  ctx.font = `11px ${FONT}`
  ctx.fillStyle = '#9ca3af'
  ctx.textAlign = 'right'
  ctx.fillText(new Date(now).toLocaleDateString('es-ES'), CARD_WIDTH - 14, 17)
  ctx.textAlign = 'left'

  ctx.font = `bold 12px ${FONT}`
  ctx.fillStyle = '#e5e7eb'
  ctx.fillText(`${CLASSES[p.classId].name} ${t('common.lv', { lv: p.level })}`, 22, 222)
  const weapon = p.inventory.equippedByClass[p.classId].weapon
  if (weapon) {
    ctx.font = `10px ${FONT}`
    ctx.fillStyle = RARITIES[weapon.rarity].color
    ctx.fillText(itemName(weapon).slice(0, 22), 22, 238 - 2 + 6)
  }

  // Columna de progreso.
  let y = 44
  const line = (label: string, value: string, color = '#e5e7eb', x = 182): void => {
    ctx.font = `11px ${FONT}`
    ctx.fillStyle = '#9ca3af'
    ctx.fillText(label, x, y)
    ctx.fillStyle = color
    ctx.font = `bold 11px ${FONT}`
    ctx.textAlign = 'right'
    ctx.fillText(value, x + 150, y)
    ctx.textAlign = 'left'
    y += 17
  }
  const header = (text: string, x: number): void => {
    ctx.font = `bold 12px ${FONT}`
    ctx.fillStyle = '#facc15'
    ctx.fillText(text, x, y)
    y += 19
  }

  header(t('card.adventure'), 182)
  line(t('card.expedition'), world.expedition.hudLabel)
  line(t('card.seals'), `${world.expedition.seals}/4`, '#f5d78e')
  line(t('card.ascensions'), String(p.ascension.ascensions), '#c4b5fd')
  line(t('card.streak'), t('card.streakDays', { n: world.streak.state.currentStreak }), '#fb923c')
  line(t('card.gold'), formatNumber(p.gold), '#fbbf24')
  line(t('card.pet'), p.pets.active ? world.pet?.def.name ?? '-' : '-')
  line(t('card.attack'), formatNumber(world.stats.attack))
  line(t('card.maxHp'), formatNumber(world.stats.maxHp))

  const today = world.productivity.today
  const total = world.productivity.total
  y = 44
  header(t('card.todayTotal'), 350)
  for (const k of STAT_COUNTERS) {
    ctx.font = `11px ${FONT}`
    ctx.fillStyle = '#9ca3af'
    ctx.fillText(t(`card.counter.${k}`), 350, y)
    ctx.font = `bold 11px ${FONT}`
    ctx.textAlign = 'right'
    ctx.fillStyle = '#86efac'
    ctx.fillText(formatNumber(today[k]), 470, y)
    ctx.fillStyle = '#e5e7eb'
    ctx.fillText(formatNumber(total[k]), 506, y)
    ctx.textAlign = 'left'
    y += 17
  }

  ctx.font = `10px ${FONT}`
  ctx.fillStyle = '#6b7280'
  ctx.fillText(t('card.privacy'), 182, CARD_HEIGHT - 26)
  return canvas
}
