import { t } from '../i18n'
import { ATLAS } from '../game/config'
import { isBiomeUnlocked } from '../game/ExpeditionSystem'
import type { GameWorld } from '../game/GameWorld'
import { SKETCH_PLATES, sketchIsles } from '../game/world/AtlasSystem'
import { BIOMES, type PlayableBiomeId } from '../game/world/biomes'
import { SKETCH_GIFT, type LandmarkKind } from '../game/world/Landmarks'
import { blankPage, SKETCH_H, SKETCH_W, sketchSteps, THUMB_H, THUMB_W, thumbOf } from '../render/ParajeSketchArt'
import { createCanvas, ctx2d } from '../render/sprites/pixelArt'
import { button, el, section, tip } from './dom'

type PageId = `${LandmarkKind}:${PlayableBiomeId}`
/** Páginas enteras que se guardan (cada una ocupa unos 190 KB); las miniaturas, todas. */
const PAGES = 6
/** Lo que se dedica por fotograma a dibujar láminas (ms): el juego sigue moviéndose detrás. */
const BUDGET = 5

const pages = new Map<PageId, HTMLCanvasElement>()
const thumbs = new Map<PageId, HTMLCanvasElement>()
let blank: { page: HTMLCanvasElement; thumb: HTMLCanvasElement } | null = null
/** Lámina abierta e isla de la que se ve; sobreviven a las reconstrucciones de la pestaña. */
let open: LandmarkKind | null = null
let isle: PlayableBiomeId | null = null

function blanks(): { page: HTMLCanvasElement; thumb: HTMLCanvasElement } {
  if (!blank) {
    const page = blankPage()
    blank = { page, thumb: thumbOf(page) }
  }
  return blank
}

function keep(id: PageId, page: HTMLCanvasElement): void {
  pages.delete(id)
  pages.set(id, page)
  if (!thumbs.has(id)) thumbs.set(id, thumbOf(page))
  for (const old of pages.keys()) {
    if (pages.size <= PAGES) break
    pages.delete(old)
  }
}

/** Dibuja en el lienzo de la página lo que haya: la lámina o, mientras se pinta, la hoja en blanco. */
function show(into: HTMLCanvasElement, art: HTMLCanvasElement): void {
  const g = ctx2d(into)
  g.clearRect(0, 0, into.width, into.height)
  g.drawImage(art, 0, 0)
}

/**
 * (L5·26) Cuaderno de Parajes: las láminas a tinta de los que se han estudiado, con lo que aporta cada una a su isla, y las que
 * siguen en blanco, con dónde buscarlas. Se pintan poco a poco mientras la pestaña está abierta.
 */
