import { ONBOARDING } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { ONBOARD_STEPS } from '../game/progression/Routine'
import { t } from '../i18n'
import { button, el, setText } from './dom'

/**
 * (F6·44) Tutorial de 3 minutos en 4 pasos: abrir la Tableta, primera foto, visitar el Parque y
 * enfocar (Pomodoro o habilidad). La lógica avanza sola con lo que hace el jugador; aquí solo se
 * muestra la tarjeta con el paso actual y el botón de omitir.
 */
export class Coach {
  readonly root: HTMLDivElement
  private readonly title: HTMLDivElement
  private readonly text: HTMLDivElement
  private readonly dots: HTMLSpanElement[] = []
  private readonly skip: HTMLButtonElement
  private shown = -1

  constructor(parent: HTMLElement, private readonly world: GameWorld) {
    this.root = el('div', 'coach hidden')
    this.root.setAttribute('data-interactive', '')
    this.title = el('div', 'coach-step')
    this.text = el('div', 'tb-small')
    const dots = el('div', 'coach-dots')
    for (let i = 0; i < ONBOARDING.steps; i++) {
      const d = el('span')
      this.dots.push(d)
      dots.append(d)
    }
    this.skip = button('', () => world.skipOnboarding())
    const row = el('div', 'coach-row')
    row.append(dots, this.skip)
    this.root.append(this.title, this.text, row)
    parent.append(this.root)
    this.relabel()
  }

  relabel(): void {
    this.skip.textContent = t('coach.skip')
    this.shown = -1
    this.update()
  }

  /** 4 Hz. */
  update(): void {
    const r = this.world.routine
    // (L3·37) En una reunión no se muestra ningún aviso.
    const i = this.world.settings.meeting ? ONBOARDING.steps : r.state.onboard
    if (i === this.shown) return
    this.shown = i
    const step = ONBOARD_STEPS[i]
    this.root.classList.toggle('hidden', step === undefined)
    if (step === undefined) return
    setText(this.title, t('coach.title', { n: i + 1, max: ONBOARDING.steps }))
    setText(this.text, t(`coach.${step}`))
    this.dots.forEach((d, k) => d.classList.toggle('on', k <= i))
  }
}
