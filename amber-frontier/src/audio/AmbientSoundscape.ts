import type { BiomeId, WeatherKind } from '../game/world/biomes'
import { BED_RMS, BEDS, bakeBed, bakeCall, NATURE_RATE, VARIANTS, type Bed, type Call } from './nature'

/**
 * Paisaje sonoro: cada lugar suena a lo que tiene. Camas muy suaves (brisa, lluvia, brasas) y, encima,
 * sonidos sueltos en el estéreo: pájaros, ranas, olas, burbujas. Siempre por debajo de la música.
 *
 * AudioContext y volumen propios; se silencia con el mute global y en los descansos del Pomodoro. Los sonidos
 * se hornean al pedirlos por primera vez (uno por llamada) y en silencio el contexto se suspende.
 */
export interface AmbientTarget {
  /** Bioma de la expedición o 'park' en el Modo Parque. */
  biome: BiomeId | 'park'
  weather: WeatherKind
  /** (F3·30) De noche callan los pájaros y salen los grillos. */
  night: boolean
  enabled: boolean
  muted: boolean
  volume: number
  /** Descanso del Pomodoro o juego oculto/en pausa: silencio. */
  quiet: boolean
  /** (L4·81) Mezcla de la gramola (0–1): suena en cualquier lugar, también en los descansos. */
  rain: number
  fire: number
  sea: number
  /** Solo la callan el silencio general, la pausa y el equipo descansando en la base. */
  still: boolean
}

type Beds = Partial<Record<Bed, number>>
/** Un sonido suelto: cada cuántos segundos de media, con qué fuerza y a qué hora. */
interface Caller { readonly call: Call; readonly every: number; readonly gain: number; readonly when?: 'day' | 'night'; readonly fauna?: boolean }
interface Place { readonly beds: Beds; readonly callers: readonly Caller[] }

const day = (call: Call, every: number, gain = 1): Caller => ({ call, every, gain, when: 'day', fauna: true })
const night = (call: Call, every: number, gain = 1): Caller => ({ call, every, gain, when: 'night', fauna: true })
const any = (call: Call, every: number, gain = 1): Caller => ({ call, every, gain })

const PLACES: Readonly<Record<BiomeId | 'park', Place>> = {
  park: { beds: { leaves: 0.5, wind: 0.2 }, callers: [day('whistle', 8), day('trill', 15, 0.7), day('dove', 19, 0.9), night('owl', 24, 0.8)] },
  fern_valley: { beds: { leaves: 0.7, wind: 0.2 }, callers: [day('whistle', 7), day('trill', 12, 0.7), day('dove', 17), night('owl', 20, 0.8), night('frog', 12, 0.7)] },
  primordial_canopy: { beds: { leaves: 0.8 }, callers: [day('warble', 7), day('trill', 10, 0.7), day('dove', 15), any('drip', 9, 0.6), night('owl', 16), night('frog', 10, 0.7)] },
  magnolia_vale: { beds: { leaves: 0.5, wind: 0.15 }, callers: [day('warble', 8), day('whistle', 8), day('dove', 14), night('owl', 24, 0.7)] },
  amber_canyon: { beds: { wind: 0.7 }, callers: [any('gust', 18, 0.8), day('whistle', 26, 0.5), night('owl', 24, 0.7)] },
  ochre_dunes: { beds: { wind: 0.75 }, callers: [any('gust', 12), day('whistle', 34, 0.4)] },
  tar_marsh: { beds: { leaves: 0.3, crickets: 0.25 }, callers: [any('bubbles', 9, 0.7), any('drip', 11, 0.6), day('dove', 20, 0.7), { call: 'frog', every: 6, gain: 0.8, fauna: true }, night('owl', 22, 0.8)] },
  coral_lagoon: { beds: { deep: 1 }, callers: [any('bubbles', 4.5, 0.8), { call: 'song', every: 26, gain: 0.7, fauna: true }] },
  frost_plateau: { beds: { wind: 0.85 }, callers: [any('ice', 15, 0.8), any('crystal', 19, 0.5), any('gust', 22, 0.6)] },
  mirror_salt: { beds: { wind: 0.5 }, callers: [any('crystal', 9, 0.6), any('wave', 13, 0.5)] },
  ash_peaks: { beds: { fire: 0.8, rumble: 0.8, wind: 0.3 }, callers: [any('gust', 20, 0.6)] },
  geothermal_rift: { beds: { rumble: 1, fire: 0.4 }, callers: [any('drip', 5, 0.8), any('bubbles', 8, 0.8)] },
  permian_basin: { beds: { rumble: 0.7, wind: 0.3 }, callers: [any('geyser', 13), any('bubbles', 7, 0.8), { call: 'frog', every: 22, gain: 0.5, fauna: true }] },
}
/** Llamadas que añade el clima. */
const WEATHER_CALLERS: Readonly<Partial<Record<WeatherKind, readonly Caller[]>>> = {
  storm: [any('gust', 9)],
  sandstorm: [any('gust', 5)],
  mineral: [any('gust', 9, 0.8), any('crystal', 14, 0.4)],
  aurora: [any('crystal', 9, 0.6)],
  spores: [any('crystal', 13, 0.4)],
}
/** Cuánto se espacian los animales con cada clima (Infinity = callan). */
const FAUNA: Readonly<Record<WeatherKind, number>> = { clear: 1, rain: 3.5, storm: Infinity, fog: 1.8, ash: 3, aurora: 1.4, sandstorm: Infinity, spores: 1, mineral: 2.5, eclipse: Infinity }

