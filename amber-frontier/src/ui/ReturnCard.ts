import { OFFLINE, RETURN } from '../game/config'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import type { OfflineReport } from '../game/progression/OfflineSystem'
import { SPECIES } from '../game/speciesCatalog'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { button, el } from './dom'
import { dinoPortraitUrl, portraitImg } from './portraits'

/** Retratos de especies nuevas que caben en la tarjeta. */
const FACES = 6

const away = (seconds: number): string => {
  const m = Math.max(1, Math.floor(seconds / 60))
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`
}

/**
 * (L4·80) Resumen de vuelta: lo que pasó mientras el juego estaba cerrado, en una sola tarjeta. Se cierra con un clic
 * en cualquier parte o sola al cabo de `RETURN.cardSeconds` (el cursor encima detiene la cuenta).
 */
export class ReturnCard {
  private root: HTMLDivElement | null = null
  private fill: HTMLDivElement | null = null
  private left = 0
  private report: OfflineReport | null = null
  private pending: OfflineReport | null = null

  constructor(private readonly parent: HTMLElement, private readonly world: GameWorld) {}

  get isOpen(): boolean {
    return this.root !== null
  }

  /** Deja el resumen listo: se abre en el siguiente `tick` que no caiga en una reunión. */
  offer(r: OfflineReport): void {
    this.pending = r
  }

  private open(r: OfflineReport): void {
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

  /** 4 Hz: cuenta atrás. `quiet` = modo reunión: nada se abre solo. */
  tick(dt: number, quiet: boolean): void {
    if (this.pending && !quiet) {
      this.open(this.pending)
      this.pending = null
    }
    if (!this.root || !this.fill || this.root.matches(':hover')) return
    this.left -= dt
    if (this.left <= 0) this.close()
    else this.fill.style.width = `${(this.left / RETURN.cardSeconds) * 100}%`
  }

  private build(r: OfflineReport): HTMLDivElement {
    const root = el('div', 'return-card')
    root.setAttribute('data-interactive', '')
    root.setAttribute('role', 'status')
    root.addEventListener('click', () => this.close())
    const head = el('div', 'tb-row')
    head.append(iconImg('moon'), el('span', 'return-title tb-grow', t('ui.return.title')), el('span', 'tb-small tb-muted', t(r.capped ? 'ui.return.capped' : 'ui.return.time', { t: away(r.capped ? OFFLINE.maxSeconds : r.seconds) })))
    // Lo recogido: solo lo que no es cero.
    const grid = el('div', 'return-grid')
    const cells: readonly [IconId, number, string][] = [
      ['funds', r.funds, t('ui.return.funds')],
      ['target', r.defeats, t('ui.return.defeats')],
      ['dna', r.dna, t('ui.return.dna')],
      ['wood', r.wood, t('ui.return.wood')],
      ['stone', r.stone, t('ui.return.stone')],
      ['heart', r.hatched, t('ui.return.hatched')],
    ]
    for (const [icon, n, label] of cells) {
      if (n <= 0) continue
      const c = el('div', 'return-cell')
      c.append(iconImg(icon), el('span', 'tb-strong', `+${formatNumber(Math.floor(n))}`), el('span', 'tb-small tb-muted', label))
      grid.append(c)
    }
    root.append(head, grid)
    if (r.species.length > 0) {
      const row = el('div', 'tb-row return-species')
      for (const id of r.species.slice(0, FACES)) {
        const img = portraitImg(dinoPortraitUrl(id, false), 'tb-portrait return-face')
        img.title = SPECIES[id].name
        row.append(img)
      }
      if (r.species.length > FACES) row.append(el('span', 'tb-small tb-muted', t('ui.return.more', { n: r.species.length - FACES })))
      root.append(el('div', 'tb-small tb-good', t('ui.return.species')), row)
    }
    // Lo que conviene mirar ahora.
    const todo: readonly [IconId, number, string][] = [
      ['egg', r.eggs, t('ui.return.eggs', { n: r.eggs })],
      ['grant', this.world.grantsReady, t('ui.return.grants', { n: this.world.grantsReady })],
      ['alert', r.low, t('ui.return.low', { n: r.low })],
    ]
    for (const [icon, n, text] of todo) {
      if (n <= 0) continue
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
