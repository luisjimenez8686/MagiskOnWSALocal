import type { MusicSystem, MusicTrack } from '../game/audio/MusicSystem'
import {
  bpmFor,
  composeBar,
  LOFI,
  midiToFreq,
  POMODORO_CADENCE,
  type BarPlan,
  type MusicMood,
} from '../game/audio/ProceduralLofi'

const MUSIC_DIR = `${import.meta.env.BASE_URL}assets/music/`
/** Planificador ligero: cada 250 ms programa lo que cae en el próximo segundo. */
const TICK_MS = 250
const LOOKAHEAD = 1.2

/** Lector de archivos locales (preload de Electron). null en el navegador. */
export type MusicFileReader = ((path: string) => Promise<Uint8Array | null>) | null

/**
 * Reproduce el estado declarativo de `MusicSystem` con Web Audio, en su PROPIO AudioContext y bus
 * (volumen de Música independiente de los efectos). Fundidos con linearRampToValueAtTime para no
 * dar chasquidos. La lógica (qué notas, cuándo pausar) vive en src/game/audio/.
 */
export class MusicPlayer {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  /** Bus del generador: filtro paso bajo cálido + eco del laúd. */
  private lofiBus: GainNode | null = null
  private lowpass: BiquadFilterNode | null = null
  private delayIn: GainNode | null = null
  private crackleGain: GainNode | null = null
  private crackleSrc: AudioBufferSourceNode | null = null
  private drone: { oscs: OscillatorNode[]; gain: GainNode; lfo: OscillatorNode } | null = null
  private timer: number | null = null
  private nextBarTime = 0
  private bar = 0
  private night = false
  /** (F6·49) Expedición = exploración; Parque = punteo tranquilo. Cambia en el siguiente compás. */
  mood: MusicMood = 'park'

  private audio: HTMLAudioElement | null = null
  private audioNode: MediaElementAudioSourceNode | null = null
  private blobUrl: string | null = null
  private loadedVersion = -1
  private loadedTrackId: string | null = null

  /** Lo que suena ahora mismo (puede ir por detrás del estado durante un fundido). */
  private active: 'generative' | 'local' | null = null
  private stopAt = 0
  private lastGain = -1
  private lastPlaying = false
  private seed = 1234567

  constructor(
    private readonly readFile: MusicFileReader,
    private readonly onTrackError: (track: MusicTrack) => void,
  ) {}

  private rng = (): number => {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    const Ctor = window.AudioContext
    if (!Ctor) return null
    const ctx = new Ctor()
    this.ctx = ctx
    const master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    this.master = master
    const lowpass = ctx.createBiquadFilter()
    lowpass.type = 'lowpass'
    lowpass.frequency.value = LOFI.lowpassDay
    lowpass.connect(master)
    this.lowpass = lowpass
    const bus = ctx.createGain()
    bus.gain.value = 1
    bus.connect(lowpass)
    this.lofiBus = bus
    // Eco sutil del laúd (380 ms, feedback 0.25).
    const delayIn = ctx.createGain()
    delayIn.gain.value = 0.3
    const delay = ctx.createDelay(1)
    delay.delayTime.value = LOFI.delaySeconds
    const fb = ctx.createGain()
    fb.gain.value = LOFI.delayFeedback
    delayIn.connect(delay)
    delay.connect(fb)
    fb.connect(delay)
    delay.connect(lowpass)
    this.delayIn = delayIn
    return ctx
  }

  /** Aplica el estado (se llama ~5 veces por segundo). */
  sync(music: MusicSystem, night: boolean, globalMuted: boolean): void {
    for (const e of music.events.splice(0)) if (e.type === 'cadence') this.cadence(music, globalMuted)
    const playing = music.playing
    if (!playing && !this.active) {
      this.lastPlaying = false
      return
    }
    const ctx = this.ensure()
    const master = this.master
    if (!ctx || !master) return
    if (ctx.state === 'suspended' && playing) void ctx.resume()
    this.setNight(night)
    const now = ctx.currentTime
    const target = playing && !globalMuted ? music.targetGain : 0
    const wanted = music.source

    if (playing) {
      // Cambio de fuente o de pista: fundido de salida y arranque de la nueva.
      const trackChanged = wanted === 'local' && music.trackVersion !== this.loadedVersion
      if (this.active !== wanted || trackChanged) {
        this.stopSources()
        this.active = wanted
        if (wanted === 'generative') this.startGenerative(ctx)
        else void this.startLocal(music)
        this.ramp(master, 0, now, 0.01)
        this.lastGain = -1
      }
      if (this.active === 'generative') this.setCrackle(music.prefs.musicCrackle)
      if (this.audio && this.audio.paused && this.active === 'local' && this.audio.src) void this.audio.play().catch(() => undefined)
      if (target !== this.lastGain || !this.lastPlaying) {
        this.ramp(master, target, now, music.fadeSeconds)
        this.lastGain = target
      }
      this.stopAt = 0
    } else if (this.lastPlaying) {
      this.ramp(master, 0, now, music.fadeSeconds)
      this.stopAt = now + music.fadeSeconds + 0.05
      this.lastGain = 0
    } else if (this.stopAt > 0 && now >= this.stopAt) {
      this.stopSources()
      this.active = null
      this.stopAt = 0
    }
    this.lastPlaying = playing
  }

