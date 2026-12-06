/** Preferencias del usuario. Se guardan junto con la partida. */
export interface Settings {
  /** Volumen maestro 0..1. */
  volume: number
  muted: boolean
  /** Interacción pasiva con teclado/ratón (energía del Ultimate). */
  activityEnabled: boolean
  openAtLogin: boolean
  /** Minutos sin actividad antes de acampar (Modo Campamento AFK). */
  afkMinutes: number
  /** Canal de Twitch (solo lectura) para los comandos del chat. '' = sin conectar. */
  twitchChannel: string
}

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  volume: 0.25,
  muted: false,
  activityEnabled: true,
  openAtLogin: false,
  afkMinutes: 5,
  twitchChannel: '',
}

export function sanitizeSettings(raw: unknown): Settings {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const volume = typeof r['volume'] === 'number' && Number.isFinite(r['volume']) ? r['volume'] : DEFAULT_SETTINGS.volume
  return {
    volume: Math.min(1, Math.max(0, volume)),
    muted: typeof r['muted'] === 'boolean' ? r['muted'] : DEFAULT_SETTINGS.muted,
    activityEnabled:
      typeof r['activityEnabled'] === 'boolean' ? r['activityEnabled'] : DEFAULT_SETTINGS.activityEnabled,
    openAtLogin: typeof r['openAtLogin'] === 'boolean' ? r['openAtLogin'] : DEFAULT_SETTINGS.openAtLogin,
    afkMinutes:
      typeof r['afkMinutes'] === 'number' && Number.isFinite(r['afkMinutes'])
        ? Math.min(60, Math.max(1, Math.round(r['afkMinutes'])))
        : DEFAULT_SETTINGS.afkMinutes,
    twitchChannel:
      typeof r['twitchChannel'] === 'string' && /^[a-z0-9_]{0,25}$/.test(r['twitchChannel'])
        ? r['twitchChannel']
        : DEFAULT_SETTINGS.twitchChannel,
  }
}
