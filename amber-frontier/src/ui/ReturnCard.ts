import { RETURN } from '../game/config'
import { formatNumber, formatSpan } from '../game/format'
import type { CampAnecdote } from '../game/CampVisitor'
import type { GameWorld } from '../game/GameWorld'
import type { ReturnReport } from '../game/progression/Workday'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { button, el, tip } from './dom'
import { dinoPortraitUrl, portraitImg } from './portraits'

/** Retratos que caben en una fila de la tarjeta, y en media si hay dos listas. */
const FACES = 6
const FACES_HALF = 3

/**
 * (L4·80) Resumen de vuelta tras una ausencia larga: lo conseguido en la última jornada, lo que descansó el equipo y
 * quién nació mientras tanto y lo que espera, en una sola tarjeta. Se cierra con un clic
 * en cualquier parte o sola al cabo de `RETURN.cardSeconds` (el cursor encima detiene la cuenta).
 */
export class ReturnCard {
  private root: HTMLDivElement | null = null
  private fill: HTMLDivElement | null = null
  private left = 0
  private report: ReturnReport | null = null

  constructor(private readonly parent: HTMLElement, private readonly world: GameWorld) {}

  get isOpen(): boolean {
    return this.root !== null
  }

  private open(r: ReturnReport): void {
    this.close()
    this.report = r
    this.left = RETURN.cardSeconds
    this.root = this.build(r)
    this.parent.append(this.root)
  }

  close(): void {
    this.root?.remove()
    this.root = this.fill = this.report = null
  }

  /** Cambio de idioma: se vuelve a escribir sin reiniciar la cuenta. */
  relabel(): void {
    if (!this.root || !this.report) return
    const fresh = this.build(this.report)
    this.root.replaceWith(fresh)
    this.root = fresh
  }

  /** 4 Hz: abre el resumen pendiente y lleva la cuenta atrás. Espera a que haya alguien y a que acabe la reunión. */
  tick(dt: number): void {
    const w = this.world
    if (w.resting) return
    if (w.returnReport && !w.settings.meeting) {
      this.open(w.returnReport)
      w.returnReport = null
    }
    if (!this.root || !this.fill || this.root.matches(':hover')) return
    this.left -= dt
    if (this.left <= 0) this.close()
    else this.fill.style.width = `${(this.left / RETURN.cardSeconds) * 100}%`
  }

  /** Una fila de retratos con su título; nada si la lista está vacía. */
  private faces(root: HTMLElement, list: readonly SpeciesId[], title: string, many: number): void {
    if (list.length === 0) return
    const row = el('div', 'tb-row return-species')
    for (const id of list.slice(0, many)) {
      const img = portraitImg(dinoPortraitUrl(id, false), 'tb-portrait return-face')
      tip(img, SPECIES[id].name)
      row.append(img)
    }
    if (list.length > many) row.append(el('span', 'tb-small tb-muted', t('ui.return.more', { n: list.length - many })))
    const box = el('div')
    box.append(el('div', 'tb-small tb-good', title), row)
    root.append(box)
  }

  /** (L5·6) Quién se asomó al campamento, qué hizo y lo que dejó. */
  private story(v: CampAnecdote): HTMLDivElement {
    const row = el('div', 'tb-row return-visit')
    const nick = this.world.park.nickname(v.species)
    const name = nick ? `${nick} (${SPECIES[v.species].name})` : SPECIES[v.species].name
    const text = el('div', 'tb-grow')
    text.append(
      el('div', 'tb-small', t(`ui.return.visit.${v.act}`, { name })),
      el('div', 'tb-small tb-good', v.photo ? t('ui.return.visitPhoto') : t('ui.return.visitDna', { n: v.dna })),
    )
    const shot = el('div', 'return-shot')
    shot.append(portraitImg(dinoPortraitUrl(v.species, false), 'tb-portrait'))
    if (v.photo) shot.append(el('div', 'return-stars', '\u2605\u2605\u2605'))
    row.append(shot, text)
    return row
  }

  private build(r: ReturnReport): HTMLDivElement {
    const d = r.day
    const root = el('div', 'return-card')
    root.setAttribute('data-interactive', '')
    root.setAttribute('role', 'status')
    root.addEventListener('click', () => this.close())
    const head = el('div', 'tb-row')
    head.append(iconImg('briefcase'), el('span', 'return-title tb-grow', t(r.brief ? 'ui.return.brief' : 'ui.return.title')), el('span', 'tb-small tb-muted', r.brief || d.seconds < 60 ? '' : t('ui.return.time', { t: formatSpan(d.seconds) })))
    // Lo recogido: solo lo que no es cero.
    const grid = el('div', 'return-grid')
    const cells: readonly [IconId, number, string][] = [
      ['funds', d.funds, t('ui.return.funds')],
      ['target', d.defeats, t('ui.return.defeats')],
      ['dna', d.dna, t('ui.return.dna')],
      ['wood', d.wood, t('ui.return.wood')],
      ['stone', d.stone, t('ui.return.stone')],
      ['heart', d.hatched, t('ui.return.hatched')],
    ]
    for (const [icon, n, label] of cells) {
      if (n <= 0 || r.brief) continue
      const c = el('div', 'return-cell')
      c.append(iconImg(icon), el('span', 'tb-strong', `+${formatNumber(Math.floor(n))}`), el('span', 'tb-small tb-muted', label))
      grid.append(c)
    }
    // Las que llegaron y las que nacieron, una lista al lado de la otra: así la tarjeta cabe entera sobre la franja.
    const lists = el('div', 'return-lists')
    const many = d.species.length > 0 && r.born.length > 0 ? FACES_HALF : FACES
    this.faces(lists, d.species, t('ui.return.species'), many)
    this.faces(lists, r.born, t('ui.return.born', { n: r.born.length }), many)
    root.append(head)
    if (grid.firstChild) root.append(grid)
    if (r.visit) root.append(this.story(r.visit))
    if (lists.firstChild) root.append(lists)
    const rest = el('div', 'tb-row tb-small tb-muted')
    rest.append(iconImg('moon'), el('span', '', t('ui.return.rest', { t: formatSpan(r.away) })))
    root.append(rest)
    // Lo que conviene mirar ahora.
    const todo: readonly [IconId, number, string][] = [
      ['egg', r.eggs, t('ui.return.eggs', { n: r.eggs })],
      ['grant', this.world.grantsReady, t('ui.return.grants', { n: this.world.grantsReady })],
      ['alert', r.low, t('ui.return.low', { n: r.low })],
    ]
    for (const [icon, n, text] of todo) {
      if (n <= 0 || r.brief) continue
      const line = el('div', 'tb-row tb-small')
      line.append(iconImg(icon), el('span', '', text))
      root.append(line)
    }
    const foot = el('div', 'tb-row')
    const track = el('div', 'tb-bar')
    this.fill = el('div', 'tb-bar-fill')
    this.fill.style.width = `${(this.left / RETURN.cardSeconds) * 100}%`
    this.fill.style.background = '#fbbf24'
    track.append(this.fill)
    foot.append(track, button(t('ui.return.ok'), () => this.close()))
    root.append(foot)
    return root
  }
}
