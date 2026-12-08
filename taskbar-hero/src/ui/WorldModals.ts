import { iconImg, SLOT_ICON } from '../render/IconArt'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { formatStat, ITEM_STAT_KEYS, itemName, RARITIES } from '../game/items/ItemCatalog'
import type { OfflineReward } from '../game/progression/OfflineSystem'
import { h } from './dom'
import type { ModalHost } from './Modal'

function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600)
  const min = Math.floor((seconds % 3600) / 60)
  return hrs > 0 ? `${hrs} h ${min} min` : `${min} min`
}

/** Modal de bienvenida con la recompensa offline. */
export function showOfflineModal(modal: ModalHost, world: GameWorld, reward: OfflineReward, playClick: () => void): void {
  modal.show(
    'offline',
    'Mientras no estabas...',
    [
      h('div', { class: 'muted' }, `Estuviste fuera ${formatDuration(reward.seconds)}.`),
      h('div', {}, 'Tu héroe derrotó ', h('b', {}, formatNumber(reward.kills)), ' enemigos'),
      h('div', {}, 'y ganó ', h('b', { class: 'gold' }, `${formatNumber(reward.gold)} oro`), '.'),
    ],
    [
      {
        label: 'Reclamar',
        primary: true,
        onClick: () => {
          world.claimOffline()
          playClick()
          modal.hide()
        },
      },
    ],
    // Cerrar con la × también reclama: nunca se pierde la recompensa.
    () => world.claimOffline(),
  )
}

/** Micro-oferta del Mercader Ambulante. */
export function showMerchantModal(modal: ModalHost, world: GameWorld, playClick: () => void): void {
  const m = world.worldEvents.merchant
  if (!m || m.sold) return
  const w = m.offer
  const color = RARITIES[w.rarity].color
  const stats = ITEM_STAT_KEYS.map((k) => {
    const v = w.stats[k]
    return v === undefined ? null : h('div', { class: 'small' }, formatStat(k, v))
  })
  const message = h('div', { class: 'small muted' }, `Se marcha en ${Math.ceil(m.timeLeft)} s.`)
  modal.show(
    'merchant',
    'Mercader Ambulante',
    [
      h('div', {}, '"¡Oferta única, aventurero!"'),
      h('div', { class: 'offer', style: `border-color:${color}` }, h('b', { style: `color:${color}` }, iconImg(SLOT_ICON[w.slot]), ` ${itemName(w)}`), h('div', { class: 'small muted' }, RARITIES[w.rarity].label), ...stats),
      h('div', {}, h('s', { class: 'muted' }, `${formatNumber(m.basePrice)}`), ' → ', h('b', { class: 'gold' }, `${formatNumber(m.price)} oro`), ' (-40%)'),
      message,
    ],
    [
      {
        label: 'Comprar',
        primary: true,
        onClick: () => {
          const result = world.buyMerchantOffer()
          if (result === 'ok') {
            playClick()
            modal.hide()
            return
          }
          message.textContent =
            result === 'gold' ? 'No tienes suficiente oro.' : result === 'full' ? 'Inventario lleno: vende algo primero.' : 'El mercader ya se fue.'
        },
      },
      { label: 'Ahora no', onClick: () => modal.hide() },
    ],
  )
}
