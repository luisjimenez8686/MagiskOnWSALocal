import type { MusicSystem, MusicTrack } from '../game/audio/MusicSystem'
import { Composer, lightNotes, PLAIN_AIR, SCORE, type Mood, type Note, type ParkAir } from '../game/audio/Score'
import type { MusicScene, Voice } from '../game/audio/Themes'
import { BAKE_RATE, INSTRUMENTS, roomImpulse } from './instruments'
import { Limiter } from './Limiter'
import { SampleBank } from './SampleBank'

const MUSIC_DIR = `${import.meta.env.BASE_URL}assets/music/`
/** Planificador ligero: cada 250 ms programa lo que cae en el próximo segundo y medio. */
const TICK_MS = 250
const LOOKAHEAD = 1.6
/** Silencio tras el fundido antes de dormir el audio (s): lo que tarda en apagarse el eco. */
const QUIET_SECONDS = 4

/** Mezcla general. De que nunca sature se encarga el limitador (`Limiter.ts`). */
const MIX = {
  out: 3,
  wet: 1,
  /** Filtro de toda la música: de noche se apaga el brillo. */
  toneDay: 9000,
  toneNight: 4600,
} as const

/** Una pieza sonando: su propia salida seca y su envío a la sala, para poder fundirla entera. */
interface SceneVoice {
  composer: Composer
  dry: GainNode
  wet: GainNode
  buses: Map<Voice, GainNode>
  nextBarTime: number
}

/** Lector de archivos locales (preload de Electron). null en el navegador. */
export type MusicFileReader = ((path: string) => Promise<Uint8Array | null>) | null

/**
 * Toca el estado declarativo de `MusicSystem` con Web Audio, en su PROPIO AudioContext y bus (volumen de
 * Música independiente de los efectos). Las notas las decide `Composer` (src/game/audio/Score.ts); los
 * instrumentos se hornean en `instruments.ts`. En silencio, el contexto se suspende: cero CPU.
 */
export class MusicPlayer {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private tracks: AudioContext | null = null
  private tracksGain: GainNode | null = null
  /** (L5·90) Última puerta de la banda sonora y la de las pistas del jugador: se turnan, así que comparten techo. */
  private limiter: Limiter | null = null
  private tracksLimiter: Limiter | null = null
  private top = 1
  private heard: MusicScene | null = null
  private entersAt = 0
  /** Entrada seca y entrada de la sala, comunes a todas las piezas. */
  private bus: GainNode | null = null
  private room: ConvolverNode | null = null
  private wet: GainNode | null = null
  private saving = false
  private tone: BiquadFilterNode | null = null
  private bank: SampleBank | null = null
  /** Pieza que suena; la saliente se funde y se retira sola (`retire`). */
  private voice: SceneVoice | null = null
  private timer: number | null = null
  private night = false
  /** Lugar actual: al cambiar, fundido cruzado entre las dos piezas. */
  scene: MusicScene = 'sanctuary'
  /** Lo que pasa en el juego: la música lo nota en el siguiente compás. */
  mood: Mood = 'calm'
  /** Tensión del combate (0–1): decide cuántos instrumentos tocan. */
  tension = 0
  /** (L4·82) Nivel de la capa del Hito Apex (0–1). */
  apex = 0
  /** (L5·80) Con batería: menos notas a la vez y sin la sala, que es lo que más cuesta calcular. */
  light = false
  /** (L5·82) Lluvia y fiesta en el Parque: las piezas de paseo se arreglan según el día. */
  air: ParkAir = PLAIN_AIR
  /** (L5·85) La siguiente favorita, para tener sus instrumentos listos, y a quién avisar cuando la pieza da su vuelta. */
  upNext: MusicScene | null = null
  onTurn: () => MusicScene | null = () => null
  /** Los efectos están apagados: el fin del Pomodoro lo marca la música con tres notas. */
  chime = false

  private audio: HTMLAudioElement | null = null
  private audioNode: MediaElementAudioSourceNode | null = null
  private blobUrl: string | null = null
  private loadedVersion = -1
  private loadedTrackId: string | null = null