/** Tope de la mezcla (volumen eficaz): se junte lo que se junte, el paisaje no tapa la música. */
const BED_BUDGET = 0.05

export function bedsFor(biome: BiomeId | 'park', weather: WeatherKind, isNight: boolean): Record<Bed, number> {
  const m: Record<Bed, number> = { wind: 0, leaves: 0, rain: 0, rumble: 0, fire: 0, crickets: 0, deep: 0, sea: 0, ...PLACES[biome].beds }
  // Bajo el agua la lluvia apenas se oye.
  const above = biome === 'coral_lagoon' ? 0.2 : 1
  if (weather === 'rain') {
    m.rain = 0.8 * above
    m.leaves *= 0.4
    m.rumble *= 0.6
    m.fire *= 0.6
  }
  if (weather === 'storm') {
    m.rain = above
    m.wind = Math.max(m.wind, 0.8 * above)
    m.leaves *= 0.3
    // La tormenta tapa lo demás en lugar de sumarse.
    m.rumble *= 0.4
    m.fire *= 0.4
  }
  if (weather === 'ash') m.fire = Math.max(m.fire, 0.4)
  if (weather === 'fog') m.leaves *= 0.5
  if (weather === 'sandstorm') {
    m.wind = Math.max(0.6, above)
    m.deep *= 0.5
    m.rumble *= 0.5
  }
  if (weather === 'mineral') m.wind = Math.max(m.wind, 0.7)
  if (weather === 'eclipse') m.wind = Math.max(m.wind, 0.4)
  if (isNight) {
    m.leaves *= 0.6
    m.wind *= 0.8
    if (m.leaves > 0 && weather !== 'storm' && weather !== 'eclipse') m.crickets = Math.max(m.crickets, weather === 'rain' ? 0.15 : 0.5)
  }
  let power = 0
  for (const b of BEDS) power += (m[b] * BED_RMS[b]) ** 2
  const over = Math.sqrt(power) / BED_BUDGET
  if (over > 1) for (const b of BEDS) m[b] /= over
  return m
}

/** Nivel general: con los ajustes de fábrica el paisaje queda claramente por debajo de la música. */
export const AMBIENT_LEVEL = 0.85
/** Constante de tiempo de los fundidos: unos 3 s de un lugar a otro. */
const FADE_TAU = 1

