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

/**
 * Pergamino del día (520x280): resumen de HOY para exportar con el mismo flujo que la Tarjeta RPG.
 * Tiempo enfocado, Pomodoros, bajas, oro y mejor botín, con la firma de Fray Ondo.
 */
export function renderDayScroll(world: GameWorld, now: number): HTMLCanvasElement {
  const canvas = createCanvas(CARD_WIDTH, CARD_HEIGHT)
  const ctx = ctx2d(canvas)
  const log = world.exp.dayLog
  const today = world.productivity.today
  // Pergamino: papel con rodillos de madera arriba y abajo (bloques de píxel, sin suavizado).
  ctx.fillStyle = '#0f111a'
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)
  ctx.fillStyle = '#f3e3bf'
  ctx.fillRect(30, 18, CARD_WIDTH - 60, CARD_HEIGHT - 36)
  ctx.fillStyle = '#e2cc9c'
  for (let x = 34; x < CARD_WIDTH - 34; x += 12) ctx.fillRect(x, 22 + ((x * 7) % 5), 4, 2)
  ctx.fillRect(30, 18, 4, CARD_HEIGHT - 36)
  ctx.fillRect(CARD_WIDTH - 34, 18, 4, CARD_HEIGHT - 36)
  for (const y of [8, CARD_HEIGHT - 22]) {
    ctx.fillStyle = '#5b3a1e'
    ctx.fillRect(18, y, CARD_WIDTH - 36, 14)
    ctx.fillStyle = '#8a5a2e'
    ctx.fillRect(18, y + 2, CARD_WIDTH - 36, 4)
    ctx.fillStyle = '#facc15'
    ctx.fillRect(12, y + 2, 8, 10)
    ctx.fillRect(CARD_WIDTH - 20, y + 2, 8, 10)
  }
  ctx.textBaseline = 'top'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#5b2a0e'
  ctx.font = `bold 18px ${FONT}`
  ctx.fillText(t('scroll.title'), CARD_WIDTH / 2, 32)
  ctx.font = `11px ${FONT}`
  ctx.fillStyle = '#7c5a3a'
  ctx.fillText(new Date(now).toLocaleDateString(), CARD_WIDTH / 2, 54)
  ctx.textAlign = 'left'

  const focusMin = Math.floor(log.focusSeconds / 60)
  const rows: Array<[string, string, string]> = [
    [t('scroll.focus'), t('scroll.minutes', { h: Math.floor(focusMin / 60), m: focusMin % 60 }), '#1e3a5f'],
    [t('scroll.pomodoros'), formatNumber(today.pomodoros), '#7c2d12'],
    [t('scroll.kills'), formatNumber(today.kills), '#3f3f46'],
    [t('scroll.gold'), formatNumber(log.gold), '#92400e'],
    [t('scroll.bestLoot'), log.bestRarity ? log.bestLoot : t('scroll.none'), log.bestRarity ? RARITIES[log.bestRarity].color : '#57534e'],
  ]
  let y = 80
  for (const [label, value, color] of rows) {
    ctx.font = `12px ${FONT}`
    ctx.fillStyle = '#5b3a1e'
    ctx.fillText(label, 70, y)
    ctx.font = `bold 13px ${FONT}`
    ctx.fillStyle = color
    ctx.textAlign = 'right'
    ctx.fillText(value.slice(0, 30), CARD_WIDTH - 70, y)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#d8c18f'
    ctx.fillRect(70, y + 17, CARD_WIDTH - 140, 1)
    y += 26
  }
  // Firma de Fray Ondo con sello de lacre.
  ctx.font = `italic 12px ${FONT}`
  ctx.fillStyle = '#5b2a0e'
  ctx.textAlign = 'right'
  ctx.fillText(t('scroll.signature'), CARD_WIDTH - 90, CARD_HEIGHT - 50)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#9f1239'
  ctx.fillRect(CARD_WIDTH - 82, CARD_HEIGHT - 58, 18, 18)
  ctx.fillStyle = '#e11d48'
  ctx.fillRect(CARD_WIDTH - 78, CARD_HEIGHT - 54, 10, 10)
  ctx.fillStyle = '#fde68a'
  ctx.fillRect(CARD_WIDTH - 74, CARD_HEIGHT - 50, 2, 2)
  return canvas
}
