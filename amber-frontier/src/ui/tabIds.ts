/** Pestañas de la Tableta, en su orden (también el de las teclas 1–7). */
export const TAB_IDS = ['map', 'team', 'park', 'lab', 'contracts', 'album', 'settings'] as const
export type TabId = (typeof TAB_IDS)[number]

/** (L4·88) Pestaña de una tecla numérica (null = ninguna). Por su sitio en el teclado: vale también en AZERTY. */
export function tabForKey(code: string): TabId | null {
  const m = /^(?:Digit|Numpad)([1-9])$/.exec(code)
  return (m && TAB_IDS[Number(m[1]) - 1]) ?? null
}
