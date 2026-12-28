import { STRIP } from '../game/config'
import type { SafariShot } from '../game/SafariStrip'
import { SPECIES } from '../game/speciesCatalog'
import { isSea, type PlayableBiomeId } from '../game/world/biomes'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { WEATHER_ICON } from '../ui/weatherIcons'
import { BackgroundRenderer } from './backgrounds/BackgroundRenderer'
import { crestArt } from './Crest'
import { iconCanvas } from './IconArt'
import { SKY } from './ParkPhoto'
import { fit, FONT, frame } from './Postcard'
import { SceneLight } from './SceneLight'
import { dinoSheets } from './sprites/HdDinosaurs'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { WeatherRenderer } from './WeatherRenderer'

/**
 * (L5·57) Tira de Safari: hasta cuatro retratos de tres estrellas vueltos a dibujar donde se hicieron, con la luz y el tiempo que
 * hacía, montados como una tira de película con el emblema de la Reserva.
 */
export const SHOT_W = 236
export const SHOT_H = 130
const Z = 2
const PAD = 14
const EDGE = 34
const CAPTION = 48
const HEAD = 62
const GROUND = 118

const isWet = (s: SafariShot): boolean => SPECIES[s.species].diet === 'swimmer'
/** Los de agua, siempre en el agua, y los de tierra, en tierra. */
const placeOf = (s: SafariShot): PlayableBiomeId => (isSea(s.biome) === isWet(s) ? s.biome : SPECIES[s.species].biome)
const keyOf = (s: SafariShot): string => `${s.species}|${s.at}|${s.rare ? 1 : 0}`

/** El retrato: la isla a esa hora, con su tiempo, y el animal haciendo lo que hacía. */
function shotScene(s: SafariShot, bg: BackgroundRenderer, weather: WeatherRenderer, light: SceneLight): HTMLCanvasElement {
  const c = createCanvas(SHOT_W, 140)
  const g = ctx2d(c)
  g.imageSmoothingEnabled = false
  const { diet } = SPECIES[s.species]
  const wet = isWet(s)
  const place = placeOf(s)
  const sky = g.createLinearGradient(0, 0, 0, 110)
  SKY[s.phase].forEach((col, i) => sky.addColorStop(i / 2, col))
  g.fillStyle = sky
  g.fillRect(0, 0, SHOT_W, 140)
  bg.draw(g, place, s.phase, (s.at / 1000) % 900, SHOT_W, 'full', 1)
  light.set(s.phase, 1)
  const sheet = dinoSheets(s.species)[s.rare ? 'rare' : 'normal']
  const anim = s.moment === 'eat' ? 'eat' : s.moment === 'roar' || s.moment === 'breach' ? 'roar' : 'idle'
  const bottom = wet ? Math.round(70 + sheet.frameHeight / 2) : diet === 'flyer' ? Math.min(GROUND - 14, 40 + sheet.frameHeight) : GROUND
  if (!wet) {
    // Sombra de contacto: lejos del suelo, más pequeña y suave.
    const half = Math.round(Math.min(SHOT_W * 0.36, sheet.frameWidth * (diet === 'flyer' ? 0.16 : 0.3)))
    g.fillStyle = `rgba(16, 12, 28, ${diet === 'flyer' ? 0.16 : 0.26})`
    for (let y = -2; y <= 2; y++) {
      const w = Math.round(half * Math.sqrt(1 - (y * y) / 7))
      g.fillRect(SHOT_W / 2 - w, GROUND - 1 + y, w * 2, 1)
    }
  }
  frame(g, light.of(sheet.canvas), sheet, anim, SHOT_W / 2, bottom, false)
  bg.drawNear(g, place, s.phase, (s.at / 1000) % 900, SHOT_W, 'full', 1)
  if (!wet) weather.draw(g, s.weather, (s.at / 1000) % 60, SHOT_W, 1, s.phase)
  return c
}

/**
 * Revela los retratos de uno en uno, repartiendo el horneado de cada isla entre fotogramas: el juego sigue moviéndose detrás. Tiene su
 * propio fondo y su propia luz, que se sueltan al acabar, para no tocar el lugar que se está viendo.
 */
export class StripPress {
  private readonly done = new Map<string, HTMLCanvasElement>()
  private kit: { bg: BackgroundRenderer; weather: WeatherRenderer; light: SceneLight } | null = null

  /** Un paso más; devuelve si ya están todos. */
  advance(shots: readonly SafariShot[]): boolean {
    const next = shots.find((s) => !this.done.has(keyOf(s)))
    if (!next) {
      this.kit = null
      return true
    }
    const kit = (this.kit ??= { bg: new BackgroundRenderer(), weather: new WeatherRenderer(), light: new SceneLight() })
    if (!kit.bg.warm(placeOf(next), next.phase)) return false
    this.done.set(keyOf(next), shotScene(next, kit.bg, kit.weather, kit.light))
    for (const old of this.done.keys()) {
      if (this.done.size <= STRIP.keep) break
      this.done.delete(old)
    }
    return false
  }

