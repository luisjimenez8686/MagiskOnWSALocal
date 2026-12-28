import { t } from '../../i18n'
import type { PomodoroState } from '../PomodoroSystem'
import type { Rng } from '../types'
import type { Mood } from './Score'
import type { BiomeId } from '../world/biomes'
import { nightScene, sceneFor, type MusicScene, type ParkCorner } from './Themes'

/**
 * Estado del reproductor de música (lógica pura, separada de los efectos de sonido).
 *
 * Es declarativo: expone lo que DEBERÍA sonar (fuente, pista, ¿reproduciendo?, ganancia objetivo y
 * la duración del fundido) y `MusicPlayer` (Web Audio, fuera de `src/game/`) lo aplica con rampas.
 * Los momentos puntuales (cadencia del Jefe Pomodoro) salen por una cola de eventos.
 */

export type MusicSource = 'generative' | 'local'
export type BreakBehavior = 'duck' | 'pause'
/** (L4·81) Pieza elegida en la gramola, la que pida cada escena o (L5·85) las favoritas, una detrás de otra. */
export type MusicPiece = 'auto' | 'favorites' | MusicScene

export const MUSIC = {
  defaultVolume: 0.3,
  fadeSeconds: 1.2,
  pomodoroFadeIn: 1.5,
  duckRatio: 0.35,
  /** La música del Jefe no se eterniza: pasado este rato vuelve la de la expedición (s). */
  bossSeconds: 150,
  /** Lo que tarda la tensión en subir, en dispararse ante el Jefe y en relajarse (s). */
  tenseSeconds: 3.5,
  bossTenseSeconds: 1.2,
  relaxSeconds: 9,
  /** Rato que hay que quedarse en un rincón del Parque para que cambie la pieza (s). */
  settleSeconds: 5,
  /** (L4·82) Capa del Hito Apex: tarda en asomar y todavía más en irse (constantes de tiempo, s). */
  apexIn: 5,
  apexOut: 9,
  /** Archivos aceptados. */
  extensions: ['mp3', 'ogg', 'wav'] as const,
  maxCustomTracks: 40,
} as const

export interface MusicTrack {
  id: string
  name: string
  /** bundled = public/assets/music/ (URL); custom = ruta elegida por el usuario (se lee por IPC). */
  kind: 'bundled' | 'custom'
  ref: string
}

export interface MusicPrefs {
  musicVolume: number
  musicMuted: boolean
  musicSource: MusicSource
  musicSync: boolean
  /** La música sigue la acción (Jefe, expedición, Pomodoro). Apagado: siempre serena. */
  musicDynamic: boolean
  musicPiece: MusicPiece
  /** (L5·85) Piezas marcadas, en el orden de la lista. */
  musicFavs: readonly MusicScene[]
  /** (L5·81) Solo Naturaleza: callan los instrumentos y se queda el lugar. */
  natureOnly: boolean
  musicApex: boolean
  musicBreak: BreakBehavior
  musicShuffle: boolean
}

export type MusicEvent = { type: 'cadence' }

/** Lo que la música necesita saber del juego. */
export interface MoodInput {
  park: boolean
  /** Pelea de verdad: una contención del Parque a la vista, o un Apex de la Arena. */
  boss: boolean
  peaceful: boolean
  focus: boolean
}

/** Lo que aprieta (o no) en la expedición. */
export interface CombatPulse {
  /** Oleada 1–`waves`; la última es el Jefe Apex. */
  stage: number
  waves: number
  /** Trabajo entre manos. Si no, el equipo camina, recoge o descansa. */
  fighting: boolean
  /** Ejemplar Élite: en el campo, un rescate urgente. */
  elite: boolean
  /** Estampida, emboscada, dúo o fiebre. */
  event: boolean
  /** Aguante del equipo y lo que le queda al Apex (0–1). */
  squadHp: number
  /** Contención con dardos (Arena o fuga). En el campo nadie pelea. */
  combat: boolean
  /** Hito Apex; en una contención, el animal que hay que calmar. */
  boss: boolean
  bossHp: number
  unleashed: boolean
  /** Explorando el destino: ya pasó lo peor. */
  destination: boolean
  /** (0–1) «El Acecho»: lo que aprieta estar cerca de un gran depredador, por encima de lo que diga la estación. */
  dread: number
}

/**
 * Tensión que pide la escena, de 0 (paseo) a 1 (una contención en su momento más difícil). En el campo manda la
 * exploración: crece un poco en cada estación, el rescate la aviva y el Hito Apex la sube sin llegar a pelea.
 */
export function tensionOf(c: CombatPulse): number {
  if (c.destination) return 0.08
  if (c.dread > 0) return c.dread
  if (c.combat && c.boss) return c.unleashed || c.bossHp < 0.35 ? 1 : 0.86
  const climb = Math.min(1, Math.max(0, (c.stage - 1) / Math.max(1, c.waves - 2)))
  let t = c.boss ? (c.unleashed || c.bossHp < 0.35 ? 0.64 : 0.54) : 0.14 + 0.2 * climb
  if (!c.fighting) t -= 0.06
  if (c.elite) t += 0.12
  if (c.event) t += 0.1
  if (c.squadHp < 0.35) t += 0.12
  return Math.min(0.74, Math.max(0, t))
}

