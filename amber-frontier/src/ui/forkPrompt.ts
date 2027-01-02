import { t } from '../i18n'
import { SIDE_FORK } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { FORK_PICKS, type ForkPick } from '../game/SideFork'
import { forkKey } from '../game/world/Island'
import { formatNumber } from '../game/format'
import type { IconId } from '../render/IconArt'
import { iconImg } from '../render/IconArt'
import { button, el, setText, tip } from './dom'

/** Px (de ventana) que se deja a los lados. */
const MARGIN = 8
export const FORK_ICON: Readonly<Record<ForkPick, IconId>> = { vein: 'fork_vein', lookout: 'fork_lookout' }

interface Way {
  readonly b: HTMLButtonElement
  readonly name: HTMLElement
  readonly pay: HTMLElement
}

/** (L5·28) Lo que deja cada camino, para el cartel y para el Mapa. */
export function forkPay(world: GameWorld, pick: ForkPick): string {
  return pick === 'vein' ? t('ui.fork.pay.vein', { n: SIDE_FORK.vein.dna }) : t('ui.fork.pay.lookout', { n: formatNumber(world.viewFunds), p: SIDE_FORK.lookout.shots.length })
}

/**
 * (L5·28) «El camino se divide»: entre dos estaciones, la veta de ámbar o el mirador, con un clic. Sale en el mismo sitio que el
 * «Cara a cara», pero en calma y en una sola fila, para no tapar a nadie: si no se elige, el equipo sigue su costumbre (esa opción
 * aparece marcada) y el cartel se quita solo.
 */
export class ForkPrompt {
  readonly root: HTMLDivElement
  private readonly sign = iconImg('signpost')
  private readonly ways: Readonly<Record<ForkPick, Way>>
  private readonly pass: HTMLButtonElement
  private readonly fill = el('div', 'attack-fill')
  private shown = ''

  constructor(parent: HTMLElement, private readonly world: GameWorld) {
    this.root = el('div', 'attack-box fork-box hidden')
    this.root.setAttribute('data-interactive', '')
    this.root.setAttribute('role', 'dialog')
    const way = (pick: ForkPick): Way => {
      const b = button('', () => this.pick(pick), FORK_ICON[pick])
      const name = el('span')
      const pay = el('span')
      const box = el('span', 'fork-pay')
      box.append(iconImg(pick === 'vein' ? 'dna' : 'funds'), pay)
      if (pick === 'lookout') box.append(iconImg('camera'), el('span', '', String(SIDE_FORK.lookout.shots.length)))
      b.append(name, box)
      return { b, name, pay }
    }
    this.ways = { vein: way('vein'), lookout: way('lookout') }
    this.pass = button('', () => this.pick(null), 'nav_next', 'fork-pass')
    const row = el('div', 'attack-row')
    row.append(this.sign, this.ways.vein.b, this.ways.lookout.b, this.pass)
    const time = el('div', 'attack-time')
    time.append(this.fill)
    this.root.append(row, time)
    parent.append(this.root)
  }

  private pick(what: ForkPick | null): void {
    this.world.takeFork(what)
    this.update()
  }

  relabel(): void {
    this.shown = ''
    this.update()
  }

  /** 4 Hz. */
  update(): void {
    const w = this.world
    const on = w.forking && !w.choosing
    this.root.classList.toggle('hidden', !on)
    if (!on) {
      this.shown = ''
      return
    }
    const plan = w.forkAuto
    const key = `${w.fork.region}|${plan ?? ''}|${w.viewFunds}`
    if (key === this.shown) return
    const first = this.shown === ''
    this.shown = key
    const auto = plan === null ? t('ui.fork.auto.pass') : t('ui.fork.auto.go', { name: t(forkKey(plan)) })
    this.root.setAttribute('aria-label', t('ui.fork.title'))
    tip(this.sign, `${t('ui.fork.title')}\n${auto}`)
    for (const pick of FORK_PICKS) {
      const { b, name, pay } = this.ways[pick]
      setText(name, t(forkKey(pick)))
      setText(pay, formatNumber(pick === 'vein' ? SIDE_FORK.vein.dna : w.viewFunds))
      tip(b, `${t(`ui.fork.tip.${pick}`)}\n${forkPay(w, pick)}${plan === pick ? `\n${auto}` : ''}`)
      b.classList.toggle('active', plan === pick)
    }
    tip(this.pass, t('ui.fork.pass'))
    this.pass.classList.toggle('active', plan === null)
    if (first) this.countdown(w.fork.left)
    this.place()
  }

  /** La barra se vacía sola, a su paso: una sola transición de principio a fin. */
  private countdown(seconds: number): void {
    const s = this.fill.style
    s.transition = 'none'
    s.transform = `scaleX(${seconds / SIDE_FORK.seconds})`
    void this.fill.offsetWidth
    s.transition = `transform ${seconds}s linear`
    s.transform = 'scaleX(0)'
  }

  /** Sobre el equipo, sin salirse de la ventana. */
  private place(): void {
    const w = this.world
    const px = window.innerWidth / Math.max(1, w.width)
    const wide = this.root.getBoundingClientRect().width
    const x = Math.max(MARGIN, Math.min(window.innerWidth - wide - MARGIN, (w.expedition.teamFrontX + 14 - w.view.px) * px - wide))
    this.root.style.left = `${x / w.settings.uiScale}px`
  }
}