  /** Lo que suena ahora mismo (puede ir por detrás del estado durante un fundido). */
  private active: 'generative' | 'local' | null = null
  private stopAt = 0
  /** Desde cuándo no se oye nada (reloj del audio), o 0. */
  private quietSince = 0
  private lastGain = -1
  private lastPlaying = false
  private seed = (Date.now() ^ 0x5bd1e995) >>> 0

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
    // (L4·95) Es música de fondo: bloques largos, muchos menos despertares del procesador.
    // A la frecuencia de las muestras: suena igual y la sala cuesta menos de la mitad.
    const ctx = new Ctor({ latencyHint: 'playback', sampleRate: BAKE_RATE })
    this.ctx = ctx
    this.bank = new SampleBank(ctx)
    this.limiter = new Limiter(ctx)
    this.limiter.ceiling = this.top
    const master = ctx.createGain()
    master.gain.value = 0
    master.connect(this.limiter.input)
    this.master = master
    const tone = ctx.createBiquadFilter()
    tone.type = 'lowpass'
    tone.frequency.value = MIX.toneDay
    tone.Q.value = 0.5
    tone.connect(master)
    this.tone = tone
    const bus = ctx.createGain()
    bus.gain.value = MIX.out
    bus.connect(tone)
    this.bus = bus
    // La sala: lo que deja flotando cada nota.
    const room = ctx.createConvolver()
    const [l, r] = roomImpulse(ctx.sampleRate)
    const impulse = ctx.createBuffer(2, l.length, ctx.sampleRate)
    impulse.copyToChannel(l as Float32Array<ArrayBuffer>, 0)
    impulse.copyToChannel(r as Float32Array<ArrayBuffer>, 1)
    room.buffer = impulse
    const wet = ctx.createGain()
    wet.gain.value = MIX.wet
    room.connect(wet)
    wet.connect(bus)
    this.room = room
    this.wet = wet
    return ctx
  }

  /** Las pistas del jugador van aparte, a la frecuencia de su equipo: sin tocarles la calidad. */
  private ensureTracks(): AudioContext | null {
    if (this.tracks) return this.tracks
    const Ctor = window.AudioContext
    if (!Ctor) return null
    const ctx = new Ctor({ latencyHint: 'playback' })
    const gain = ctx.createGain()
    gain.gain.value = 0
    this.tracksLimiter = new Limiter(ctx)
    this.tracksLimiter.ceiling = this.top
    gain.connect(this.tracksLimiter.input)
    this.tracks = ctx
    this.tracksGain = gain
    return ctx
  }

  /** (L5·89) Pieza que se está oyendo de verdad: al cambiar, la nueva cuenta desde su primer compás. */
  get sounding(): MusicScene | null {
    const { ctx, voice } = this
    if (!ctx || !voice || this.active !== 'generative' || ctx.state !== 'running' || this.lastGain <= 0) return null
    if (ctx.currentTime >= this.entersAt && this.bank?.ready(voice.composer.scene, this.action)) this.heard = voice.composer.scene
    return this.heard
  }

  /** (L5·90) Hasta dónde puede llegar la música. */
  set ceiling(v: number) {
    this.top = v
    if (this.limiter) this.limiter.ceiling = v
    if (this.tracksLimiter) this.tracksLimiter.ceiling = v
  }

  /** Aplica el estado (se llama ~5 veces por segundo). */
  sync(music: MusicSystem, night: boolean, globalMuted: boolean): void {
    for (const e of music.events.splice(0)) if (e.type === 'cadence' && this.chime) this.cadence(music, globalMuted)
    const playing = music.playing
    if (!playing && !this.active) {
      this.lastPlaying = false
      return
    }
    // En silencio no se abre nada: ni el audio ni las muestras.
    if (!this.active && (globalMuted || music.targetGain <= 0)) {
      this.lastPlaying = false
      return
    }
    const wanted = music.source
    const local = wanted === 'local'
    const ctx = local ? this.ensureTracks() : this.ensure()
    const master = local ? this.tracksGain : this.master
    if (!ctx || !master) return
    const target = playing && !globalMuted ? music.targetGain : 0
    // (L4·95) En silencio (volumen a cero, el equipo en la base) no se calcula nada: se duerme al acabar el fundido.
    if (target > 0) {
      this.quietSince = 0
      if (ctx.state === 'suspended') void ctx.resume()
    } else if (playing && ctx.state === 'running') {
      if (this.quietSince === 0) this.quietSince = ctx.currentTime
      else if (ctx.currentTime - this.quietSince > music.fadeSeconds + QUIET_SECONDS) void ctx.suspend()
    }
    this.setNight(night)
    this.setSaving(this.light)
    const now = ctx.currentTime
    if (playing) {
      // Cambio de fuente o de pista: fundido de salida y arranque de la nueva.
      const trackChanged = wanted === 'local' && music.trackVersion !== this.loadedVersion
      if (this.active !== wanted || trackChanged) {
        this.stopSources()
        this.active = wanted
        this.quietSince = 0
        // La otra fuente se duerme en cuanto se apaga.
        const other = local ? this.ctx : this.tracks
        if (other) window.setTimeout(() => {
          if (this.active === wanted) void other.suspend()
        }, 400)
        if (wanted === 'generative') this.startGenerative(ctx)
        else void this.startLocal(music)
        this.ramp(master, 0, now, 0.01)
        this.lastGain = -1
      }
      if (this.active === 'generative' && this.voice && this.voice.composer.scene !== this.scene) this.crossfade(ctx)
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
    } else if (this.stopAt > 0 && (now >= this.stopAt || ctx.state === 'suspended')) {
      this.stopSources()
      this.active = null
      this.stopAt = 0
      void this.ctx?.suspend()
      void this.tracks?.suspend()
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
    if (night === this.night || !this.ctx || !this.tone) return
    this.night = night
    this.tone.frequency.setTargetAtTime(night ? MIX.toneNight : MIX.toneDay, this.ctx.currentTime, 2)
  }

  /** La sala se apaga poco a poco y, ya en silencio, se desenchufa: así deja de calcularse. */
  private setSaving(on: boolean): void {
    const { ctx, wet, bus } = this
    if (on === this.saving || !ctx || !wet || !bus) return
    this.saving = on
    if (!on) wet.connect(bus)
    this.ramp(wet, on ? 0 : MIX.wet, ctx.currentTime, SAVING_SECONDS)
    if (on) window.setTimeout(() => {
      if (this.saving) wet.disconnect()
    }, (SAVING_SECONDS + 0.5) * 1000)
  }

  private stopSources(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer)
      this.timer = null
    }
    if (this.voice && this.ctx) this.retire(this.ctx, this.voice, 0.05)
    this.voice = null
    if (this.audio) this.audio.pause()
  }

  // ---------- Banda sonora ----------

  private startGenerative(ctx: AudioContext): void {
    this.voice = this.openVoice(ctx, 0.01)
    this.timer = window.setInterval(() => this.schedule(), TICK_MS)
    this.schedule()
  }

  /**
   * Cambio de pieza (L5·85): la que suena termina su compás y la nueva entra justo en la barra siguiente, mientras la anterior se
   * apaga con su eco. Hasta que sus instrumentos estén listos no se corta nada. Solo una contención no espera al compás.
   */
  private crossfade(ctx: AudioContext): void {
    const old = this.voice
    this.bank?.prepare(this.scene, this.action)
    if (!this.bank?.ready(this.scene, this.action)) return
    const at = old && this.mood !== 'boss' ? Math.max(old.nextBarTime, ctx.currentTime + 0.1) : ctx.currentTime + 0.1
    this.voice = this.openVoice(ctx, SCORE.enterSeconds, at)
    if (old) this.retire(ctx, old, SCORE.crossfadeSeconds, at)
    this.schedule()
  }

  /** ¿Suena la cara de acción de la pieza? */
  private get action(): boolean {
    return this.mood === 'field' || this.mood === 'boss'
  }

  /** Una pieza lista para empezar en `at`: asoma un instante antes de su primer compás, ya casi abierta cuando suena. */
  private openVoice(ctx: AudioContext, fade: number, at = ctx.currentTime + fade * 0.4 + 0.1): SceneVoice | null {
    const { bus, room } = this
    if (!bus || !room) return null
    this.bank?.prepare(this.scene, this.action)
    const from = Math.max(ctx.currentTime, at - fade * 0.4)
    const open = (to: AudioNode): GainNode => {
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, from)
      g.gain.linearRampToValueAtTime(1, from + fade)
      g.connect(to)
      return g
    }
    this.entersAt = at
    return { composer: new Composer(this.rng, this.scene), dry: open(bus), wet: open(room), buses: new Map(), nextBarTime: at }
  }

  /** Apaga una pieza en `fade` segundos desde `at` y suelta sus nodos (las notas ya programadas se funden con ella). */
  private retire(ctx: AudioContext, v: SceneVoice, fade: number, at = ctx.currentTime): void {
    const wait = Math.max(0, at - ctx.currentTime)
    for (const g of [v.dry, v.wet]) {
      if (wait < 0.05) this.ramp(g, 0, ctx.currentTime, fade)
      else {
        // Si aún estaba asomando, acaba de hacerlo; luego se va.
        g.gain.setValueAtTime(1, Math.max(at, ctx.currentTime + SCORE.enterSeconds))
        g.gain.linearRampToValueAtTime(0, Math.max(at, ctx.currentTime + SCORE.enterSeconds) + fade)
      }
    }
    window.setTimeout(() => {
      for (const b of v.buses.values()) b.disconnect()
      v.dry.disconnect()
      v.wet.disconnect()
    }, (wait + SCORE.enterSeconds + fade + 0.3) * 1000)
  }

  private schedule(): void {
    const { ctx, voice: v, bank } = this
    if (!ctx || !v || !bank) return
    bank.prepare(v.composer.scene, this.action)
    if (!bank.ready(v.composer.scene, this.action)) {
      v.nextBarTime = Math.max(v.nextBarTime, ctx.currentTime + 0.2)
      return
    }
    // Con lo suyo listo, se van preparando los instrumentos de la siguiente favorita.
    if (this.upNext) bank.prepare(this.upNext, false)
    // Tras una suspensión larga (equipo dormido) no se recupera lo perdido: se sigue desde ahora.
    if (v.nextBarTime < ctx.currentTime - 0.5) v.nextBarTime = ctx.currentTime + 0.1
    while (v.nextBarTime < ctx.currentTime + LOOKAHEAD) {
      // (L5·85) Acabó su vuelta (y su silencio): la siguiente favorita entra en este mismo compás.
      const turn = v.composer.turned ? this.onTurn() : null
      if (turn !== null && turn !== v.composer.scene) {
        this.scene = turn
        this.crossfade(ctx)
        if (this.voice !== v) return
      }
      const bar = v.composer.next(this.mood, this.night, this.tension, this.apex, this.air)
      for (const n of this.light ? lightNotes(bar.notes) : bar.notes) this.play(ctx, v, n, v.nextBarTime, bar.beatSeconds)
      v.nextBarTime += bar.beats * bar.beatSeconds
    }
  }

  /** Canal de un instrumento dentro de la pieza: nivel, sitio en el estéreo y envío a la sala. */
  private busOf(ctx: AudioContext, v: SceneVoice, voice: Voice): GainNode {
    const known = v.buses.get(voice)
    if (known) return known
    const spec = INSTRUMENTS[voice]
    const input = ctx.createGain()
    input.gain.value = spec.gain
    const pan = ctx.createStereoPanner()
    pan.pan.value = spec.pan
    const send = ctx.createGain()
    send.gain.value = spec.reverb
    input.connect(pan)
    pan.connect(v.dry)
    pan.connect(send)
    send.connect(v.wet)
    v.buses.set(voice, input)
    return input
  }

  private play(ctx: AudioContext, v: SceneVoice, n: Note, barTime: number, beat: number): void {
    const bank = this.bank
    if (!bank) return
    const spec = INSTRUMENTS[n.voice]
    const s = bank.note(n.voice, n.midi)
    if (!s) return
    const at = Math.max(ctx.currentTime + 0.01, barTime + n.beat * beat + n.shift)
    const end = at + Math.max(0.12, n.length * beat)
    const level = Math.pow(n.velocity, 1.35)
    const src = ctx.createBufferSource()
    src.buffer = s.buffer
    src.playbackRate.value = s.rate
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, at)
    env.gain.linearRampToValueAtTime(level, at + spec.attack)
    env.gain.setValueAtTime(level, Math.max(at + spec.attack, end))
    if (s.loop) {
      src.loop = true
      env.gain.linearRampToValueAtTime(0, Math.max(at + spec.attack, end) + spec.release)
      src.start(at, this.rng() * 3.5)
    } else {
      env.gain.setTargetAtTime(0, Math.max(at + spec.attack, end), spec.release / 3)
      src.start(at)
    }
    src.stop(Math.max(at + spec.attack, end) + spec.release * 1.6)
    // El macillo de fieltro: tocado flojo suena oscuro; con ganas, se abre.
    let felt: BiquadFilterNode | null = null
    if (n.voice === 'piano') {
      felt = ctx.createBiquadFilter()
      felt.type = 'lowpass'
      felt.Q.value = 0.4
      felt.frequency.value = 700 + 6500 * n.velocity * n.velocity
      src.connect(felt)
      felt.connect(env)
    } else src.connect(env)
    env.connect(this.busOf(ctx, v, n.voice))
    src.onended = () => {
      src.disconnect()
      felt?.disconnect()
      env.disconnect()
    }
  }

  /** Guiño musical en el acorde que suena: Jefe calmado o isla completada. */
  flourish(): void {
    const { ctx, voice: v } = this
    if (!ctx || !v || this.active !== 'generative' || !this.bank?.ready(v.composer.scene, this.action)) return
    for (const n of v.composer.flourish()) this.play(ctx, v, n, ctx.currentTime + 0.05, 0.8)
  }

  // ---------- Pistas locales ----------

  private async startLocal(music: MusicSystem): Promise<void> {
    const ctx = this.tracks
    const master = this.tracksGain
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

  // ---------- Cadencia del Pomodoro ----------

  /** Tres campanas que suben al terminar el enfoque, por encima de la música. Respeta el silencio. */
  private cadence(music: MusicSystem, globalMuted: boolean): void {
    if (globalMuted || music.prefs.musicMuted || music.prefs.musicVolume <= 0) return
    const ctx = this.ensure()
    const bank = this.bank
    if (!ctx || !bank) return
    if (ctx.state === 'suspended') void ctx.resume()
    const out = ctx.createGain()
    out.gain.value = 0.55 * Math.max(0.3, music.prefs.musicVolume)
    if (this.limiter) out.connect(this.limiter.input)
    CADENCE.forEach((midi, i) => {
      const s = bank.note('celesta', midi, true)
      if (!s) return
      const src = ctx.createBufferSource()
      src.buffer = s.buffer
      src.playbackRate.value = s.rate
      src.connect(out)
      src.start(ctx.currentTime + 0.05 + i * 0.24)
      src.onended = () => {
        src.disconnect()
        if (i < CADENCE.length - 1) return
        out.disconnect()
        // Si no suena la banda sonora, este audio solo era para las campanas.
        if (this.active !== 'generative') void ctx.suspend()
      }
    })
  }
}

/** (L5·80) Lo que tarda la sala en irse o en volver (s). */
const SAVING_SECONDS = 2.5
/** Fin del enfoque: re, la, re. */
const CADENCE: readonly number[] = [74, 81, 86]
