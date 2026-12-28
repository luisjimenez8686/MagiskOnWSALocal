import { REPUTATION } from '../game/config'
import { BIOMES, type PlayableBiomeId } from '../game/world/biomes'
import { t } from '../i18n'

/** Lo que pide una isla cerrada para abrirse. */
export function biomeLock(id: PlayableBiomeId): string {
  const b = BIOMES[id]
  if (id === 'geothermal_rift') return t('ui.map.riftLock')
  if (id === 'permian_basin') return t('ui.map.permianLock', { n: b.unlockExpeditions })
  return t('ui.map.unlockAfter', { n: b.unlockExpeditions }) + (id === 'coral_lagoon' ? ` ${t('ui.map.unlockStars', { n: REPUTATION.lagoonStars })}` : '')
}
