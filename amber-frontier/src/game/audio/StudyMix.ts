/**
 * (L5·9) Mesa de ambiente para estudiar o trabajar: cinco capas que se mezclan a gusto, dos mezclas guardadas y cuándo suenan.
 * Aquí solo están los datos; el sonido lo pone `src/audio/StudyMixer.ts`.
 */
export type StudyLayer = 'rain' | 'fire' | 'sea' | 'cave' | 'breeze'
export const STUDY_LAYERS: readonly StudyLayer[] = ['rain', 'fire', 'sea', 'cave', 'breeze']
/** Nivel 0–1 de cada capa, en el orden de STUDY_LAYERS. */
export type StudyLevels = readonly [number, number, number, number, number]
/** Solo con la Vista Foco o un Pomodoro en marcha, o siempre. */
export type StudyWhen = 'focus' | 'always'
export const STUDY_WHEN: readonly StudyWhen[] = ['focus', 'always']

/** Mezclas de fábrica: tarde de lluvia junto al fuego, y una gruta con el bosque a la entrada. */
export const STUDY_PRESETS: readonly [StudyLevels, StudyLevels] = [[0.6, 0.4, 0, 0, 0], [0, 0, 0.15, 0.55, 0.45]]

function levels(v: unknown): StudyLevels | null {
  if (!Array.isArray(v) || v.length !== STUDY_LAYERS.length) return null
  const [a, b, c, d, e] = v.map((x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0))
  return [a ?? 0, b ?? 0, c ?? 0, d ?? 0, e ?? 0]
}

/** Dos mezclas guardadas; la que venga estropeada vuelve a la de fábrica. */
export function parseStudyPresets(v: unknown): readonly [StudyLevels, StudyLevels] {
  const [a, b]: unknown[] = Array.isArray(v) ? v : []
  return [levels(a) ?? STUDY_PRESETS[0], levels(b) ?? STUDY_PRESETS[1]]
}

export function sameLevels(a: StudyLevels, b: StudyLevels): boolean {
  return a.every((v, i) => Math.abs(v - (b[i] ?? 0)) < 0.005)
}
