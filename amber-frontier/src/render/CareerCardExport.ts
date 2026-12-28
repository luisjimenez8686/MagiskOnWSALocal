import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { MAX_BOND } from '../game/park/Care'
import { careerOf, type BelovedDino, type Career } from '../game/progression/Career'
import type { SafariShot } from '../game/SafariStrip'
import { SPECIES } from '../game/speciesCatalog'
import { BIOMES, isSea } from '../game/world/biomes'
import { levelText, skyZoneOf, zoneOf } from '../game/world/Levels'
import { MineField } from '../game/world/Mine'
import { SkyField } from '../game/world/Sky'
import { getLocale, LOCALE_INFO, t } from '../i18n'
import { boneFall } from './art/floraDeep'
import { cloud, conifer, ground, mass, sky } from './art/nature'
import { Painter, ramp, rgb } from './art/Painter'
import { crestArt } from './Crest'
import { iconCanvas, type IconId } from './IconArt'
import { LIFT_H, LIFT_W, paintLift } from './LiftArt'
import { fit, FONT } from './Postcard'
import { SHOT_H, SHOT_W, type StripPress } from './SafariStripArt'
import { hash } from './sprites/dino/Raster'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * (L5·99) Resumen de Carrera: una tarjeta vertical para compartir (1080×1920, como las historias del móvil). De arriba abajo, el
 * emblema de la Reserva en un cielo de atardecer, los tres dinosaurios más queridos en su hábitat, lo conseguido y, ya bajo tierra, el
 * corte de la isla con el nivel más alto y el más hondo. Solo se dibuja al pedirla; los retratos salen de la misma prensa que la Tira.
 */
export const CAREER_W = 1080
export const CAREER_H = 1920
/** Px del papel por cada uno del fondo pintado. */
const Z = 4
const M = 56
const IN = CAREER_W - M * 2
const BIG = 4
const SMALL = 2
const AMBER = '#fbbf24'
const PALE = '#f5ecd7'
const SOFT = '#cbd8d1'
const PANEL = '#141d1b'
const EDGE = '#f59e0b'

type Ctx = CanvasRenderingContext2D

/** Cada querido, a pleno día en su isla: siempre en su sitio, los de agua en el agua. */
export function careerShots(loved: readonly BelovedDino[]): SafariShot[] {
  return loved.map((d) => ({ species: d.species, rare: d.rare, biome: SPECIES[d.species].biome, phase: 'day', weather: 'clear', moment: 'idle', at: 0 }))
}

let backdrop: HTMLCanvasElement | null = null
/** El fondo no depende de la partida: se pinta una vez. */
function backdropArt(): HTMLCanvasElement {
  if (backdrop) return backdrop
  const w = CAREER_W / Z
  const h = CAREER_H / Z
  const p = new Painter(w, h)
  const land = 346
  sky(p, [[0, rgb('#1c1f4a')], [0.22, rgb('#41346f')], [0.5, rgb('#8e4a76')], [0.78, rgb('#d9745f')], [1, rgb('#f7b26a')]], land)
  // Estrellas arriba, donde el cielo aún es oscuro.
  for (let i = 0; i < 60; i++) p.put(Math.floor(hash(i, 1, 99) * w), Math.floor(hash(i, 2, 99) ** 1.6 * 92), rgb(i % 5 === 0 ? '#fff3c8' : '#c9c4ee'), i % 5 === 0 ? 0.95 : 0.5)
  const puff = ramp('#d98a86', 0.9)
  cloud(p, 226, 50, 74, 13, puff, 3, 0.55)
  cloud(p, 40, 70, 60, 9, puff, 11, 0.42)
  cloud(p, 262, 226, 70, 14, puff, 5, 0.6)
  cloud(p, 8, 306, 66, 14, puff, 8, 0.7)
  mass(p, 0, w, (x) => 300 - 20 * Math.sin(x / 31) - 12 * Math.sin(x / 13 + 2), land + 6, ramp('#6b3f66', 0.7), { seed: 4 })
  mass(p, 0, w, (x) => 322 - 10 * Math.sin(x / 22 + 1) - 6 * Math.sin(x / 9), land + 6, ramp('#42304f', 0.7), { seed: 9 })
  const leaf = ramp('#2c4a3a', 0.8)
  const bark = ramp('#3a2a2a', 0.8)
  for (const [x, s] of [[6, 26], [14, 20], [264, 28], [255, 19]] as const) conifer(p, x, land + 3, s, s * 0.5, leaf, bark, x)
  // Bajo tierra: estratos con hueso y ámbar, como en la mina.
  ground(p, () => land, h, ramp('#5a4234', 0.9), { seed: 6 })
  for (const [x, y, l] of [[6, 372, 26], [230, 468, 34], [18, 474, 30]] as const) boneFall(p, x, y, l, ramp('#d9c9a4', 0.8), x)
  for (const [x, y] of [[4, 402], [265, 382], [262, 430], [7, 446], [140, 474]] as const) {
    p.glow(x, y, 8, 8, rgb('#ffb347'), 0.5)
    p.area(x - 2, y - 2, x + 3, y + 3, (px, py) => (Math.abs(px - x) + Math.abs(py - y) < 4 ? rgb(px - x + py - y < 0 ? '#ffe08a' : '#e08a1e') : null))
  }
  return (backdrop = p.canvas())
}

