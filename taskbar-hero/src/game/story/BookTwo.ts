import type { TranslationKey } from '../../i18n'
import { asObj, int } from '../ExpansionState'
import type { PartialMods } from '../ExpansionMods'

/**
 * Libro Segundo: al obtener el Sello del Vacío el jugador escoge a quién confiar el Trono.
 * Decisión permanente (solo puede cambiarse tras otra Ascensión), con epílogo de Fray Ondo y título.
 * Lógica pura.
 */
export type BookTwoChoice = 'selene' | 'maela' | 'aldric'
export const BOOK_TWO_CHOICES: readonly BookTwoChoice[] = ['selene', 'maela', 'aldric']

export const BOOK_TWO_MODS: Readonly<Record<BookTwoChoice, PartialMods>> = {
  selene: { energyPct: 0.15, ultDmgPct: 0.1 },
  maela: { equipStatPct: 0.12, forgeCostPct: -0.15 },
  aldric: { hpPct: 0.15, armyDmgPct: 0.15 },
}

export interface BookTwoState {
  choice: BookTwoChoice | null
  /** Ascensiones contadas al decidir: se puede cambiar cuando haya una más. */
  choiceAscensions: number
}

export function newBookTwoState(): BookTwoState {
  return { choice: null, choiceAscensions: 0 }
}

export function parseBookTwo(v: unknown): BookTwoState {
  const o = asObj(v)
  const c = o['choice']
  return {
    choice: typeof c === 'string' && (BOOK_TWO_CHOICES as readonly string[]).includes(c) ? (c as BookTwoChoice) : null,
    choiceAscensions: int(o['choiceAscensions'], 0),
  }
}

/** ¿Se puede (re)decidir? Sin decisión, o con una Ascensión nueva desde la última. */
export function canChooseBookTwo(s: BookTwoState, sealed: boolean, ascensions: number): boolean {
  if (!sealed) return false
  return s.choice === null || ascensions > s.choiceAscensions
}

export function chooseBookTwo(s: BookTwoState, choice: BookTwoChoice, ascensions: number): void {
  s.choice = choice
  s.choiceAscensions = ascensions
}

export function bookTwoMods(s: BookTwoState): PartialMods {
  return s.choice ? BOOK_TWO_MODS[s.choice] : {}
}

export function choiceNameKey(c: BookTwoChoice): TranslationKey {
  return `book2.choice.${c}.name` as TranslationKey
}
export function choiceDescKey(c: BookTwoChoice): TranslationKey {
  return `book2.choice.${c}.desc` as TranslationKey
}
export function epilogueKey(c: BookTwoChoice): TranslationKey {
  return `book2.epilogue.${c}` as TranslationKey
}
export function titleKey(c: BookTwoChoice): TranslationKey {
  return `book2.title.${c}` as TranslationKey
}
