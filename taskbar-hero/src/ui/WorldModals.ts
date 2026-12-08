import { t } from '../i18n'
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
  return hrs > 0 ? t('time.hm', { h: hrs, m: min }) : t('time.m', { m: min })
}

/** Modal de bienvenida con la recompensa offline. */
export function showOfflineModal(modal: ModalHost, world: GameWorld, reward: OfflineReward, playClick: () => void): void {
  modal.show(
    'offline',
    t('offline.title'),
    [
      h('div', { class: 'muted' }, t('offline.away', { time: formatDuration(reward.seconds) })),
      h('div', {}, t('offline.kills', { n: formatNumber(reward.kills) })),
      h('div', {}, t('offline.gold', { n: formatNumber(reward.gold) })),
    ],
    [
      {
        label: t('quests.claim'),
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
  const message = h('div', { class: 'small muted' }, t('merchant.leaves', { s: Math.ceil(m.timeLeft) }))
  modal.show(
    'merchant',
    t('merchant.title'),
    [
      h('div', {}, t('merchant.pitch')),
      h('div', { class: 'offer', style: `border-color:${color}` }, h('b', { style: `color:${color}` }, iconImg(SLOT_ICON[w.slot]), ` ${itemName(w)}`), h('div', { class: 'small muted' }, RARITIES[w.rarity].label), ...stats),
      h('div', {}, h('s', { class: 'muted' }, `${formatNumber(m.basePrice)}`), ' → ', h('b', { class: 'gold' }, t('common.gold', { n: formatNumber(m.price) })), ' (-40%)'),
      message,
    ],
    [
      {
        label: t('merchant.buy'),
        primary: true,
        onClick: () => {
          const result = world.buyMerchantOffer()
          if (result === 'ok') {
            playClick()
            modal.hide()
            return
          }
          message.textContent =
            t(result === 'gold' ? 'merchant.noGold' : result === 'full' ? 'merchant.full' : result === 'purist' ? 'vow.purist.blocked' : 'merchant.gone')
        },
      },
      { label: t('merchant.notNow'), onClick: () => modal.hide() },
    ],
  )
}
