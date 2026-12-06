import type { GameWorld } from '../game/GameWorld'
import { formatNumber } from '../game/format'
import { PET_DEFS, PET_IDS, type PetId } from '../game/entities/PetSystem'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

/** Mascotas: desbloqueo con oro o Fragmentos de Alma y una activa a la vez. */
export class PetsSection {
  readonly el: HTMLElement
  private readonly buttons = new Map<PetId, HTMLButtonElement>()

  constructor(world: GameWorld, cb: UiCallbacks) {
    const list = h('div', { class: 'list' })
    for (const id of PET_IDS) {
      const def = PET_DEFS[id]
      const btn = h('button', {
        class: 'small-btn',
        onclick: () => {
          const pets = world.progress.pets
          if (!pets.unlocked.includes(id)) {
            if (world.unlockPet(id)) cb.playClick()
          } else {
            world.setActivePet(pets.active === id ? null : id)
            cb.playClick()
          }
          this.refresh(world)
        },
      })
      this.buttons.set(id, btn)
      list.append(
        h('div', { class: 'row' }, h('div', { class: 'grow' }, h('b', {}, def.name), h('div', { class: 'muted small' }, def.description)), btn),
      )
    }
    this.el = h('div', {}, h('div', { class: 'section' }, 'Mascotas'), list)
  }

  refresh(world: GameWorld): void {
    const p = world.progress
    for (const [id, btn] of this.buttons) {
      const def = PET_DEFS[id]
      const unlocked = p.pets.unlocked.includes(id)
      const active = p.pets.active === id
      toggleClass(btn, 'active', active)
      toggleClass(btn, 'soul', !unlocked && def.currency === 'souls')
      if (unlocked) {
        setText(btn, active ? 'Activa ✓' : 'Activar')
        setDisabled(btn, false)
      } else {
        const have = def.currency === 'gold' ? p.gold : p.ascension.souls
        setText(btn, `${formatNumber(def.cost)} ${def.currency === 'gold' ? 'oro' : 'almas'}`)
        setDisabled(btn, have < def.cost)
      }
    }
  }
}
