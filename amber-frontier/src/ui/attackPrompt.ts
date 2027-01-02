import { t } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { HURT } from '../game/config'
import { SPECIES } from '../game/speciesCatalog'
import { iconImg } from '../render/IconArt'
import { button, el, setText, tip } from './dom'

/** Px (de ventana) que se deja a los lados. */
const MARGIN = 8

/**
 * «Cara a cara»: un animal va a cargar y hay unos segundos para elegir, huir o plantarle cara. Sale bajo la barra de arriba, sobre
 * el equipo, y se quita solo: si nadie elige, el equipo decide (su opción aparece marcada).
 */
export class AttackPrompt {
  readonly root: HTMLDivElement
  private readonly title = el('span', 'tb-strong')
  private readonly flee: HTMLButtonElement
  private readonly stand: HTMLButtonElement
  private readonly standText = document.createTextNode('')
  private readonly fleeText = document.createTextNode('')
  private readonly auto = el('div', 'attack-auto')
  private readonly time = el('div', 'attack-time')
  private readonly fill = el('div', 'attack-fill')
  private shown = ''

  constructor(parent: HTMLElement, private readonly world: GameWorld) {
    this.root = el('div', 'attack-box hidden')
    this.root.setAttribute('data-interactive', '')
    this.root.setAttribute('role', 'alertdialog')
    const head = el('div', 'attack-head')
    head.append(iconImg('stalk_face'), this.title)
    this.flee = button('', () => this.pick('flee'), 'expedition')
    this.flee.append(this.fleeText)
    this.stand = button('', () => this.pick('stand'), 'shield')
    this.stand.append(this.standText)
    const row = el('div', 'attack-row')
    row.append(this.flee, this.stand)
    this.time.append(this.fill)
    this.root.append(head, row, this.auto, this.time)
    parent.append(this.root)
  }

  private pick(what: 'flee' | 'stand'): void {
    this.world.chooseAttack(what)
    this.update()
  }

  relabel(): void {
    this.shown = ''
    this.update()
  }

  /** 4 Hz. */
  update(): void {
    const w = this.world
    const on = w.choosing
    this.root.classList.toggle('hidden', !on)
    if (!on) {
      this.shown = ''
      return
    }
    const k = w.expedition.stalk
    const f = k.fight
    const plan = k.planned(w.settings.onAttack)
    const odds = Math.round(f.odds * 100)
    const key = `${k.seed}|${plan}|${odds}`
    if (key !== this.shown) {
      const first = this.shown === ''
      this.shown = key
      setText(this.title, t('ui.attack.title', { name: SPECIES[k.species].name }))
      this.fleeText.data = t('ui.attack.flee')
      this.standText.data = t('ui.attack.stand', { n: odds })
      // Lo que se juegan: también en la ayuda, porque en una ventana pequeña no cabe a la vista.
      const what = w.haulText()
      const stake = what === '' ? '' : t('ui.attack.stake', { what })
      const more = stake === '' ? '' : `\n${stake}`
      tip(this.flee, t('ui.attack.fleeTip', { n: w.catchRisk }) + more)
      tip(this.stand, t('ui.attack.standTip', { n: f.need, p: Math.round(HURT.loss.wound * 100) }) + more)
      setText(this.auto, t(plan === 'flee' ? 'ui.attack.auto.flee' : 'ui.attack.auto.stand'))
      this.flee.classList.toggle('active', plan === 'flee')
      this.stand.classList.toggle('active', plan === 'stand')
      if (first) this.countdown(k.deadline)
      this.place()
    }
  }

  /** La barra se vacía sola, a su paso: una sola transición de principio a fin. */
  private countdown(seconds: number): void {
    const s = this.fill.style
    s.transition = 'none'
    s.transform = `scaleX(${seconds / Math.max(0.1, this.world.expedition.stalk.limit)})`
    void this.fill.offsetWidth
    s.transition = `transform ${seconds}s linear`
    s.transform = 'scaleX(0)'
  }

  /** Sobre el equipo, sin salirse de la ventana ni ponerse delante del animal si hay sitio. */
  private place(): void {
    const w = this.world
    const px = window.innerWidth / Math.max(1, w.width)
    const wide = this.root.getBoundingClientRect().width
    const right = (w.expedition.teamFrontX + 14 - w.view.px) * px
    const x = Math.max(MARGIN, Math.min(window.innerWidth - wide - MARGIN, right - wide))
    this.root.style.left = `${x / w.settings.uiScale}px`
  }
}
