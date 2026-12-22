import type { BiomeId, WeatherKind } from '../game/world/biomes'

/**
 * Paisajes sonoros adaptativos: ruido procedural filtrado con Web Audio (sin archivos). Capas de
 * lluvia tropical, viento del cañón, ceniza, olas y brisa de helechos cuyo volumen sigue al bioma y al clima con fundidos de ~2 s.
 * AudioContext y volumen propios; se silencia con el mute global y en los descansos del Pomodoro.
 * Solo trabaja cuando cambia el objetivo (se llama a 5 Hz, sin asignaciones si nada cambia).
 */
type Layer = 'rain' | 'wind' | 'embers' | 'waves' | 'breeze' | 'rumble' | 'sand' | 'steam'
const LAYERS: readonly Layer[] = ['rain', 'wind', 'embers', 'waves', 'breeze', 'rumble', 'sand', 'steam']

export interface AmbientTarget {
  /** Bioma de la expedición o 'park' en el Modo Parque. */
  biome: BiomeId | 'park'
  weather: WeatherKind
  /** (F3·30) De noche se suaviza la mezcla. */
  night: boolean
  enabled: boolean
  muted: boolean
  volume: number
  /** Descanso del Pomodoro o juego oculto/en pausa: silencio. */
  quiet: boolean
}

/**
 * Notas sueltas de cada lugar (un solo oscilador con envolvente): gotas de caverna en la Sima, trinos en el
 * Dosel y el Valle, burbujas minerales en el Pérmico y tintineo de cristales en el Salar.
 * `glide` < 1 cae de tono y > 1 sube; `notes` seguidas forman un trino; `chance` por llamada a 5 Hz.
 */
interface Blip { readonly min: number; readonly max: number; readonly glide: number; readonly len: number; readonly notes: number; readonly chance: number; readonly gain: number }
const BLIPS: Readonly<Partial<Record<BiomeId, Blip>>> = {
  geothermal_rift: { min: 900, max: 1800, glide: 0.45, len: 0.16, notes: 1, chance: 0.1, gain: 0.2 },
  primordial_canopy: { min: 1700, max: 3000, glide: 1.3, len: 0.09, notes: 3, chance: 0.045, gain: 0.09 },
  magnolia_vale: { min: 1400, max: 2300, glide: 1.18, len: 0.12, notes: 2, chance: 0.04, gain: 0.08 },
  permian_basin: { min: 190, max: 420, glide: 1.9, len: 0.13, notes: 2, chance: 0.14, gain: 0.2 },
  mirror_salt: { min: 2100, max: 3600, glide: 0.985, len: 0.7, notes: 1, chance: 0.05, gain: 0.07 },
}

/** Constante de tiempo de setTargetAtTime: ~2 s hasta el 95%. */
const FADE_TAU = 0.65

interface LayerNodes {
  gain: GainNode
  filter: BiquadFilterNode
  lfo: OscillatorNode | null
}

