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
  | 'frenzy'
  | 'loot'
  | 'questReady'
  | 'guildChest'
  | 'build'

/** Separación mínima entre sonidos iguales (ms) para no saturar con golpes rápidos. */
const MIN_GAP_MS: Partial<Record<SoundName, number>> = { hit: 70, crit: 90, coin: 80, click: 40 }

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
      case 'frenzy':
        ;[440, 554, 659, 880, 1109].forEach((f, i) => this.tone('square', f, t + i * 0.05, 0.06, 0.1))
        break
      case 'loot':
        this.tone('triangle', 1175, t, 0.07, 0.16)
        this.tone('triangle', 1568, t + 0.07, 0.12, 0.16)
        break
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
    const mythic = rarity === 'mythic'
    const notes = mythic ? [523, 659, 784, 1047, 1319, 1568, 2093] : [587, 740, 880, 1175, 1480]
    notes.forEach((f, i) => this.tone('square', f, t + i * 0.08, 0.14, 0.09))
    notes.forEach((f, i) => this.tone('triangle', f / 2, t + i * 0.08, 0.18, 0.08))
    const end = t + notes.length * 0.08
    this.tone('sine', mythic ? 2637 : 1760, end, 0.7, 0.08)
    if (mythic) this.tone('sine', 3136, end + 0.15, 0.8, 0.05)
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
  private tone(type: OscillatorType, freq: number, start: number, duration: number, gain: number, slideTo?: number): void {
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
    osc.connect(env)
    env.connect(master)
    osc.start(start)
    osc.stop(start + duration + 0.02)
    osc.onended = () => {
      osc.disconnect()
      env.disconnect()
    }
  }
}
