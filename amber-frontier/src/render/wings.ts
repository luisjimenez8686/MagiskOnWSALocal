import { type DISTRICTS, WINGBEAT } from '../game/config'

/** Fotograma de vuelo: unos aletazos y un planeo con las alas horizontales, más largo cuanto mayor es el animal. */
export function wingFrame(phase: number, size: keyof typeof DISTRICTS.shown): number {
  const { fps, beats, glide } = WINGBEAT[size]
  const flap = (beats * WINGBEAT.frames) / fps
  const t = phase % (flap + glide)
  return t < flap ? WINGBEAT.level + Math.floor(t * fps) : WINGBEAT.level
}