/** Texto con sombra dura, para que se lea sobre el cielo. */
function shaded(g: Ctx, text: string, x: number, y: number, color: string): void {
  g.fillStyle = '#12101f'
  g.fillText(text, x + 3, y + 3)
  g.fillStyle = color
  g.fillText(text, x, y)
}

function panel(g: Ctx, x: number, y: number, w: number, h: number): void {
  g.fillStyle = '#0b1210'
  g.fillRect(x - 8, y - 8, w + 16, h + 16)
  g.fillStyle = EDGE
  g.fillRect(x - 4, y - 4, w + 8, h + 8)
  g.fillStyle = PANEL
  g.fillRect(x, y, w, h)
}

function icon(g: Ctx, id: IconId, x: number, y: number, s: number): void {
  g.drawImage(iconCanvas(id), x, y, 16 * s, 16 * s)
}

/** La letra más grande (de `size` hacia abajo) con la que `text` cabe en `max`; si ni así, se recorta. */
function sized(g: Ctx, text: string, size: number, least: number, max: number, weight = 'bold '): string {
  let s = size
  for (; s > least; s -= 2) {
    g.font = `${weight}${s}px ${FONT}`
    if (g.measureText(text).width <= max) return text
  }
  g.font = `${weight}${least}px ${FONT}`
  return fit(g, text, max)
}

/** Un querido en su ventana, con su nombre y su vínculo; sin nadie, el sitio guardado. */
function portrait(g: Ctx, d: BelovedDino | undefined, scene: HTMLCanvasElement | undefined, x: number, y: number, w: number, z: number, cap: number): void {
  const cw = w / z
  const h = SHOT_H * z
  panel(g, x, y, w, h + cap)
  if (!d || !scene) {
    const c = crestArt(20)
    const s = z + 1
    g.globalAlpha = 0.4
    g.drawImage(c, x + Math.round((w - c.width * s) / 2), y + Math.round((h - c.height * s) / 2), c.width * s, c.height * s)
    g.globalAlpha = 1
    g.fillStyle = SOFT
    g.textAlign = 'center'
    g.fillText(sized(g, t('career.none'), z === BIG ? 34 : 28, 20, w - 32, ''), x + w / 2, y + h + cap / 2 + 10)
    g.textAlign = 'left'
    return
  }
  g.drawImage(scene, Math.floor((SHOT_W - cw) / 2), 140 - SHOT_H - 6, cw, SHOT_H, x, y, w, h)
  const s = z === BIG ? 3 : 2
  const hearts = MAX_BOND * (16 * s - 4)
  const mid = y + h + cap / 2
  // Vínculo: un corazón por nivel; los que faltan, apagados.
  for (let i = 0; i < MAX_BOND; i++) {
    g.globalAlpha = i < d.bond ? 1 : 0.2
    icon(g, 'heart', x + w - 14 - hearts + i * (16 * s - 4), Math.round(mid - 8 * s), s)
  }
  g.globalAlpha = 1
  const { name } = SPECIES[d.species]
  const room = w - hearts - 44
  g.fillStyle = d.rare ? '#fde68a' : PALE
  if (d.nickname) {
    g.fillText(sized(g, `${d.favorite ? '\u2605 ' : ''}${d.nickname}`, z === BIG ? 40 : 28, 18, room), x + 18, mid - 2)
    g.fillStyle = SOFT
    g.fillText(sized(g, name, z === BIG ? 26 : 20, 16, room, ''), x + 18, mid + (z === BIG ? 30 : 24))
  } else g.fillText(sized(g, `${d.favorite ? '\u2605 ' : ''}${name}`, z === BIG ? 44 : 30, 18, room), x + 18, mid + (z === BIG ? 14 : 10))
}

