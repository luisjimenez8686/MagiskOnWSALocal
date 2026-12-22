import { GROUND_Y } from '../game/config'
import type { BiomeId } from '../game/world/biomes'
import type { DayPhase } from '../game/world/DayNightSystem'

const FIREFLIES = 16
const EYES = 4

/**
 * (F3·25) Vida nocturna de la expedición: luciérnagas (no bajo el agua ni en la caldera), ojos que
 * brillan entre la maleza y parpadean, y linterna frontal del líder. Todo sale de fórmulas del tiempo:
 * ni estado ni asignaciones por frame.
 */
export class NightLifeRenderer {
  /** Detrás del equipo: ojos en el plano medio (parallax 0.45). */
  drawBack(ctx: CanvasRenderingContext2D, biome: BiomeId, phase: DayPhase, time: number, distance: number, width: number): void {
    if (phase !== 'night' && phase !== 'dusk') return
    if (biome === 'coral_lagoon' || biome === 'mirror_salt') return
    const span = width + 200
    for (let i = 0; i < EYES; i++) {
      // Parpadeo: cerrados una fracción corta de cada ciclo y apagados la mitad del tiempo.
      const cycle = (time * 0.35 + i * 0.73) % 4
      if (cycle > 2.2 || cycle % 1 < 0.08) continue
      const x = ((((i * 523 + 140) - distance * 0.45) % span) + span) % span - 100
      const y = GROUND_Y - 22 - ((i * 37) % 18)
      ctx.fillStyle = i % 2 ? '#fbbf24' : '#a3e635'
      ctx.fillRect(x | 0, y, 2, 1)
      ctx.fillRect((x | 0) + 5, y, 2, 1)
    }
  }

  /** Delante: luciérnagas y la linterna frontal del líder en `leadX`. */
  drawFront(ctx: CanvasRenderingContext2D, biome: BiomeId, phase: DayPhase, time: number, width: number, leadX: number, leadHeadY: number): void {
    if (phase !== 'night' && phase !== 'dusk') return
    const underwater = biome === 'coral_lagoon'
    if (phase === 'night') {
      // Haz de la linterna (bajo el agua también: foco de buceo).
      ctx.fillStyle = underwater ? 'rgba(186,230,253,0.10)' : 'rgba(254,249,195,0.10)'
      for (let k = 0; k < 6; k++) ctx.fillRect(leadX + 8 + k * 9, leadHeadY - k, 9, 6 + k * 3)
      ctx.fillStyle = '#fef9c3'
      ctx.fillRect(leadX + 6, leadHeadY + 1, 2, 2)
    }
    // Sin luciérnagas en roca, arena, azufre ni sal.
    if (underwater || biome === 'ash_peaks' || biome === 'geothermal_rift' || biome === 'ochre_dunes' || biome === 'permian_basin' || biome === 'mirror_salt') return
    for (let i = 0; i < FIREFLIES; i++) {
      const on = Math.sin(time * 2.1 + i * 1.7) > 0.1
      if (!on) continue
      const x = ((i * 211 + Math.sin(time * 0.6 + i) * 30 + time * 6) % width + width) % width
      const y = 70 + ((i * 53) % 46) + Math.sin(time * 1.3 + i * 0.9) * 5
      ctx.fillStyle = 'rgba(217,249,157,0.35)'
      ctx.fillRect((x | 0) - 1, (y | 0) - 1, 3, 3)
      ctx.fillStyle = '#ecfccb'
      ctx.fillRect(x | 0, y | 0, 1, 1)
    }
  }
}