function mix(biome: BiomeId | 'park', weather: WeatherKind, night: boolean): Record<Layer, number> {
  const m: Record<Layer, number> = { rain: 0, wind: 0, embers: 0, waves: 0, breeze: 0, rumble: 0, sand: 0, steam: 0 }
  if (biome === 'fern_valley') m.breeze = 0.6
  if (biome === 'amber_canyon') {
    m.wind = 0.45
    m.embers = 0.2
  }
  if (biome === 'coral_lagoon') m.waves = 0.75
  // (F3·30) Manglar: agua que lame las raíces y brisa húmeda; boreal: viento frío; caldera: brasas y viento.
  if (biome === 'tar_marsh') {
    m.waves = 0.3
    m.breeze = 0.45
  }
  if (biome === 'frost_plateau') m.wind = 0.7
  if (biome === 'ash_peaks') {
    m.embers = 0.6
    m.wind = 0.25
  }
  // (L3·27) Sima Geotérmica: retumbo grave del magma que burbujea, brasas y gotas de caverna.
  if (biome === 'geothermal_rift') {
    m.rumble = 0.8
    m.embers = 0.35
  }
  // (L4·21–23) Dunas: arena que sisea en rachas; Dosel: hojas altas y goteo húmedo; Valle: brisa clara;
  // Pérmico: retumbo mineral y géiseres; Salar: viento limpio y orilla mansa.
  if (biome === 'ochre_dunes') {
    m.sand = 0.55
    m.wind = 0.4
  }
  if (biome === 'primordial_canopy') {
    m.breeze = 0.5
    m.rain = 0.1
  }
  if (biome === 'magnolia_vale') {
    m.breeze = 0.45
    m.waves = 0.15
  }
  if (biome === 'permian_basin') {
    m.steam = 0.6
    m.rumble = 0.45
    m.wind = 0.15
  }
  if (biome === 'mirror_salt') {
    m.wind = 0.35
    m.waves = 0.25
  }
  if (biome === 'park') m.breeze = 0.35
  if (weather === 'rain') {
    m.rain = 0.85
    m.breeze *= 0.5
  }
  if (weather === 'storm') {
    m.rain = 1
    m.wind = Math.max(m.wind, 0.5)
    m.breeze *= 0.3
  }
  if (weather === 'ash') m.embers = Math.max(m.embers, 0.7)
  if (weather === 'fog') m.breeze *= 0.6
  if (weather === 'aurora') {
    m.wind *= 0.5
    m.breeze = Math.max(m.breeze, 0.25)
  }
  // (L4·25) Climas de las islas exteriores.
  if (weather === 'sandstorm') {
    m.sand = 1
    m.wind = Math.max(m.wind, 0.75)
    m.breeze *= 0.2
  }
  if (weather === 'spores') m.breeze = Math.max(m.breeze, 0.4)
  if (weather === 'mineral') {
    m.wind = Math.max(m.wind, 0.5)
    m.steam = Math.max(m.steam, 0.35)
  }
  if (weather === 'eclipse') {
    // La fauna calla: solo queda el viento.
    m.breeze *= 0.3
    m.wind = Math.max(m.wind * 0.6, 0.2)
  }
  // De noche el viento amaina.
  if (night) {
    m.breeze *= 0.6
    m.wind *= 0.8
    m.sand *= 0.7
  }
  return m
}

export class AmbientSoundscape {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private crackle: GainNode | null = null
  private readonly nodes = new Map<Layer, LayerNodes>()
  private key = ''
  private embersLevel = 0
  private blip: Blip | null = null
  private blipFree = 0
  private drip: GainNode | null = null
  private dripOsc: OscillatorNode | null = null
  private silentSince = 0

  /** Llamar a 5 Hz. */
  update(t: AmbientTarget): void {
    const audible = t.enabled && !t.muted && !t.quiet && t.volume > 0
    const key = audible ? `${t.biome}|${t.weather}|${t.night ? 1 : 0}|${t.volume.toFixed(2)}` : 'off'
    if (key !== this.key) {
      this.key = key
      this.apply(audible, t)
    }
    if (audible) {
      this.scheduleCrackles()
      this.scheduleDrips()
    }
    else this.maybeSuspend()
  }

  dispose(): void {
    void this.ctx?.close()
    this.ctx = null
    this.nodes.clear()
  }