export function sketchBlock(world: GameWorld): HTMLElement | null {
  const atlas = world.atlas
  if (!SKETCH_PLATES.some((k) => sketchIsles(k).some((b) => atlas.landmarks(b) > 0 || atlas.sketches(b) > 0))) return null
  const sec = section(t('ui.sketch.title', { n: atlas.plates(), max: SKETCH_PLATES.length }), 'sketch')
  sec.dataset['anchor'] = 'sketch'
  sec.append(el('div', 'tb-small tb-muted', t('ui.sketch.hint', { p: Math.round(ATLAS.sketchGift * 100) })))
  const detail = el('div', 'tb-card tb-col tb-sketch')
  const plate = createCanvas(SKETCH_W, SKETCH_H)
  plate.className = 'tb-sketch-page'
  const name = el('div', 'tb-strong')
  const note = el('div', 'tb-small')
  const chips = el('div', 'tb-row tb-wrap')
  detail.append(plate, name, note, chips)
  const grid = el('div', 'tb-gem-grid tb-sketch-grid')
  sec.append(detail, grid)

  const drawn = (k: LandmarkKind): PlayableBiomeId[] => sketchIsles(k).filter((b) => atlas.sketchedIn(k, b))
  const first = SKETCH_PLATES.find((k) => atlas.hasPlate(k))
  if (open === null || !SKETCH_PLATES.includes(open)) open = first ?? SKETCH_PLATES[0] ?? null
  const tiles = SKETCH_PLATES.map((kind) => {
    const c = createCanvas(THUMB_W, THUMB_H)
    const home = drawn(kind)[0]
    const b = el('button', 'tb-sketch-tile')
    b.type = 'button'
    b.dataset['interactive'] = ''
    const label = home ? t(`landmark.${kind}`) : t('ui.sketch.blank')
    b.setAttribute('aria-label', label)
    tip(b, label)
    b.append(c)
    b.addEventListener('click', () => {
      open = kind
      isle = null
      paint()
      detail.scrollIntoView({ block: 'nearest' })
    })
    grid.append(b)
    return { kind, home, c, b, done: false }
  })

  /** Lo que falta por pintar, primero la lámina abierta. */
  let job: { id: PageId; steps: Generator<void, HTMLCanvasElement> } | null = null
  const wanted = (): PageId | null => {
    if (open !== null && isle !== null && !pages.has(`${open}:${isle}`)) return `${open}:${isle}`
    for (const q of tiles) if (q.home && !thumbs.has(`${q.kind}:${q.home}`)) return `${q.kind}:${q.home}`
    return null
  }
  const refresh = (): void => {
    for (const q of tiles) {
      if (q.done) continue
      const art = q.home ? thumbs.get(`${q.kind}:${q.home}`) : blanks().thumb
      show(q.c, art ?? blanks().thumb)
      q.done = art !== undefined
    }
    show(plate, (open !== null && isle !== null ? pages.get(`${open}:${isle}`) : null) ?? blanks().page)
  }
  let asked = false
  const pump = (): void => {
    asked = false
    // La pestaña se ha cerrado o reconstruido: lo que quede lo pintará la siguiente.
    if (!sec.isConnected) return
    const until = performance.now() + BUDGET
    while (performance.now() < until) {
      const id = wanted()
      if (id === null) return
      if (job?.id !== id) {
        const [kind, b] = id.split(':') as [LandmarkKind, PlayableBiomeId]
        job = { id, steps: sketchSteps(kind, b) }
      }
      const r = job.steps.next()
      if (!r.done) continue
      keep(id, r.value)
      job = null
      refresh()
    }
    ask()
  }
  const ask = (): void => {
    if (asked) return
    asked = true
    requestAnimationFrame(pump)
  }

  const paint = (): void => {
    const k = open
    if (k === null) return
    const mine = drawn(k)
    if (isle === null || !mine.includes(isle)) isle = mine[0] ?? null
    for (const q of tiles) {
      q.b.classList.toggle('active', q.kind === k)
      q.b.setAttribute('aria-pressed', String(q.kind === k))
    }
    const seen = mine.length > 0
    name.textContent = seen ? t(`landmark.${k}`) : t('ui.sketch.blank')
    note.textContent = seen ? t(`sketch.note.${k}`) : t('ui.sketch.where')
    note.classList.toggle('tb-muted', !seen)
    const gift = t(SKETCH_GIFT[k] === 'dna' ? 'ui.sketch.dna' : 'ui.sketch.funds', { p: Math.round(ATLAS.sketchGift * 100) })
    chips.replaceChildren(...sketchIsles(k).map((b) => {
      const known = isBiomeUnlocked(world.expedition.state, b, world.stars)
      const label = known ? BIOMES[b].name : t('ui.sketch.farIsle')
      if (!mine.includes(b)) {
        const c = el('span', 'tb-seal', label)
        tip(c, t('ui.sketch.missing'))
        return c
      }
      const c = button(`${label} · ${gift}`, () => {
        isle = b
        paint()
      })
      c.classList.toggle('active', b === isle)
      return c
    }))
    refresh()
    ask()
  }
  paint()
  return sec
}