interface BedNodes { gain: GainNode; sources: AudioBufferSourceNode[]; level: number; offAt: number }

/** Mandos de la gramola → cama que mueven. El oído es logarítmico: a media carrera suena a la mitad, no a tope. */
export function mixFor(rain: number, fire: number, sea: number): Beds {
  return { rain: rain ** 1.6, fire: fire ** 1.6, sea: sea ** 1.6 }
}

export class AmbientSoundscape {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  /** Salida propia de la mezcla de la gramola: no depende del volumen del paisaje. */
  private mix: GainNode | null = null
  private readonly beds = new Map<Bed, BedNodes>()
  private readonly mixBeds = new Map<Bed, BedNodes>()
  private readonly buffers = new Map<string, AudioBuffer>()
  private key = ''
  private callers: readonly Caller[] = []
  /** Momento de la próxima llamada de cada animal o sonido suelto. */
  private due: number[] = []
  private wanted: Beds | null = null
  private mixKey = 'off'
  private mixWanted: Beds | null = null
  private silentSince = 0

  /** Llamar a 5 Hz. */
  update(t: AmbientTarget): void {
    const audible = t.enabled && !t.muted && !t.quiet && t.volume > 0
    const key = audible ? `${t.biome}|${t.weather}|${t.night ? 1 : 0}|${t.volume.toFixed(2)}` : 'off'
    const mixed = !t.muted && !t.still && t.rain + t.fire + t.sea > 0
    const mixKey = mixed ? `${t.rain.toFixed(2)}|${t.fire.toFixed(2)}|${t.sea.toFixed(2)}` : 'off'
    if (key !== this.key) {
      this.key = key
      this.apply(audible, t)
    }
    if (mixKey !== this.mixKey) {
      this.mixKey = mixKey
      this.applyMix(mixed, t)
    }
    if (audible) {
      this.tendBeds(this.beds, this.wanted, this.master)
      this.tendCallers()
    }
    // Al apagarla se sigue atendiendo hasta que se desvanece del todo.
    if (mixed || this.mixBeds.size > 0) this.tendBeds(this.mixBeds, this.mixWanted, this.mix)
    if (audible || mixed) this.silentSince = 0
    else this.maybeSuspend()
  }

  dispose(): void {
    void this.ctx?.close()
    this.ctx = null
    this.beds.clear()
    this.mixBeds.clear()
    this.buffers.clear()
  }

  private apply(audible: boolean, t: AmbientTarget): void {
    if (!audible && !this.ctx) return
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    const now = ctx.currentTime
    if (audible && ctx.state === 'suspended') void ctx.resume()
    this.master.gain.setTargetAtTime(audible ? t.volume * AMBIENT_LEVEL : 0, now, FADE_TAU)
    if (!audible) return
    this.wanted = bedsFor(t.biome, t.weather, t.night)
    const shy = FAUNA[t.weather]
    this.callers = [...PLACES[t.biome].callers, ...(WEATHER_CALLERS[t.weather] ?? [])]
      .filter((c) => (c.when === undefined || (c.when === 'night') === t.night) && !(c.fauna && shy === Infinity))
      .map((c) => (c.fauna ? { ...c, every: c.every * shy } : c))
    this.due = this.callers.map((c) => now + 1 + Math.random() * c.every)
  }