export function isAudioFileName(name: string): boolean {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  return (MUSIC.extensions as readonly string[]).includes(ext)
}

/** Nombre legible de un archivo ("C:\\Música\\taberna_01.mp3" → "taberna 01"). */
export function trackNameFromPath(path: string): string {
  const file = path.split(/[\\/]/).pop() ?? path
  return file.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 48) || t('music.track')
}

export class MusicSystem {
  playing = false
  /** Atenuado al 35% durante el descanso del Pomodoro. */
  ducked = false
  /** Fundido que debe usar el reproductor para el próximo cambio (s). */
  fadeSeconds: number = MUSIC.fadeSeconds
  tracks: MusicTrack[] = []
  index = 0
  /** Incrementa al cambiar de pista (el reproductor recarga). */
  trackVersion = 0
  readonly events: MusicEvent[] = []
  prefs: MusicPrefs = {
    musicVolume: MUSIC.defaultVolume,
    musicMuted: false,
    musicSource: 'generative',
    musicSync: true,
    musicDynamic: true,
    musicPiece: 'auto',
    musicFavs: [],
    natureOnly: false,
    musicApex: true,
    musicBreak: 'duck',
    musicShuffle: false,
  }
  /** Pieza del lugar actual y la que de verdad suena (la elegida en la gramola o la nocturna). */
  scene: MusicScene = 'sanctuary'
  piece: MusicScene = 'sanctuary'
  /** (L5·85) La favorita que toca ahora. */
  private favNow: MusicScene | null = null
  /** (L4·82) Nivel de la capa del Hito Apex (0–1). */
  apex = 0
  private apexAt = -1
  /** Tensión que oye la música, ya suavizada (0–1). */
  tension = 0
  private tensionAt = -1
  private wanted: MusicScene = 'sanctuary'
  private wantedAt = -1
  private bossSince = -1
  private lastPomodoro: PomodoroState = 'idle'

  constructor(private readonly rng: Rng) {}

  /** Fuente efectiva: sin pistas locales se usa siempre el generador (fallback silencioso). */
  get source(): MusicSource {
    return this.prefs.musicSource === 'local' && this.tracks.length > 0 ? 'local' : 'generative'
  }

  get currentTrack(): MusicTrack | null {
    return this.source === 'local' ? (this.tracks[this.index] ?? null) : null
  }

  get trackName(): string {
    return this.currentTrack?.name ?? t(`music.piece.${this.piece}`)
  }

  /** (L5·9) «Atenuar al 20 %»: 1 o su nivel. */
  dim = 1

  /** Ganancia objetivo 0..1 (volumen de Música, silencio y atenuación del descanso). */
  get targetGain(): number {
    if (this.prefs.musicMuted || this.prefs.natureOnly) return 0
    return this.prefs.musicVolume * (this.ducked ? MUSIC.duckRatio : 1) * this.dim
  }

  applyPrefs(p: MusicPrefs): void {
    this.prefs = p
  }

  /** Estado de ánimo de la música según lo que pasa. `now` en segundos. */
  moodFor(i: MoodInput, now: number): Mood {
    const boss = i.boss && !i.park && !i.peaceful
    if (!boss) this.bossSince = -1
    else if (this.bossSince < 0) this.bossSince = now
    if (!this.prefs.musicDynamic) return 'calm'
    if (i.focus) return 'focus'
    // Una pieza elegida a mano (o de las favoritas) suena siempre por su cara tranquila.
    if (this.prefs.musicPiece !== 'auto' && !(this.prefs.musicPiece === 'favorites' && this.favourite === null)) return 'calm'
    if (boss && now - this.bossSince < MUSIC.bossSeconds) return 'boss'
    return i.park || i.peaceful ? 'calm' : 'field'
  }

  /** La tensión sube deprisa y se va despacio: el alivio se nota. `now` en segundos. */
  feel(c: CombatPulse, now: number): number {
    const target = tensionOf(c)
    const dt = this.tensionAt < 0 ? 0 : Math.min(2, Math.max(0, now - this.tensionAt))
    this.tensionAt = now
    const tau = target < this.tension ? MUSIC.relaxSeconds : c.boss ? MUSIC.bossTenseSeconds : MUSIC.tenseSeconds
    this.tension += (target - this.tension) * (1 - Math.exp(-dt / tau))
    return this.tension
  }

  /**
   * Pieza del lugar. Entre rincones del Parque se espera a que la cámara se quede: el paseo automático no va
   * cambiando de canción a cada paso.
   */
  settle(corner: ParkCorner | null, biome: BiomeId, now: number): MusicScene {
    const scene = sceneFor(corner, biome)
    if (scene !== this.wanted) {
      this.wanted = scene
      this.wantedAt = now
    }
    const stroll = (s: MusicScene): boolean => s === 'sanctuary' || s === 'oceanarium'
    if (scene !== this.scene && (!(stroll(scene) && stroll(this.scene)) || now - this.wantedAt >= MUSIC.settleSeconds)) this.scene = scene
    return this.scene
  }