  private ramp(g: GainNode, value: number, now: number, seconds: number): void {
    const p = g.gain
    p.cancelScheduledValues(now)
    p.setValueAtTime(p.value, now)
    p.linearRampToValueAtTime(value, now + Math.max(0.01, seconds))
  }

  private setNight(night: boolean): void {
    if (night === this.night || !this.ctx || !this.lowpass) return
    this.night = night
    this.lowpass.frequency.linearRampToValueAtTime(night ? LOFI.lowpassNight : LOFI.lowpassDay, this.ctx.currentTime + 2)
  }

  private stopSources(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer)
      this.timer = null
    }
    if (this.drone) {
      for (const o of this.drone.oscs) o.stop()
      this.drone.lfo.stop()
      this.drone.gain.disconnect()
      this.drone = null
    }
    this.setCrackle(false)
    if (this.audio) this.audio.pause()
  }

  // ---------- Generador lo-fi ----------

  private startGenerative(ctx: AudioContext): void {
    const bus = this.lofiBus
    if (!bus) return
    // Bordón: D2 + A2 en quinta justa con una modulación muy lenta.
    const gain = ctx.createGain()
    gain.gain.value = 0.05
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.08
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.018
    lfo.connect(lfoGain)
    lfoGain.connect(gain.gain)
    const oscs = [38, 45].map((m) => {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = midiToFreq(m)
      o.connect(gain)
      o.start()
      return o
    })
    lfo.start()
    gain.connect(bus)
    this.drone = { oscs, gain, lfo }
    this.nextBarTime = ctx.currentTime + 0.1
    this.timer = window.setInterval(() => this.schedule(), TICK_MS)
    this.schedule()
  }

  private schedule(): void {
    const ctx = this.ctx
    if (!ctx) return
    while (this.nextBarTime < ctx.currentTime + LOOKAHEAD) {
      const plan = composeBar(this.rng, this.bar, this.mood)
      const beat = 60 / bpmFor(this.night)
      this.playBar(ctx, plan, this.nextBarTime, beat)
      this.nextBarTime += beat * 4
      this.bar++
    }
    if (this.crackleGain && this.rng() < 0.35) this.crackle(ctx)
  }

  private playBar(ctx: AudioContext, plan: BarPlan, start: number, beat: number): void {
    // El bordón sigue la fundamental del acorde con un deslizamiento suave.
    if (this.drone) {
      const [a, b] = this.drone.oscs
      a?.frequency.setTargetAtTime(midiToFreq(plan.droneRoot), start, 0.4)
      b?.frequency.setTargetAtTime(midiToFreq(plan.droneRoot + 7), start, 0.4)
    }
    for (const n of plan.notes) this.pluck(ctx, midiToFreq(n.midi), start + n.beat * beat, n.length * beat, n.velocity)
  }

  /** Laúd/arpa: triangle con ataque suave y caída exponencial, con envío al eco. */
  private pluck(ctx: AudioContext, freq: number, at: number, length: number, velocity: number): void {
    const bus = this.lofiBus
    if (!bus) return
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.value = freq
    const env = ctx.createGain()
    const peak = 0.11 * velocity
    const end = at + Math.min(2.4, length + 0.9)
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(peak, at + 0.015)
    env.gain.exponentialRampToValueAtTime(0.0001, end)
    osc.connect(env)
    env.connect(bus)
    if (this.delayIn) env.connect(this.delayIn)
    osc.start(at)
    osc.stop(end + 0.05)
    osc.onended = () => {
      osc.disconnect()
      env.disconnect()
    }
  }

  // ---------- Fogata / vinilo ----------

  private setCrackle(on: boolean): void {
    const ctx = this.ctx
    if (!on) {
      if (this.crackleSrc) {
        this.crackleSrc.stop()
        this.crackleSrc.disconnect()
        this.crackleSrc = null
      }
      this.crackleGain?.disconnect()
      this.crackleGain = null
      return
    }
    if (this.crackleGain || !ctx || !this.master) return
    // Ruido marrón muy bajo (filtrado) en bucle.
    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
      d[i] = last * 3.5
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 900
    const g = ctx.createGain()
    g.gain.value = 0.1
    src.connect(filter)
    filter.connect(g)
    g.connect(this.master)
    src.start()
    this.crackleSrc = src
    this.crackleGain = g
  }

  /** Micro-crujido suave (chasquido de leña o de vinilo). */
  private crackle(ctx: AudioContext): void {
    const g = this.crackleGain
    if (!g) return
    const at = ctx.currentTime + this.rng() * 0.25
    const osc = ctx.createOscillator()
    osc.type = 'square'
    osc.frequency.value = 1800 + this.rng() * 2500
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(0.05 + this.rng() * 0.05, at + 0.002)
    env.gain.exponentialRampToValueAtTime(0.0001, at + 0.02)
    osc.connect(env)
    env.connect(g)
    osc.start(at)
    osc.stop(at + 0.03)
    osc.onended = () => {
      osc.disconnect()
      env.disconnect()
    }
  }

  // ---------- Pistas locales ----------

  private async startLocal(music: MusicSystem): Promise<void> {
    const ctx = this.ctx
    const master = this.master
    const track = music.currentTrack
    this.loadedVersion = music.trackVersion
    if (!ctx || !master || !track) return
    if (!this.audio) {
      const audio = new Audio()
      audio.preload = 'auto'
      audio.addEventListener('ended', () => music.onTrackEnded())
      this.audio = audio
      this.audioNode = ctx.createMediaElementSource(audio)
      this.audioNode.connect(master)
    }
    const audio = this.audio
    let url: string | null = null
    if (track.kind === 'bundled') url = `${MUSIC_DIR}${encodeURIComponent(track.ref)}`
    else if (this.readFile) {
      const bytes = await this.readFile(track.ref)
      if (bytes) url = URL.createObjectURL(new Blob([bytes as BlobPart]))
    }
    // ¿Cambió la pista mientras se leía el archivo? Descarta este resultado.
    if (this.loadedVersion !== music.trackVersion) {
      if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
      return
    }
    if (!url) {
      this.onTrackError(track)
      return
    }
    if (this.blobUrl) URL.revokeObjectURL(this.blobUrl)
    this.blobUrl = url.startsWith('blob:') ? url : null
    this.loadedTrackId = track.id
    audio.src = url
    audio.onerror = () => {
      if (this.loadedTrackId === track.id) this.onTrackError(track)
    }
    if (music.playing) void audio.play().catch(() => undefined)
  }

  // ---------- Cadencia del Jefe Pomodoro ----------

  /** 3 notas de arpa/campana (A4 → C5 → D5) por encima de la música. Respeta el silencio. */
  private cadence(music: MusicSystem, globalMuted: boolean): void {
    if (globalMuted || music.prefs.musicMuted || music.prefs.musicVolume <= 0) return
    const ctx = this.ensure()
    if (!ctx) return
    if (ctx.state === 'suspended') void ctx.resume()
    const vol = 0.22 * Math.max(0.3, music.prefs.musicVolume)
    const t = ctx.currentTime + 0.05
    for (const n of POMODORO_CADENCE) {
      for (const [mult, g] of [
        [1, 1],
        [2.76, 0.25],
      ] as const) {
        const osc = ctx.createOscillator()
        osc.type = mult === 1 ? 'triangle' : 'sine'
        osc.frequency.value = midiToFreq(n.midi) * mult
        const env = ctx.createGain()
        env.gain.setValueAtTime(0.0001, t + n.at)
        env.gain.linearRampToValueAtTime(vol * g, t + n.at + 0.01)
        env.gain.exponentialRampToValueAtTime(0.0001, t + n.at + 1.4)
        osc.connect(env)
        env.connect(ctx.destination)
        osc.start(t + n.at)
        osc.stop(t + n.at + 1.5)
        osc.onended = () => {
          osc.disconnect()
          env.disconnect()
        }
      }
    }
  }
}
