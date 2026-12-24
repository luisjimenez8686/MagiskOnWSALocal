import type { BiomeId } from '../game/world/biomes'
import type { DayPhase } from '../game/world/DayNightSystem'
import { GROUND_Y } from '../game/config'
import { drawMotion, motion, type Motion } from './Motion'
import { torchBeam } from './WeatherArt'

const FIREFLIES = 16
const EYES = 4
/** Biomas sin luciérnagas: agua, roca, arena, azufre y sal. */
const BARE: ReadonlySet<BiomeId> = new Set<BiomeId>(['coral_lagoon', 'ash_peaks', 'geothermal_rift', 'ochre_dunes', 'permian_basin', 'mirror_salt'])
const HALO: Motion = motion('glow', 0, 0, 13, 13, '#c8ff7a', { s: 2 })
const LENS: Motion = motion('glow', 0, 0, 22, 18, '#fff4c0', { s: 5 })

/**
 * (F3·25) Vida nocturna de la expedición: luciérnagas (no bajo el agua ni en la caldera), ojos que
 * brillan entre la maleza y parpadean, y linterna frontal del líder. Todo sale de fórmulas del tiempo:
 * ni estado ni asignaciones por frame.
 */
export class NightLifeRenderer {
  private beam: HTMLCanvasElement | null = null
  private diver: HTMLCanvasElement | null = null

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
      const look = Math.round(Math.sin(time * 0.6 + i))
      ctx.fillStyle = i % 2 ? '#fbbf24' : '#a3e635'
      ctx.fillRect(x | 0, y, 3, 2)
      ctx.fillRect((x | 0) + 6, y, 3, 2)
      ctx.fillStyle = '#0c1020'
      ctx.fillRect((x | 0) + 1 + look, y, 1, 2)
      ctx.fillRect((x | 0) + 7 + look, y, 1, 2)
    }
  }

  /** Delante: luciérnagas y la linterna frontal del líder en `leadX`. */
  drawFront(ctx: CanvasRenderingContext2D, biome: BiomeId, phase: DayPhase, time: number, width: number, leadX: number, leadHeadY: number, face: 1 | -1, lamp: boolean): void {
    if (phase !== 'night' && phase !== 'dusk') return
    if (phase === 'night' && lamp) {
      // Haz de la linterna (bajo el agua también: foco de buceo).
      const wet = biome === 'coral_lagoon'
      const img = wet ? (this.diver ??= torchBeam('#bae6fd')) : (this.beam ??= torchBeam('#fff2b0'))
      ctx.save()
      ctx.translate(leadX, leadHeadY + 2)
      ctx.scale(face, 1)
      ctx.drawImage(img, 7, -19)
      drawMotion(ctx, LENS, 7, time)
      ctx.fillStyle = '#fffbe0'
      ctx.fillRect(6, -1, 2, 2)
      ctx.restore()
    }
    if (BARE.has(biome)) return
    for (let i = 0; i < FIREFLIES; i++) {
      const on = Math.sin(time * 2.1 + i * 1.7)
      if (on <= 0.1) continue
      const x = ((i * 211 + Math.sin(time * 0.6 + i) * 30 + time * 6) % width + width) % width
      const y = Math.round(70 + ((i * 53) % 46) + Math.sin(time * 1.3 + i * 0.9) * 5)
      ctx.translate(0, y)
      drawMotion(ctx, HALO, Math.round(x), time)
      ctx.translate(0, -y)
      ctx.globalAlpha = Math.min(1, on * 1.6)
      ctx.fillStyle = '#f4ffcc'
      ctx.fillRect(x | 0, y, 1, 1)
      ctx.globalAlpha = 1
    }
  }
}
