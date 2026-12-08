import { t } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { renderStatsCard } from '../render/StatsCard'
import type { SpriteLibrary } from '../render/sprites/AssetLoader'
import { h } from './dom'
import type { ModalHost } from './Modal'

export interface CardExport {
  copyImage(dataUrl: string): Promise<boolean>
  savePng(dataUrl: string, name: string): Promise<boolean>
}

/** Modal con la Tarjeta RPG: copiar al portapapeles (IPC) o guardar como PNG. */
export function showStatsCardModal(
  modal: ModalHost,
  world: GameWorld,
  sprites: SpriteLibrary,
  exporter: CardExport | null,
  playClick: () => void,
): void {
  const card = renderStatsCard(world, sprites, Date.now())
  card.className = 'stats-card'
  const status = h('div', { class: 'muted small' }, exporter ? '' : t('card.desktopOnly'))
  const dataUrl = (): string => card.toDataURL('image/png')
  const name = `taskbar-hero-${new Date().toISOString().slice(0, 10)}`
  const setStatus = (text: string): void => {
    status.textContent = text
  }
  modal.show(
    'statsCard',
    t('card.title'),
    [card, status],
    [
      {
        label: t('card.copy'),
        primary: true,
        onClick: () => {
          playClick()
          if (!exporter) return
          void exporter.copyImage(dataUrl()).then((ok) => setStatus(t(ok ? 'card.copied' : 'card.copyFailed')))
        },
      },
      {
        label: t('card.save'),
        onClick: () => {
          playClick()
          if (!exporter) return
          void exporter.savePng(dataUrl(), name).then((ok) => setStatus(t(ok ? 'card.saved' : 'card.saveCanceled')))
        },
      },
    ],
    undefined,
    true,
  )
}
