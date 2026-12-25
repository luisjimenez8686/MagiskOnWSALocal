/**
 * Formas del escudo y figuras del emblema, en su orden de guardado. Aparte para que el proceso principal pueda comprobar un
 * paquete cosmético sin cargar el resto del juego.
 */
export const SHIELD_IDS = ['round', 'heater', 'hex', 'banner'] as const
export type ShieldId = (typeof SHIELD_IDS)[number]

export const CREST_ICONS = ['amber', 'leaf', 'tooth', 'ammonite', 'claw', 'track'] as const
export type CrestIcon = (typeof CREST_ICONS)[number]