function tile(g: Ctx, x: number, y: number, w: number, h: number, id: IconId, value: string, label: string, font: string): void {
  panel(g, x, y, w, h)
  icon(g, id, x + 18, y + 16, 4)
  g.fillStyle = AMBER
  g.textAlign = 'right'
  g.fillText(sized(g, value, 56, 30, w - 116), x + w - 18, y + 68)
  g.textAlign = 'center'
  g.fillStyle = SOFT
  g.font = font
  g.fillText(fit(g, label, w - 24), x + w / 2, y + h - 22)
  g.textAlign = 'left'
}

interface Mark {
  readonly icon: IconId
  readonly color: string
  readonly title: string
  readonly level: string
  readonly lines: readonly string[]
}

function record(g: Ctx, x: number, y: number, w: number, h: number, m: Mark): void {
  panel(g, x, y, w, h)
  icon(g, m.icon, x + 22, y + Math.round((h - 96) / 2), 6)
  g.fillStyle = m.color
  g.font = `bold 84px ${FONT}`
  g.fillText(m.level, x + 142, y + h / 2 + 30)
  const at = x + 142 + Math.max(150, g.measureText(m.level).width) + 26
  const room = x + w - at - 18
  g.fillStyle = PALE
  const first = Math.round(h / 2 + 10 - m.lines.length * 19)
  g.fillText(sized(g, m.title, 32, 20, room), at, y + first)
  g.fillStyle = SOFT
  m.lines.forEach((s, i) => g.fillText(sized(g, s, 26, 18, room, ''), at, y + first + 42 + i * 36))
}

/** Los récords: de qué isla son y hasta dónde llega cada uno. */
function marks(c: Career): readonly [Mark, Mark] {
  const { sky: s, mine: m } = c
  return [
    { icon: 'heli', color: '#9bdcff', title: t('career.sky'), level: levelText(s.level),
      lines: s.biome ? [t('ui.lift.high', { m: formatNumber(s.metres) }), t(`sky.zone.${skyZoneOf(s.level - 1)}`), BIOMES[s.biome].name] : [t('career.skyNone')] },
    { icon: 'mine', color: '#ffbf66', title: t('career.mine'), level: levelText(m.level),
      lines: m.biome ? [t('ui.lift.deep', { m: formatNumber(m.metres) }), t(`mine.zone.${zoneOf(-m.level - 1)}`), BIOMES[m.biome].name] : [t('career.mineNone')] },
  ]
}