  /** Un retrato ya revelado (la escena entera: se recorta desde `140 - SHOT_H - 6`). */
  scene(s: SafariShot): HTMLCanvasElement | undefined {
    return this.done.get(keyOf(s))
  }

  /** La tira montada; lo que falte por revelar se revela del tirón. */
  print(shots: readonly SafariShot[]): HTMLCanvasElement {
    while (!this.advance(shots)) continue
    return mount(shots, (s) => this.scene(s))
  }
}

function mount(shots: readonly SafariShot[], of: (s: SafariShot) => HTMLCanvasElement | undefined): HTMLCanvasElement {
  const cols = shots.length > 1 ? 2 : 1
  const rows = Math.max(1, Math.ceil(shots.length / cols))
  const cellW = SHOT_W * Z
  const cellH = SHOT_H * Z + CAPTION
  const W = EDGE * 2 + cols * cellW + (cols + 1) * PAD
  const H = HEAD + rows * cellH + (rows + 1) * PAD - 4
  const canvas = createCanvas(W, H)
  const ctx = ctx2d(canvas)
  ctx.imageSmoothingEnabled = false
  // Película: base oscura con sus perforaciones a los lados.
  ctx.fillStyle = '#171310'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#241d17'
  ctx.fillRect(EDGE - 4, 0, W - EDGE * 2 + 8, H)
  for (let y = 10; y < H - 12; y += 28) for (const x of [8, W - 26]) {
    ctx.fillStyle = '#f5ecd7'
    ctx.fillRect(x, y, 18, 14)
    ctx.fillStyle = '#171310'
    for (const [dx, dy] of [[0, 0], [16, 0], [0, 12], [16, 12]] as const) ctx.fillRect(x + dx, y + dy, 2, 2)
  }
  // Cabecera: emblema, título y fecha.
  const lang = LOCALE_INFO[getLocale()].htmlLang
  const crest = crestArt(12)
  ctx.drawImage(crest, EDGE + PAD, 6, crest.width * 2, crest.height * 2)
  ctx.fillStyle = '#fbbf24'
  ctx.font = `bold 22px ${FONT}`
  ctx.fillText(fit(ctx, t('ui.strip.title'), W - EDGE * 2 - PAD * 2 - 70), EDGE + PAD + 68, 32)
  ctx.fillStyle = '#d9c7a1'
  ctx.font = `13px ${FONT}`
  ctx.fillText(fit(ctx, t('postcard.date', { date: new Date().toLocaleDateString(lang) }), W - EDGE * 2 - PAD * 2 - 70), EDGE + PAD + 68, 52)
  shots.forEach((s, i) => {
    const x = EDGE + PAD + (i % cols) * (cellW + PAD)
    const y = HEAD + PAD - 4 + Math.floor(i / cols) * (cellH + PAD)
    ctx.fillStyle = '#f5ecd7'
    ctx.fillRect(x - 4, y - 4, cellW + 8, cellH + 6)
    const scene = of(s)
    if (scene) ctx.drawImage(scene, 0, 140 - SHOT_H - 6, SHOT_W, SHOT_H, x, y, cellW, SHOT_H * Z)
    ctx.fillStyle = '#3b2f22'
    ctx.font = `bold 17px ${FONT}`
    ctx.textAlign = 'left'
    ctx.fillText(fit(ctx, SPECIES[s.species].name, cellW - 90), x + 6, y + SHOT_H * Z + 20)
    ctx.fillStyle = '#c2760a'
    ctx.textAlign = 'right'
    ctx.fillText('\u2605\u2605\u2605', x + cellW - 6, y + SHOT_H * Z + 20)
    ctx.textAlign = 'left'
    ctx.drawImage(iconCanvas(s.weather === 'clear' && s.phase === 'night' ? 'moon' : WEATHER_ICON[s.weather]), x + 6, y + SHOT_H * Z + 25, 16, 16)
    ctx.fillStyle = '#6b5b47'
    ctx.font = `13px ${FONT}`
    const date = s.at > 0 ? new Date(s.at).toLocaleDateString(lang) : ''
    ctx.fillText(fit(ctx, [t(`weather.${s.weather}.name`), t(`biome.${s.biome}.name`), date].filter(Boolean).join(' \u00b7 '), cellW - 36), x + 28, y + SHOT_H * Z + 38)
  })
  // Con tres, el cuarto hueco lleva el emblema en grande: siempre queda una por hacer.
  if (cols === 2 && shots.length % 2 === 1) {
    const x = EDGE + PAD + cellW + PAD
    const y = HEAD + PAD - 4 + (rows - 1) * (cellH + PAD)
    ctx.fillStyle = '#2f271f'
    ctx.fillRect(x - 4, y - 4, cellW + 8, cellH + 6)
    ctx.globalAlpha = 0.55
    const big = crestArt(20)
    ctx.drawImage(big, x + (cellW - big.width * 5) / 2, y + (cellH - big.height * 5) / 2, big.width * 5, big.height * 5)
    ctx.globalAlpha = 1
  }
  return canvas
}
