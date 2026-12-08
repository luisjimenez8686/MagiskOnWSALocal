import type { GameWorld } from '../game/GameWorld'
import { formatNumber } from '../game/format'
import { MAX_PET_STAGE, PET_DEFS, PET_IDS, petStage, type PetEvolutionStage, type PetId } from '../game/entities/PetSystem'
import { t } from '../i18n'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

interface PetRow {
  name: HTMLElement
  desc: HTMLElement
  stage: HTMLElement
  btn: HTMLButtonElement
  feed: HTMLButtonElement
  note: HTMLElement
  sig: string
}

/**
 * Mascotas: desbloqueo con oro o Fragmentos de Alma, una activa a la vez y evolución con Trigo
 * (3 etapas; nunca toca las 4 h de reserva del Ejército).
 */
export class PetsSection {
  readonly el: HTMLElement
  private readonly rows = new Map<PetId, PetRow>()

  constructor(world: GameWorld, cb: UiCallbacks) {
    const list = h('div', { class: 'list' })
    for (const id of PET_IDS) {
      const btn = h('button', {
        class: 'small-btn',
        'data-interactive': '',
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
      const feed = h('button', {
        class: 'small-btn pet-feed',
        'data-interactive': '',
        onclick: () => {
          if (world.feedPet(id)) cb.playClick()
          this.refresh(world)
        },
      })
      const name = h('b', {})
      const stage = h('span', { class: 'pet-stage' })
      const desc = h('div', { class: 'muted small' })
      const note = h('div', { class: 'small pet-note' })
      this.rows.set(id, { name, desc, stage, btn, feed, note, sig: '' })
      list.append(
        h(
          'div',
          { class: 'pet-row' },
          h('div', { class: 'row' }, h('div', { class: 'grow' }, stage, name, desc), h('div', { class: 'col tight' }, btn, feed)),
          note,
        ),
      )
    }
    this.el = h('div', {}, h('div', { class: 'section' }, t('pets.title')), h('div', { class: 'muted small' }, t('pets.help')), list)
  }

  refresh(world: GameWorld): void {
    const p = world.progress
    const wheat = p.kingdom.wheat
    for (const [id, row] of this.rows) {
      const def = PET_DEFS[id]
      const unlocked = p.pets.unlocked.includes(id)
      const active = p.pets.active === id
      const stage: PetEvolutionStage = petStage(p.pets, id)
      const check = world.petFeedCheck(id)
      const sig = `${unlocked}|${active}|${stage}|${check.ok ? 'ok' : check.reason}|${check.cost}|${unlocked ? '' : p.gold >= def.cost || p.ascension.souls >= def.cost}|${Math.floor(wheat)}`
      if (sig === row.sig) continue
      row.sig = sig
      setText(row.name, t(`pets.stage.${id}.${stage}`))
      setText(row.stage, t(`pets.stageLabel.${stage}`))
      row.stage.dataset.stage = String(stage)
      setText(row.desc, t(`pets.effect.${id}.${stage}`))
      toggleClass(row.btn, 'active', active)
      toggleClass(row.btn, 'soul', !unlocked && def.currency === 'souls')
      if (unlocked) {
        setText(row.btn, active ? t('pets.active') : t('pets.activate'))
        setDisabled(row.btn, false)
      } else {
        const have = def.currency === 'gold' ? p.gold : p.ascension.souls
        setText(row.btn, `${formatNumber(def.cost)} ${def.currency === 'gold' ? t('pets.gold') : t('pets.souls')}`)
        setDisabled(row.btn, have < def.cost)
      }
      // Alimentar: solo mascotas desbloqueadas que aún no son Alfa/Ancestral.
      const canEvolve = unlocked && stage < MAX_PET_STAGE
      row.feed.hidden = !canEvolve
      if (canEvolve) {
        setText(row.feed, t('pets.feed', { wheat: formatNumber(check.cost) }))
        setDisabled(row.feed, !check.ok)
        row.feed.title = t(`pets.effect.${id}.${(stage + 1) as PetEvolutionStage}`)
      }
      let note = ''
      if (canEvolve && !check.ok) {
        if (check.reason === 'wheat') note = t('pets.noWheat', { need: formatNumber(check.cost - Math.floor(wheat)) })
        else if (check.reason === 'reserve') note = t('pets.reserve', { reserve: formatNumber(Math.ceil(check.reserve)) })
      }
      setText(row.note, note)
      row.note.hidden = note === ''
    }
  }
}