  private apply(audible: boolean, t: AmbientTarget): void {
    if (!audible && !this.ctx) return
    const ctx = this.ensure()
    if (!ctx || !this.master) return
    if (audible) {
      this.silentSince = 0
      if (ctx.state === 'suspended') void ctx.resume()
    } else this.silentSince = ctx.currentTime
    const now = ctx.currentTime
    this.master.gain.setTargetAtTime(audible ? t.volume * 0.5 : 0, now, FADE_TAU)
    const m = mix(t.biome, t.weather, t.night)
    for (const layer of LAYERS) {
      const n = this.nodes.get(layer)
      if (n) n.gain.gain.setTargetAtTime(audible ? m[layer] : 0, now, FADE_TAU)
    }
    this.embersLevel = audible ? m.embers : 0
    this.blip = audible && t.biome !== 'park' && t.weather !== 'eclipse' ? (BLIPS[t.biome] ?? null) : null
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    if (typeof AudioContext === 'undefined') return null
    const ctx = new AudioContext()
    this.ctx = ctx
    const master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    this.master = master
    // 2 s de ruido blanco en bucle compartido por todas las capas.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const make = (layer: Layer, type: BiquadFilterType, freq: number, q: number, lfoHz: number, lfoDepth: number, target: 'freq' | 'gain'): void => {
      const src = ctx.createBufferSource()
      src.buffer = buffer
      src.loop = true
      src.loopStart = Math.random()
      const filter = ctx.createBiquadFilter()
      filter.type = type
      filter.frequency.value = freq
      filter.Q.value = q
      const gain = ctx.createGain()
      gain.gain.value = 0
      let tail: AudioNode = filter
      let lfo: OscillatorNode | null = null
      if (lfoHz > 0) {
        lfo = ctx.createOscillator()
        lfo.frequency.value = lfoHz
        const depth = ctx.createGain()
        depth.gain.value = lfoDepth
        lfo.connect(depth)
        if (target === 'freq') depth.connect(filter.frequency)
        else {
          // Modulación de amplitud (olas): un VCA intermedio.
          const vca = ctx.createGain()
          vca.gain.value = 0.6
          depth.connect(vca.gain)
          filter.connect(vca)
          tail = vca
        }
        lfo.start()
      }
      src.connect(filter)
      tail.connect(gain)
      if (layer === 'embers') {
        const c = ctx.createGain()
        c.gain.value = 0
        gain.connect(c)
        c.connect(master)
        this.crackle = c
      } else gain.connect(master)
      src.start(0, Math.random() * 2)
      this.nodes.set(layer, { gain, filter, lfo })
    }
    make('rain', 'highpass', 1400, 0.5, 0, 0, 'freq')
    make('wind', 'lowpass', 420, 4, 0.13, 260, 'freq')
    make('embers', 'highpass', 2600, 1, 0, 0, 'freq')
    make('waves', 'lowpass', 520, 0.7, 0.09, 0.45, 'gain')
    make('breeze', 'bandpass', 900, 0.8, 0.07, 300, 'freq')
    // (L3·27) Burbujeo de magma: ruido muy grave con modulación lenta de amplitud.
    make('rumble', 'lowpass', 150, 1.2, 0.6, 0.5, 'gain')
    // (L4·21/23) Siseo de arena en rachas y chorros de géiser.
    make('sand', 'bandpass', 3400, 0.9, 0.17, 0.5, 'gain')
    make('steam', 'bandpass', 1900, 0.6, 0.11, 0.55, 'gain')
    // Gotas de caverna: un oscilador persistente con envolvente y caída de tono por gota.
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = 1400
    const dg = ctx.createGain()
    dg.gain.value = 0
    osc.connect(dg)
    dg.connect(master)
    osc.start()
    this.drip = dg
    this.dripOsc = osc
    return ctx
  }

  /** Chasquidos de brasa: picos cortos de ganancia programados por delante (sin timers propios). */
  private scheduleCrackles(): void {
    const ctx = this.ctx
    const c = this.crackle
    if (!ctx || !c || this.embersLevel <= 0) return
    const now = ctx.currentTime
    const count = Math.random() < this.embersLevel ? 1 + Math.floor(Math.random() * 2) : 0
    for (let i = 0; i < count; i++) {
      const at = now + Math.random() * 0.2
      c.gain.setValueAtTime(0, at)
      c.gain.linearRampToValueAtTime(0.9 + Math.random() * 0.6, at + 0.004)
      c.gain.exponentialRampToValueAtTime(0.001, at + 0.03 + Math.random() * 0.05)
    }
  }

  /** (L3·27, L4) Notas sueltas del lugar: envolvente y deslizamiento de tono programados por delante. */
  private scheduleDrips(): void {
    const ctx = this.ctx
    const g = this.drip
    const o = this.dripOsc
    const b = this.blip
    // Una nota larga no se pisa con la siguiente.
    if (!ctx || !g || !o || !b || ctx.currentTime < this.blipFree || Math.random() > b.chance) return
    let at = ctx.currentTime + Math.random() * 0.2
    let f = b.min + Math.random() * (b.max - b.min)
    for (let i = 0; i < b.notes; i++) {
      o.frequency.setValueAtTime(f, at)
      o.frequency.exponentialRampToValueAtTime(f * b.glide, at + b.len * 0.75)
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(b.gain * (0.8 + Math.random() * 0.5), at + 0.005)
      g.gain.exponentialRampToValueAtTime(0.0008, at + b.len)
      at += b.len * 1.25
      f *= 0.92 + Math.random() * 0.2
    }
    this.blipFree = at
  }

  /** Tras unos segundos en silencio se suspende el AudioContext (cero CPU). */
  private maybeSuspend(): void {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running' || this.silentSince === 0) return
    if (ctx.currentTime - this.silentSince > 4) void ctx.suspend()
  }
}