/** La tarjeta entera. `press` ya tiene revelados los retratos (y si no, los revela del tirón). */
export function renderCareerCard(world: GameWorld, press: StripPress): HTMLCanvasElement {
  const c = careerOf(world)
  const shots = careerShots(c.loved)
  while (!press.advance(shots)) continue
  const canvas = createCanvas(CAREER_W, CAREER_H)
  const g = ctx2d(canvas)
  g.imageSmoothingEnabled = false
  g.drawImage(backdropArt(), 0, 0, CAREER_W, CAREER_H)
  // Filete ámbar.
  g.fillStyle = '#0b1210'
  for (const [x, y, w, h] of [[0, 0, CAREER_W, 16], [0, CAREER_H - 16, CAREER_W, 16], [0, 0, 16, CAREER_H], [CAREER_W - 16, 0, 16, CAREER_H]] as const) g.fillRect(x, y, w, h)
  g.fillStyle = EDGE
  for (const [x, y, w, h] of [[8, 8, CAREER_W - 16, 4], [8, CAREER_H - 12, CAREER_W - 16, 4], [8, 8, 4, CAREER_H - 16], [CAREER_W - 12, 8, 4, CAREER_H - 16]] as const) g.fillRect(x, y, w, h)

  // Cabecera: emblema, título y fecha.
  const lang = LOCALE_INFO[getLocale()].htmlLang
  const crest = crestArt(20)
  g.drawImage(crest, M - 8, 40, crest.width * 4, crest.height * 4)
  const hx = M + 200
  g.font = `bold 30px ${FONT}`
  shaded(g, 'AMBER FRONTIER', hx, 84, '#ffd58a')
  shaded(g, sized(g, t('career.title'), 64, 36, CAREER_W - M - hx), hx, 150, AMBER)
  shaded(g, sized(g, `${new Date().toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })} \u00b7 ${t('card.parkLevel')} ${world.park.state.level}`, 28, 20, CAREER_W - M - hx, ''), hx, 196, PALE)

  // Los tres más queridos.
  icon(g, 'heart', M, 244, 2)
  shaded(g, sized(g, t('career.loved'), 34, 24, IN - 60), M + 46, 272, PALE)
  const [a, b, d] = c.loved
  const scene = (i: number): HTMLCanvasElement | undefined => (shots[i] ? press.scene(shots[i]) : undefined)
  portrait(g, a, scene(0), M + (IN - SHOT_W * BIG) / 2, 300, SHOT_W * BIG, BIG, 76)
  const half = SHOT_W * SMALL - 14
  const x0 = M + (IN - SHOT_W * BIG) / 2
  portrait(g, b, scene(1), x0, 924, half, SMALL, 64)
  portrait(g, d, scene(2), x0 + SHOT_W * BIG - half, 924, half, SMALL, 64)

  // Lo conseguido.
  const w3 = Math.floor((SHOT_W * BIG - 56) / 3)
  const hours = c.focusSeconds / 3600
  const tiles: readonly (readonly [IconId, string, string])[] = [
    ['timer', `${hours.toLocaleString(lang, { maximumFractionDigits: hours < 100 ? 1 : 0 })} h`, t('career.focus')],
    ['trophy', `${c.wonders}/${c.wondersAll}`, t('career.wonders')],
    ['album', `${c.species}/${c.speciesAll}`, t('career.species')],
  ]
  // Los tres rótulos, con la letra que admite el más largo.
  sized(g, tiles.reduce((s, q) => (q[2].length > s.length ? q[2] : s), ''), 26, 18, w3 - 24, '')
  const { font } = g
  tiles.forEach(([id, value, label], i) => tile(g, x0 + i * (w3 + 28), 1284, w3, 136, id, value, label, font))

  // Del cielo al fondo de la mina.
  const lift = createCanvas(LIFT_W, LIFT_H)
  const { sky: s, mine: m } = c
  const isle = m.isle ?? s.isle
  paintLift(lift, {
    sky: s.isle && s.biome ? new SkyField(s.biome, s.isle) : null,
    mine: m.isle && m.biome ? new MineField(m.biome, m.isle) : null,
    seed: (isle?.seed ?? 7) % 9973, wet: isSea(m.biome ?? s.biome ?? 'fern_valley'), relayMine: world.mine.relay, relaySky: world.sky.relay,
  })
  const top = 1456
  const tall = LIFT_H * 2 + 44
  panel(g, x0, top, LIFT_W * 2 + 24, tall)
  g.drawImage(lift, x0 + 12, top + 22, LIFT_W * 2, LIFT_H * 2)
  const rx = x0 + LIFT_W * 2 + 24 + 28
  const rw = x0 + SHOT_W * BIG - rx
  const rh = (tall - 28) / 2
  const [up, down] = marks(c)
  record(g, rx, top, rw, rh, up)
  record(g, rx, top + rh + 28, rw, rh, down)
  return canvas
}
