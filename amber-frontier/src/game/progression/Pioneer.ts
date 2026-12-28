import type { ArchiveState } from '../endgame/Endgame'
import type { Crest } from './Livery'

/**
 * (L5·93) Obsequio «Pionero de la Demo»: quien abre en el juego completo una partida empezada en la demo recibe, una sola vez,
 * un marco de fotografía y un emblema que no se consiguen de otra forma. Va en el archivo histórico, así que sobrevive a la
 * Nueva Reserva: 0 no lo tiene, 1 lo tiene y la Dra. Mar Arce aún no ha salido a saludar, 2 ya saludó.
 */
export const PIONEER = { none: 0, given: 1, greeted: 2 } as const

/** Referencia del emblema en `livery.pack`, como si viniera de un paquete propio del juego. */
export const PIONEER_CREST = 'demo/pioneer'

/** Una brújula sobre azul noche: `#` cuerpo, `+` luz, `-` sombra. */
const COMPASS: readonly string[] = [
  '...+####...',
  '.+#..+..#-.',
  '.#...+...#.',
  '+...++#...-',
  '#...++#...#',
  '#+++++----#',
  '#...#--...#',
  '#...#--...-',
  '.#...-...#.',
  '.-#..-..#-.',
  '...####-...',
]
const ART: Crest = { shield: 'hex', icon: 'amber', field: 0, mark: 1, art: { field: '#1f3a63', mark: '#f7c65a', figure: COMPASS } }

export const isPioneer = (a: Pick<ArchiveState, 'pioneer'>): boolean => a.pioneer > PIONEER.none

/** Emblema propio del juego con esa referencia, si se ha ganado. */
export const ownCrest = (key: string, a: Pick<ArchiveState, 'pioneer'>): Crest | null => (key === PIONEER_CREST && isPioneer(a) ? ART : null)