  private applyMix(on: boolean, t: AmbientTarget): void {
    if (!on && !this.ctx) return
    const ctx = this.ensure()
    if (!ctx || !this.mix) return
    if (on && ctx.state === 'suspended') void ctx.resume()
    this.mix.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, FADE_TAU * 0.6)
    this.mixWanted = on ? mixFor(t.rain, t.fire, t.sea) : {}
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    if (typeof AudioContext === 'undefined') return null
    const ctx = new AudioContext({ latencyHint: 'playback' })
    this.ctx = ctx
    const master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    this.master = master
    const mix = ctx.createGain()
    mix.gain.value = 0
    mix.connect(ctx.destination)
    this.mix = mix
    return ctx
  }

  private buffer(ctx: AudioContext, key: string, bake: () => Float32Array): AudioBuffer {
    let b = this.buffers.get(key)
    if (!b) {
      const data = bake()
      b = ctx.createBuffer(1, data.length, NATURE_RATE)
      b.copyToChannel(data as Float32Array<ArrayBuffer>, 0)
      this.buffers.set(key, b)
    }
    return b
  }

  /** Enciende la cama que falte (una por llamada), ajusta su nivel y apaga las que ya no se oyen. */
  private tendBeds(beds: Map<Bed, BedNodes>, wanted: Beds | null, out: GainNode | null): void {
    const { ctx } = this
    if (!ctx || !out || !wanted) return
    const now = ctx.currentTime
    let opened = false
    for (const bed of BEDS) {
      const level = wanted[bed] ?? 0
      let n = beds.get(bed)
      if (!n) {
        if (level <= 0 || opened) continue
        opened = true
        n = this.openBed(ctx, out, bed)
        beds.set(bed, n)
      }
      if (n.level !== level) {
        n.level = level
        n.gain.gain.setTargetAtTime(level, now, FADE_TAU)
        n.offAt = level > 0 ? 0 : now + FADE_TAU * 6
      } else if (n.offAt > 0 && now > n.offAt) {
        for (const s of n.sources) {
          s.stop()
          s.disconnect()
        }
        n.gain.disconnect()
        beds.delete(bed)
      }
    }
  }

  /** La misma cama a dos alturas del bucle, una a cada lado: estéreo ancho sin gastar el doble de memoria. */
  private openBed(ctx: AudioContext, master: GainNode, bed: Bed): BedNodes {
    const buf = this.buffer(ctx, bed, () => bakeBed(bed))
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(master)
    const at = Math.random() * buf.duration
    const sources = [-0.7, 0.7].map((side, i) => {
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const pan = ctx.createStereoPanner()
      pan.pan.value = side
      src.connect(pan)
      pan.connect(gain)
      src.start(0, (at + (i * buf.duration) / 2.3) % buf.duration)
      return src
    })
    return { gain, sources, level: 0, offAt: 0 }
  }

  /** Lanza los sonidos sueltos que tocan, cada uno en su sitio y a su distancia. */
  private tendCallers(): void {
    const { ctx, master } = this
    if (!ctx || !master) return
    const now = ctx.currentTime
    for (let i = 0; i < this.callers.length; i++) {
      const c = this.callers[i]
      if (!c || now < (this.due[i] ?? 0)) continue
      this.due[i] = now + c.every * (0.45 + Math.random() * 1.1)
      const v = Math.floor(Math.random() * VARIANTS)
      const src = ctx.createBufferSource()
      src.buffer = this.buffer(ctx, `${c.call}${v}`, () => bakeCall(c.call, v))
      src.playbackRate.value = c.call === 'crystal' ? 1 : 0.94 + Math.random() * 0.12
      const g = ctx.createGain()
      g.gain.value = c.gain * (0.4 + Math.random() * 0.6)
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.random() * 1.6 - 0.8
      src.connect(g)
      g.connect(pan)
      pan.connect(master)
      src.start(now + 0.02 + Math.random() * 0.15)
      src.onended = () => {
        src.disconnect()
        g.disconnect()
        pan.disconnect()
      }
      // Uno por llamada: nunca dos horneados seguidos ni dos animales a la vez.
      return
    }
  }

  /** Tras unos segundos en silencio se suspende el AudioContext (cero CPU). */
  private maybeSuspend(): void {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    if (this.silentSince === 0) this.silentSince = ctx.currentTime
    else if (ctx.currentTime - this.silentSince > 6) void ctx.suspend()
  }
}