  /** (L4·81) Lo que toca la gramola: la pieza elegida o, en dinámico, la del lugar (de noche y en calma, su nocturno). */
  choose(mood: Mood, night: boolean): MusicScene {
    const { musicPiece, musicFavs } = this.prefs
    // Al poner las favoritas, si lo que suena es una de ellas, se empieza por esa: no hay corte.
    if (musicPiece !== 'favorites') this.favNow = null
    else if (this.favNow === null && musicFavs.includes(this.piece)) this.favNow = this.piece
    const p = musicPiece === 'favorites' ? (this.favourite ?? 'auto') : musicPiece
    this.piece = p !== 'auto' ? p : night && (mood === 'calm' || mood === 'focus') ? nightScene(this.scene) : this.scene
    return this.piece
  }

  /** (L5·85) Favorita en curso, o null si no hay ninguna marcada (entonces manda el lugar). */
  get favourite(): MusicScene | null {
    const f = this.prefs.musicFavs
    return this.favNow !== null && f.includes(this.favNow) ? this.favNow : (f[0] ?? null)
  }

  /** La favorita que viene después (null si no hay rotación: con una sola, se repite). */
  get upNext(): MusicScene | null {
    return this.prefs.musicPiece === 'favorites' && this.prefs.musicFavs.length > 1 ? this.beside(1) : null
  }

  private beside(d: number): MusicScene | null {
    const f = this.prefs.musicFavs
    const at = f.findIndex((x) => x === this.favourite)
    return f[(at + d + f.length) % f.length] ?? null
  }

  /** Pasa a otra favorita: al acabar la pieza su vuelta, o con los botones de la gramola. */
  turnFavourite(d = 1): MusicScene | null {
    this.favNow = this.beside(d)
    return this.favNow
  }

  /** (L4·82) Sube al llegar al Hito Apex y vuelve a la calma, todavía más despacio, al terminar. `now` en segundos. */
  swell(near: boolean, now: number): number {
    const dt = this.apexAt < 0 ? 0 : Math.min(2, Math.max(0, now - this.apexAt))
    this.apexAt = now
    const target = near && this.prefs.musicApex ? 1 : 0
    this.apex += (target - this.apex) * (1 - Math.exp(-dt / (target > this.apex ? MUSIC.apexIn : MUSIC.apexOut)))
    if (target === 0 && this.apex < 0.01) this.apex = 0
    return this.apex
  }

  setTracks(tracks: MusicTrack[]): void {
    const current = this.currentTrack?.id
    this.tracks = tracks.slice(0, MUSIC.maxCustomTracks + 20)
    const keep = current ? this.tracks.findIndex((t) => t.id === current) : -1
    this.index = keep >= 0 ? keep : 0
    if (keep < 0) this.trackVersion++
  }

  /** Una pista falló al cargar (archivo borrado/movido): se quita sin avisar. */
  dropTrack(id: string): void {
    const i = this.tracks.findIndex((t) => t.id === id)
    if (i < 0) return
    this.tracks.splice(i, 1)
    if (this.index >= this.tracks.length) this.index = 0
    this.trackVersion++
  }

  // ---------- Controles ----------

  play(): void {
    this.playing = true
    this.ducked = false
    this.fadeSeconds = MUSIC.fadeSeconds
  }

  pause(): void {
    this.playing = false
    this.fadeSeconds = MUSIC.fadeSeconds
  }

  toggle(): boolean {
    if (this.playing) this.pause()
    else this.play()
    return this.playing
  }

  next(): void {
    if (this.tracks.length === 0) return
    if (this.prefs.musicShuffle && this.tracks.length > 1) {
      let i = this.index
      while (i === this.index) i = Math.floor(this.rng() * this.tracks.length)
      this.index = i
    } else {
      this.index = (this.index + 1) % this.tracks.length
    }
    this.trackVersion++
  }

  prev(): void {
    if (this.tracks.length === 0) return
    this.index = (this.index - 1 + this.tracks.length) % this.tracks.length
    this.trackVersion++
  }

  /** La pista local terminó. */
  onTrackEnded(): void {
    this.next()
  }

  // ---------- Pomodoro ----------

  /** Reacciona a los cambios de estado del Pomodoro (si la sincronización está activa). */
  syncPomodoro(state: PomodoroState): void {
    const prev = this.lastPomodoro
    if (state === prev) return
    this.lastPomodoro = state
    if (!this.prefs.musicSync) return
    if (state === 'focus') {
      this.playing = true
      this.ducked = false
      this.fadeSeconds = MUSIC.pomodoroFadeIn
    } else if (prev === 'focus' && state === 'idle') {
      // Pomodoro cancelado = pausa.
      this.pause()
    } else if (prev === 'focus' && state === 'break') {
      this.events.push({ type: 'cadence' })
      if (this.prefs.musicBreak === 'pause') this.pause()
      else {
        this.ducked = true
        this.fadeSeconds = MUSIC.fadeSeconds
      }
    }
  }
}
