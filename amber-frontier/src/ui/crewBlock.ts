import { isSea } from '../game/world/biomes'
import { t, type TranslationKey } from '../i18n'
import { PETS, RELICS, VEHICLES } from '../game/config'
import { DRONE_MODES, PET_IDS, RELIC_IDS, RELIC_SLOTS, vehicleCost, type PetId } from '../game/crew/FieldCrew'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { SPECIES } from '../game/speciesCatalog'
import { iconImg } from '../render/IconArt'
import { button, el, section, setDisabled, setText, tip } from './dom'
import { dinoPortraitUrl, portraitImg } from './portraits'

/**
 * (L4·14–17) Preparativos de la expedición en la pestaña Equipo: reliquias (3 ranuras, sin coste), cría
 * acompañante, módulo del dron y mejoras del vehículo de campo.
 */
export function crewBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = el('div', 'tb-crew')
  const updaters: (() => void)[] = []

  // ---- reliquias
  const rel = section(t('ui.relics.title'), 'relic_amber_compass')
  rel.dataset['anchor'] = 'relics'
  rel.append(el('div', 'tb-small tb-muted', t('ui.relics.hint', { n: RELIC_SLOTS })))
  const slots = el('div', 'tb-slots')
  const slotBtns: HTMLButtonElement[] = []
  for (let i = 0; i < RELIC_SLOTS; i++) {
    const b = button('', () => {
      const id = world.crew.slots[i]
      if (id) world.toggleRelic(id)
    }, undefined, 'tb-slot')
    slotBtns.push(b)
    slots.append(b)
  }
  const count = el('div', 'tb-small tb-strong')
  rel.append(slots, count)
  let shown = ''
  updaters.push(() => {
    setText(count, t('ui.relics.count', { n: world.crew.relics.length, max: RELIC_IDS.length }))
    const key = world.crew.slots.join()
    if (key === shown) return
    shown = key
    slotBtns.forEach((b, i) => {
      const id = world.crew.slots[i] ?? null
      b.classList.toggle('active', id !== null)
      b.replaceChildren(...(id === null ? [] : [iconImg(`relic_${id}`)]), el('span', '', id === null ? t('ui.relics.empty') : t(`relic.${id}.name`)))
      tip(b, id === null ? '' : t('ui.relics.remove'))
      setDisabled(b, id === null)
    })
  })
  for (const id of RELIC_IDS) {
    const row = el('div', 'tb-row tb-relic')
    row.append(iconImg(`relic_${id}`, 'big'))
    const text = el('div', 'tb-grow')
    const goal = el('div', 'tb-small tb-muted')
    text.append(el('div', 'tb-small tb-strong', t(`relic.${id}.name`)), el('div', 'tb-small', t(`relic.${id}.fx`)), goal)
    const btn = button(t('ui.relics.equip'), () => world.toggleRelic(id))
    row.append(text, btn)
    rel.append(row)
    updaters.push(() => {
      const owned = world.crew.relics.includes(id)
      const on = world.crew.slots.includes(id)
      row.classList.toggle('locked', !owned)
      goal.hidden = owned
      btn.hidden = !owned
      if (!owned) {
        const { stat, need } = RELICS[id]
        setText(goal, t(`relic.goal.${stat}`, { n: need, v: formatNumber(Math.min(need, world.stats[stat])) }))
      }
      setText(btn, t(on ? 'ui.relics.remove' : 'ui.relics.equip'))
      btn.classList.toggle('active', on)
    })
  }

  // ---- cría acompañante
  const pets = section(t('ui.pet.title'), 'egg')
  pets.dataset['anchor'] = 'pets'
  pets.append(el('div', 'tb-small tb-muted', t('ui.pet.hint')))
  const petRow = el('div', 'tb-pets')
  const petNote = el('div', 'tb-small')
  const petBtn = (id: PetId | null): void => {
    const b = button('', () => world.setPet(id), undefined, 'tb-pet')
    if (id !== null) b.append(portraitImg(dinoPortraitUrl(id, false), 'tb-portrait-dino'))
    b.append(el('span', '', id === null ? t('ui.pet.none') : SPECIES[id].name))
    petRow.append(b)
    updaters.push(() => {
      b.classList.toggle('active', world.crew.pet === id)
      const ok = id === null || world.petAvailable(id)
      setDisabled(b, !ok)
      tip(b, id === null ? '' : ok ? t(`pet.${id}.fx`) : t('ui.pet.locked', { name: SPECIES[id].name }))
    })
  }
  petBtn(null)
  for (const id of PET_IDS) petBtn(id)
  pets.append(petRow, petNote)
  updaters.push(() => {
    const cur = world.crew.pet
    const next = PET_IDS.find((id) => !world.petAvailable(id))
    setText(petNote, cur !== null ? t(`pet.${cur}.fx`) : next !== undefined ? t('ui.pet.locked', { name: SPECIES[next].name }) : '')
    petNote.classList.toggle('tb-muted', cur === null || (PETS[cur].waterOnly && !isSea(world.expedition.biome)))
  })

  // ---- dron
  const drone = section(t('ui.drone.title'), 'drone_scan')
  const droneState = el('div', 'tb-small')
  const modes = el('div', 'tb-choice')
  const modeHint = el('div', 'tb-small tb-muted')
  for (const m of DRONE_MODES) {
    const b = button(t(`drone.${m}.name`), () => world.setDroneMode(m), `drone_${m}`)
    modes.append(b)
    updaters.push(() => {
      b.classList.toggle('active', world.crew.drone === m)
      setDisabled(b, !world.hasDrone)
    })
  }
  drone.append(droneState, modes, modeHint)
  updaters.push(() => {
    setText(droneState, world.hasDrone ? t('ui.crew.drone') : t('ui.crew.droneLocked', { n: world.atlas.totalSectors(), max: VEHICLES.droneSectors }))
    droneState.classList.toggle('tb-muted', !world.hasDrone)
    setText(modeHint, t(`drone.${world.crew.drone}.hint`))
  })

  // ---- vehículo
  const car = section(t('ui.vehicle.title'), 'vehicle')
  const level = el('div', 'tb-small tb-strong')
  const speed = el('div', 'tb-small')
  const next = el('div', 'tb-small tb-muted')
  const up = button('', () => world.upgradeVehicle())
  car.append(level, speed, next, up)
  updaters.push(() => {
    const v = world.crew.vehicle
    const cost = vehicleCost(world.crew)
    setText(level, t('ui.vehicle.level', { n: v, max: VEHICLES.upgrades.length, r: world.rationCap }))
    setText(speed, world.hasJeep ? t('ui.crew.jeep') : t('ui.crew.jeepLocked', { n: VEHICLES.jeepParkLevel }))
    speed.classList.toggle('tb-muted', !world.hasJeep)
    next.hidden = cost === null
    if (cost === null) setText(up, t('ui.max'))
    else {
      setText(next, t('ui.vehicle.next', { text: t(`vehicle.level.${v + 1}` as TranslationKey) }))
      setText(up, t('ui.vehicle.upgrade', { w: cost.wood, s: cost.stone }))
    }
    setDisabled(up, cost === null || world.resources.wood < cost.wood || world.resources.stone < cost.stone)
  })

  // (L5·1) Reliquias y mascota aparecen con la primera de cada una.
  if (world.panelShown('relics')) root.append(rel)
  if (world.panelShown('pets')) root.append(pets)
  root.append(drone, car)
  const update = (): void => {
    for (const u of updaters) u()
  }
  update()
  return { root, update }
}
