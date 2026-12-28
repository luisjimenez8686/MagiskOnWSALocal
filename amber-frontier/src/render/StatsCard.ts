import { t } from '../i18n'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_COLOR, SPECIALIST_IDS, specialistName } from '../game/SpecialistSystem'
import { SPECIES_IDS } from '../game/speciesCatalog'
import { shownGear } from '../game/progression/Wardrobe'
import { dinoPortrait } from './sprites/HdDinosaurs'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { specialistPortrait } from './people/sheets'

export const CARD_WIDTH = 520
export const CARD_HEIGHT = 280
const FONT = '"Consolas", "Courier New", monospace'
/** Lo más ancho que se escribe un nombre (px). */
const NAME_W = 74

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

  // Equipo: los seis especialistas ocupan el mismo ancho que la rejilla de especies (18–254).
  ctx.textAlign = 'center'
  SPECIALIST_IDS.forEach((id, i) => {
    const m = world.team.member(id)
    const p = specialistPortrait(id, { ...shownGear(m, world.wardrobe[id]), ...world.wardrobe[id] })
    const x = 18 + i * 40
    ctx.fillStyle = '#24312d'
    ctx.fillRect(x, 56, 36, 54)
    ctx.drawImage(p, 2, 0, 36, 40, x, 58, 36, 40)
    ctx.fillStyle = '#e7e5e4'
    ctx.font = `10px ${FONT}`
    ctx.fillText(t('card.level', { level: m.level }), x + 18, 107, 34)
    // (L5·68) El nombre no cabe bajo un retrato: van en dos filas alternas, unos desde el borde izquierdo del suyo y otros hasta el derecho.
    ctx.font = `bold 9px ${FONT}`
    ctx.fillStyle = SPECIALIST_COLOR[id]
    ctx.textAlign = i % 2 === 0 ? 'left' : 'right'
    ctx.fillText(specialistName(id), i % 2 === 0 ? x : x + 36, i % 2 === 0 ? 121 : 133, NAME_W)
    ctx.textAlign = 'center'
  })
  ctx.textAlign = 'left'

  // Seis especies del parque (el Favorito primero, con insignia dorada y apodo); siluetas si faltan.
  const fav = world.park.state.favorite
  const owned = SPECIES_IDS.filter((id) => world.park.enclosure(id) !== undefined)
  const pick = fav !== null && owned.includes(fav) ? [fav, ...owned.filter((id) => id !== fav)] : owned
  const shown = [...pick, ...SPECIES_IDS.filter((id) => !owned.includes(id))].slice(0, 6)
  shown.forEach((id, i) => {
    const has = world.park.enclosure(id) !== undefined
    const img = dinoPortrait(id, (world.park.enclosure(id)?.rare ?? 0) > 0)
    const x = 18 + (i % 3) * 80
    const y = 144 + Math.floor(i / 3) * 62
    ctx.fillStyle = '#24312d'
    ctx.fillRect(x, y, 76, 56)
    const k = Math.min(1.5, 52 / img.height, 72 / img.width)
    ctx.globalAlpha = has ? 1 : 0.18
    ctx.drawImage(img, x + (76 - img.width * k) / 2, y + 54 - img.height * k, img.width * k, img.height * k)
    ctx.globalAlpha = 1
    if (has && id === fav) {
      ctx.strokeStyle = '#fbbf24'
      ctx.lineWidth = 2
      ctx.strokeRect(x + 1, y + 1, 74, 54)
      ctx.fillStyle = '#fbbf24'
      ctx.font = `bold 10px ${FONT}`
      ctx.fillText(`\u2605 ${world.park.nickname(id) ?? t('card.favorite')}`, x + 4, y + 12)
    }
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
