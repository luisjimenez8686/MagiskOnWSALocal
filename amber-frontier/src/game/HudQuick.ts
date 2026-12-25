/** (L4·84) Accesos rápidos de la barra: el jugador elige dos y el resto queda en la Tableta. */
export type HudAction = 'mode' | 'leader' | 'pomodoro' | 'focus' | 'peaceful' | 'meeting' | 'photo' | 'duck'
export const HUD_ACTIONS: readonly HudAction[] = ['mode', 'leader', 'pomodoro', 'focus', 'peaceful', 'meeting', 'photo', 'duck']
export type HudQuick = readonly [HudAction, HudAction]

const isHudAction = (v: unknown): v is HudAction => (HUD_ACTIONS as readonly unknown[]).includes(v)

/** Dos accesos distintos de la lista; con cualquier otra cosa, los de partida. */
export function parseHudQuick(v: unknown, fallback: HudQuick): HudQuick {
  if (!Array.isArray(v)) return fallback
  const [a, b]: unknown[] = v
  return isHudAction(a) && isHudAction(b) && a !== b ? [a, b] : fallback
}

/** Elige `a`: entra como el más reciente y sale el más antiguo. El que ya estaba se queda donde está. */
export function pickQuick(now: HudQuick, a: HudAction): HudQuick {
  return now.includes(a) ? now : [now[1], a]
}

/** Los que se ven: durante el tutorial, los dos de partida (sus pasos los nombran). */
export function shownQuick(chosen: HudQuick, onboarding: boolean, start: HudQuick): HudQuick {
  return onboarding ? start : chosen
}
