/**
 * Audio retro 8-bit sintetizado en tiempo real con Web Audio (sin archivos de sonido).
 * Vive fuera de src/game/: la lógica emite eventos y aquí se traducen a sonidos.
 */
export type SoundName =
  | 'hit'
  | 'crit'
  | 'coin'
  | 'levelUp'
  | 'pomodoroBoss'
  | 'click'
  | 'heroDown'
  | 'ultHoly'
  | 'ultArrowRain'
  | 'ultMeteor'
  | 'thunder'
  | 'loot'
  | 'questReady'
  | 'guildChest'
  | 'build'
  | 'telegraph'
  | 'parry'
  | 'parryPerfect'
  | 'pickup'
  | 'bardSong'
  | 'shutter'
  | 'sonar'
  | 'eggCrack'
  | 'flow'
  | 'domePulse'

/** Separación mínima entre sonidos iguales (ms) para no saturar con golpes rápidos. */
const MIN_GAP_MS: Partial<Record<SoundName, number>> = { hit: 70, crit: 90, coin: 80, click: 40, pickup: 60 }

import type { VocalFamily } from '../game/events/FxEvents'

export class SoundSystem {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private volume = 0.25
  private muted = false
  private readonly lastPlayed = new Map<SoundName, number>()

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume))
    this.applyGain()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    this.applyGain()
  }

  private applyGain(): void {
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02)
    }
  }

  /** Crea el AudioContext de forma perezosa (no consume nada hasta el primer sonido). */
  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx
    try {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.muted ? 0 : this.volume
      this.master.connect(this.ctx.destination)
      return this.ctx
    } catch {
      return null
    }
  }

  play(name: SoundName): void {
    if (this.muted || this.volume <= 0) return
    const nowMs = performance.now()
    const gap = MIN_GAP_MS[name] ?? 0
    if (nowMs - (this.lastPlayed.get(name) ?? -Infinity) < gap) return
    this.lastPlayed.set(name, nowMs)

    const ctx = this.ensureContext()
    if (!ctx) return
    if (ctx.state === 'suspended') void ctx.resume()
    const t = ctx.currentTime + 0.005

    switch (name) {
      case 'hit':
        this.tone('square', 190, t, 0.05, 0.12, 90)
        break
      case 'crit':
        this.tone('square', 660, t, 0.06, 0.14, 990)
        this.tone('square', 880, t + 0.065, 0.08, 0.14, 1320)
        break
      case 'coin':
        this.tone('square', 988, t, 0.06, 0.12)
        this.tone('square', 1319, t + 0.06, 0.16, 0.12)
        break
      case 'levelUp':
        ;[523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, t + i * 0.09, 0.12, 0.22))
        break
      case 'pomodoroBoss':
        ;[196, 262, 330, 392].forEach((f, i) => this.tone('sawtooth', f, t + i * 0.13, 0.18, 0.12))
        this.tone('triangle', 784, t + 0.52, 0.3, 0.18)
        break
      case 'click':
        this.tone('triangle', 620, t, 0.035, 0.12, 760)
        break
      case 'heroDown':
        this.tone('triangle', 440, t, 0.4, 0.18, 110)
        break
      case 'ultHoly':
        // Coro celestial ascendente + campanazo grave al impactar (0.5 s).
        ;[523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, t + i * 0.08, 0.5, 0.08))
        this.tone('triangle', 1568, t + 0.3, 0.35, 0.06)
        this.tone('square', 110, t + 0.5, 0.35, 0.16, 55)
        this.tone('triangle', 880, t + 0.5, 0.5, 0.1, 440)
        break
      case 'ultArrowRain':
        // Bengala que sube y seis "fiu" descendentes al llover.
        this.tone('triangle', 660, t, 0.3, 0.1, 1760)
        ;[0.4, 0.56, 0.72, 0.88, 1.04, 1.2].forEach((d, i) => this.tone('square', 1400 - i * 40, t + d, 0.06, 0.06, 500))
        break
      case 'thunder':
        // Trueno lejano: ruido grave (paso bajo ~180 Hz), cola larga y volumen muy suave.
        this.noise(t, 1.6, 0.15, 180)
        break
      case 'ultMeteor':
        // Runa que zumba, silbido de caída y explosión grave (0.8 s).
        this.tone('sawtooth', 220, t, 0.5, 0.05, 330, 900)
        this.tone('sawtooth', 900, t + 0.3, 0.5, 0.08, 90, 1400)
        this.noise(t + 0.8, 0.45, 0.22)
        this.tone('square', 70, t + 0.8, 0.6, 0.14, 30)
        break
      case 'loot':
        this.tone('triangle', 1175, t, 0.07, 0.16)
        this.tone('triangle', 1568, t + 0.07, 0.12, 0.16)
        break
      case 'bardSong': {
        // Bardo Errante: tonada de laúd en Re Dórico (cuerda pulsada = triángulo corto + octava suave).
        const notes = [293.66, 349.23, 392, 440, 392, 349.23, 329.63, 293.66, 440, 523.25, 493.88, 440]
        for (let i = 0; i < notes.length; i++) {
          const f = notes[i] ?? 293.66
          const at = t + i * 0.22
          this.tone('triangle', f, at, 0.26, 0.07)
          this.tone('sine', f * 2, at, 0.14, 0.025)
        }
        // Bordón grave de fondo.
        this.tone('sine', 146.83, t, 2.7, 0.03)
        break
      }
      case 'questReady':
        // Campanita suave + moneda: avisa sin interrumpir el trabajo.
        this.tone('sine', 1568, t, 0.35, 0.1)
        this.tone('sine', 2093, t + 0.12, 0.45, 0.07)
        this.tone('triangle', 1319, t + 0.26, 0.12, 0.06)
        break
      case 'build':
        // Martillo sobre el yunque: tres golpes metálicos y un brillo final.
        ;[0, 0.16, 0.32].forEach((d, i) => {
          this.tone('square', 220 - i * 20, t + d, 0.05, 0.14, 90)
          this.tone('triangle', 1760 + i * 110, t + d + 0.01, 0.12, 0.08)
        })
        this.tone('sine', 1319, t + 0.5, 0.3, 0.08)
        this.tone('sine', 1760, t + 0.6, 0.35, 0.06)
        break
      case 'telegraph':
        // Aviso del jefe: zumbido grave que sube (0.85 s hasta el golpe).
        this.tone('sawtooth', 98, t, 0.6, 0.07, 196)
        this.tone('square', 392, t + 0.32, 0.08, 0.08)
        break
      case 'parry':
        // Acero contra acero: «cling» metálico.
        this.tone('square', 1760, t, 0.05, 0.12, 1320)
        this.tone('triangle', 2637, t + 0.02, 0.18, 0.1)
        break
      case 'parryPerfect':
        this.tone('square', 1760, t, 0.05, 0.14, 1320)
        this.tone('triangle', 2637, t + 0.02, 0.22, 0.12)
        this.tone('triangle', 3520, t + 0.1, 0.25, 0.07)
        this.tone('square', 110, t, 0.18, 0.12, 55)
        break
      case 'shutter':
        // Obturador: clic seco + arrastre corto de la cortinilla.
        this.noise(t, 0.03, 0.18, 4000)
        this.noise(t + 0.05, 0.05, 0.1, 2500)
        break
      case 'sonar':
        // Ping con eco descendente.
        this.tone('sine', 1480, t, 0.35, 0.12, 1380)
        this.tone('sine', 1480, t + 0.32, 0.3, 0.05, 1380)
        break
      case 'eggCrack':
        // Tres crujidos y un pío.
        this.noise(t, 0.04, 0.2, 3000)
        this.noise(t + 0.09, 0.04, 0.16, 2600)
        this.noise(t + 0.2, 0.06, 0.22, 2200)
        this.tone('square', 1760, t + 0.32, 0.06, 0.08, 2093)
        this.tone('square', 1976, t + 0.4, 0.08, 0.07, 2349)
        break
      case 'flow':
        ;[392, 523.25, 659.25, 783.99].forEach((f, i) => this.tone('sine', f, t + i * 0.07, 0.4, 0.06))
        break
      case 'domePulse':
        // (L4·8) Domo de Emergencia: pulso grave que se abre y un velo agudo que queda flotando.
        this.tone('sine', 82, t, 0.45, 0.24, 164)
        this.tone('triangle', 330, t + 0.06, 0.4, 0.1, 660)
        this.tone('sine', 990, t + 0.18, 0.6, 0.06, 1320)
        this.noise(t, 0.12, 0.08, 900)
        break
      case 'pickup':
        this.tone('triangle', 1319, t, 0.05, 0.12)
        this.tone('triangle', 1976, t + 0.05, 0.09, 0.1)
        break
      case 'guildChest':
        ;[523, 659, 784, 1047, 1319].forEach((f, i) => this.tone('triangle', f, t + i * 0.07, 0.16, 0.16))
        this.tone('sine', 2093, t + 0.4, 0.5, 0.08)
        break
    }
  }

  /** Fanfarria de drop raro: Legendario (dorada) o Mítico (más larga, con brillo estelar). */
  playRareDrop(rarity: string): void {
    if (this.muted || this.volume <= 0) return
    const ctx = this.ensureContext()
    if (!ctx) return
    if (ctx.state === 'suspended') void ctx.resume()
    const t = ctx.currentTime + 0.005
    const celestial = rarity === 'celestial'
    const mythic = rarity === 'mythic' || celestial
    const notes = celestial
      ? [392, 523, 659, 784, 1047, 1319, 1568, 2093, 2637]
      : mythic
        ? [523, 659, 784, 1047, 1319, 1568, 2093]
        : [587, 740, 880, 1175, 1480]
    notes.forEach((f, i) => this.tone('square', f, t + i * 0.08, 0.14, 0.09))
    notes.forEach((f, i) => this.tone('triangle', f / 2, t + i * 0.08, 0.18, 0.08))
    const end = t + notes.length * 0.08
    this.tone('sine', mythic ? 2637 : 1760, end, 0.7, 0.08)
    if (mythic) this.tone('sine', 3136, end + 0.15, 0.8, 0.05)
    if (celestial) {
      // Coro de campanas: quinta y octava suspendidas.
      this.tone('sine', 1568, end + 0.3, 1.2, 0.05)
      this.tone('sine', 2349, end + 0.45, 1.2, 0.04)
    }
  }

  /** Martillo y forja al reconstruir un edificio del Bastión. */
  playBuild(): void {
    this.play('build')
  }

  /** Campana suave de "contrato listo". */
  playQuestReady(): void {
    this.play('questReady')
  }

  /** Un oscilador con envolvente corta (ataque rápido, caída exponencial) y glissando opcional. */
  /** Ráfaga corta de ruido blanco filtrado (explosiones). El buffer se crea una sola vez. */
  private lastVocal = -Infinity

  /**
   * (21) Vocalización procedural por familia (sin muestras). En modo oficina suena más baja, filtrada
   * y como mucho una vez cada 20 s.
   */
  vocalize(family: VocalFamily, office: boolean): void {
    if (this.muted || this.volume <= 0) return
    const nowMs = performance.now()
    if (nowMs - this.lastVocal < (office ? 20000 : 3500)) return
    this.lastVocal = nowMs
    const ctx = this.ensureContext()
    if (!ctx) return
    if (ctx.state === 'suspended') void ctx.resume()
    const t = ctx.currentTime + 0.005
    const g = office ? 0.35 : 1
    const lp = office ? 900 : undefined
    switch (family) {
      case 'theropod':
        // Rugido grave: diente de sierra que cae y ruido sordo.
        this.tone('sawtooth', 95, t, 0.9, 0.12 * g, 48, lp ?? 600)
        this.tone('square', 62, t + 0.05, 0.8, 0.06 * g, 40, 300)
        this.noise(t, 0.7, 0.05 * g, 420)
        break
      case 'raptor':
        // Ladrido-chirrido doble.
        this.tone('square', 900, t, 0.09, 0.06 * g, 1300, lp)
        this.tone('square', 1000, t + 0.13, 0.11, 0.06 * g, 1450, lp)
        break
      case 'hadrosaur':
        // Trompa resonante de la cresta.
        this.tone('triangle', 220, t, 0.7, 0.12 * g, 205, lp)
        this.tone('triangle', 330, t + 0.02, 0.6, 0.05 * g, 310, lp)
        break
      case 'sauropod':
        // Llamada profunda que sube y baja.
        this.tone('sine', 55, t, 0.7, 0.18 * g, 82)
        this.tone('sine', 82, t + 0.7, 0.7, 0.16 * g, 50)
        break
      case 'ceratopsian':
      case 'thyreophoran':
        // Resoplido corto con bufido.
        this.tone('triangle', 180, t, 0.3, 0.1 * g, 120, lp)
        this.noise(t, 0.25, 0.06 * g, 1200)
        break
      case 'pterosaur':
        this.tone('square', 1500, t, 0.22, 0.05 * g, 1050, lp ?? 3000)
        this.tone('square', 1300, t + 0.26, 0.16, 0.04 * g, 950, lp ?? 3000)
        break
      case 'marine':
        // Gorgoteo grave bajo el agua.
        this.tone('sine', 300, t, 0.5, 0.1 * g, 110, 500)
        this.noise(t + 0.05, 0.4, 0.04 * g, 500)
        break
      // (L4·37) Cuatro planos corporales nuevos.
      case 'crocodilian':
        // Gruñido grave de anfibio o cocodrilo: pulsos casi infrasónicos con aire entre las fauces.
        for (let i = 0; i < 5; i++) this.tone('sawtooth', 58 - i * 2, t + i * 0.13, 0.12, 0.1 * g, 42, lp ?? 340)
        this.tone('sine', 44, t, 0.85, 0.16 * g, 36)
        this.noise(t + 0.6, 0.45, 0.035 * g, 700)
        break
      case 'glider':
        // Trino agudo del planeador emplumado: tres notas rápidas que suben y una que cae.
        this.tone('triangle', 2100, t, 0.06, 0.05 * g, 2700, lp ?? 5200)
        this.tone('triangle', 2300, t + 0.09, 0.06, 0.05 * g, 3000, lp ?? 5200)
        this.tone('triangle', 2600, t + 0.18, 0.06, 0.05 * g, 3300, lp ?? 5200)
        this.tone('triangle', 3100, t + 0.28, 0.2, 0.045 * g, 1900, lp ?? 5200)
        break
      case 'synapsid':
        // Rugido gutural pérmico: áspero, a dos voces desafinadas y con un bufido al final.
        this.tone('sawtooth', 132, t, 0.6, 0.09 * g, 70, lp ?? 720)
        this.tone('square', 97, t + 0.04, 0.55, 0.05 * g, 58, lp ?? 420)
        this.noise(t + 0.02, 0.35, 0.045 * g, 560)
        this.noise(t + 0.55, 0.22, 0.05 * g, 1300)
        break
      case 'fish':
        // Chasquido submarino profundo: dos golpes secos de mandíbula y su eco apagado.
        this.tone('square', 210, t, 0.03, 0.1 * g, 70, 900)
        this.tone('square', 190, t + 0.11, 0.03, 0.09 * g, 64, 900)
        this.tone('sine', 70, t + 0.02, 0.5, 0.13 * g, 38, 300)
        this.tone('sine', 62, t + 0.34, 0.45, 0.05 * g, 36, 260)
        break
    }
  }

  private noiseBuffer: AudioBuffer | null = null
  private noise(start: number, duration: number, gain: number, lowpassHz?: number): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 0.6)
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
      this.noiseBuffer = buf
    }
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    if (lowpassHz !== undefined) {
      filter.frequency.setValueAtTime(lowpassHz, start)
      filter.Q.value = 0.7
    } else {
      filter.frequency.setValueAtTime(1800, start)
      filter.frequency.exponentialRampToValueAtTime(200, start + duration)
    }
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, start)
    env.gain.exponentialRampToValueAtTime(gain, start + 0.05)
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    src.connect(filter)
    filter.connect(env)
    env.connect(master)
    src.start(start)
    src.stop(start + duration + 0.02)
    src.onended = () => {
      src.disconnect()
      filter.disconnect()
      env.disconnect()
    }
  }

  private tone(
    type: OscillatorType,
    freq: number,
    start: number,
    duration: number,
    gain: number,
    slideTo?: number,
    lowpass?: number,
  ): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration)
    env.gain.setValueAtTime(0.0001, start)
    env.gain.exponentialRampToValueAtTime(gain, start + 0.008)
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    let filter: BiquadFilterNode | null = null
    if (lowpass !== undefined) {
      filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = lowpass
      osc.connect(filter)
      filter.connect(env)
    } else {
      osc.connect(env)
    }
    env.connect(master)
    osc.start(start)
    osc.stop(start + duration + 0.02)
    osc.onended = () => {
      osc.disconnect()
      filter?.disconnect()
      env.disconnect()
    }
  }
}
