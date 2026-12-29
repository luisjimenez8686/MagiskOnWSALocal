import { ATTACK, COMMAND, STALK, TRUST } from './config'
import { Standoff, type AttackPlan } from './Standoff'
import type { Rng } from './types'
import { TRUST_OF, type SpeciesId, type Trust } from './speciesCatalog'
import { actMove, isHunter, nerveOf, studyAct, type ActMove, type Nerve, type StudyAct, type StudyKind } from './StudyActs'
import { mulberry } from './world/AtlasSystem'

/**
 * «El Acecho»: el estudio de un animal en libertad. Cada especie tiene su carácter (`TRUST_OF`). A las sociables se va a la
 * vista: se dejan estudiar de cerca y hasta se arriman a curiosear. A las demás se les sigue el rastro a pie, se llega agachado hasta un puesto camuflado y desde allí se le observa sin
 * que se entere. Come, se para, olfatea… y levanta la cabeza: mientras mira hacia el puesto, nadie puede moverse. Si todo
 * va bien se presencia algo que casi nadie ha visto (`StudyActs.ts`); si los descubre, un cazador carga y hay que huir en el
 * vehículo o plantarle cara (`Standoff.ts`), quien sabe defenderse amaga (o carga también) y los demás se espantan: queda lo que haya dado tiempo a anotar.
 * Con las esquivas hay mucho menos margen: sin sigilo es casi imposible. Al animal nadie le hace daño; a ellos, un cazador sí
 * puede alcanzarlos: si se cuela al plantarle cara o si llega al vehículo en plena huida.
 *
 * Aquí solo están las reglas: relojes, alarma, viento y azar propio (no toca el de la expedición). Quién se mueve y por
 * dónde lo lleva `ExpeditionSystem`.
 */
export type StalkPhase =
  /** Nada que acechar. */
  | 'off'
  /** De camino al rastro; siguiéndolo a pie; y los últimos metros, agachados. */
  | 'way' | 'trail' | 'creep'
  /** En el puesto: observando, y presenciando lo que se vino a ver. */
  | 'watch' | 'study'
  /** Va a cargar y hay que elegir; le plantan cara; y se le ha pasado. */
  | 'face' | 'stand' | 'calm'
  /** El animal carga y el equipo se marcha en el vehículo; amaga; o se espanta. Y a recobrar el aliento. */
  | 'charge' | 'flee' | 'bluff' | 'bolt' | 'rest'
export type StalkMood = 'feed' | 'sniff' | 'look'

/** Lo que pasa en un paso de la observación. */
export type StalkBeat =
  | 'none'
  /** Se para y olfatea: aviso. Y levanta la cabeza hacia el puesto. */
  | 'sniff' | 'look'
  /** Nadie se ha movido, o se ha partido una rama. */
  | 'safe' | 'snap'
  /** Con el jugador al mando: ha aguantado quieto, que vale lo mismo que dar la orden. */
  | 'still'
  /** Hay bastante anotado: empieza lo que se vino a ver. Los ha descubierto. */
  | 'study' | 'spotted'
  /** (De cerca) Se arrima a curiosear. */
  | 'greet'

/** Qué ha hecho un clic. */
export type StalkClick = 'still' | 'snapshot' | 'treat' | 'dart' | 'flare' | 'hush' | null

/** Otro de su especie que entra en escena: con quien se mide o con quien juega. `x`, en px de la escena. */
export interface StalkMate extends ActMove {
  on: boolean
  x: number
  v: number
}

/** Un puesto camuflado con su rastro. Sigue en pie, clavado en la isla, hasta que se pierde de vista. */
export interface StalkCamp {
  on: boolean
  /** Cambia en cada acecho: de ella salen las huellas, las ramas partidas y los restos. */
  seed: number
  species: SpeciesId
  /** Dónde se agacha el primero del equipo (px de la escena), px de rastro que llevan hasta allí y los que quedan hasta el animal. */
  x: number
  trail: number
  gap: number
  /** Va apareciendo si ya se tenía delante (0–1). */
  fade: number
  /** Una jaula colgada del cable: 1 la están bajando, −1 la suben, 0 está posada; y lo bajada que está (0–1). */
  haul: 1 | 0 | -1
  drop: number
}
export function newCamp(): StalkCamp {
  return { on: false, seed: 0, species: 'allosaurus', x: 0, trail: 0, gap: 0, fade: 0, haul: 0, drop: 1 }
}

export class Stalk {
  phase: StalkPhase = 'off'
  species: SpeciesId = 'allosaurus'
  /** Lo que se va a presenciar si todo sale bien, cómo se ve en esta especie, y a quién persigue en la caza. */
  kind: StudyKind = 'roar'
  act: StudyAct = 'roar'
  prey: SpeciesId | null = null
  /** Su carácter, lo que haría si los descubre, y si es un gran cazador. */
  trust: Trust = 'wary'
  nerve: Nerve = 'charge'
  hunter = true
  /** Px que baja (o sube) respecto a su altura de siempre, si va a la carrera, y desde dónde arrancó al amagar. */
  dy = 0
  fast = false
  from = 0
  /** El segundo de la escena, si lo hay, y si ya ha entrado. */
  readonly mate: StalkMate = { on: false, x: 0, v: 0, ...actMove() }
  met = false
  /** Semilla del acecho. */
  seed = 0
  /** s en la fase en curso. */
  t = 0
  /** Px que faltan a pie hasta el puesto, y los que había al bajar del vehículo. */
  left = 0
  trail = 0
  /** Lo anotado (0–1) y lo que sospecha el animal (0–1: los descubre). */
  study = 0
  alarm = 0
  mood: StalkMood = 'feed'
  /** s que lleva así y s que dura. */
  moodT = 0
  moodFor = 0
  /** Aún no se sabe si en este vistazo alguien ha hecho ruido. */
  pending = false
  /** s que el equipo sigue clavado en el sitio, y s desde que crujió la última rama. */
  frozen = 0
  snapT = 99
  /** Veces que se han quedado quietos a la orden, ramas partidas y fotos furtivas. */
  stills = 0
  snaps = 0
  shots = 0
  private shotCd = 0
  /** Con el jugador al mando, si se está moviendo quien lleva (null: nadie al mando). Y desde qué momento de la mirada se le vuelve a oír. */
  noise: boolean | null = null
  private ear = 0
  /** De −1 (de cara: no los huele) a 1 (les da por la espalda: los delata). */
  wind = 0
  private windGoal = 0
  private windT = 0
  private rng: Rng = Math.random

  get on(): boolean {
    return this.phase !== 'off'
  }

  /** Ya se ha encontrado el rastro: la escena es suya (sin radar, avisos de parajes ni nada más que tocar). */
  get staged(): boolean {
    return this.phase !== 'off' && this.phase !== 'way'
  }

  /** Se deja estudiar de cerca: ni rastro a escondidas, ni puesto, ni peligro. */
  get open(): boolean {
    return this.trust === 'sociable'
  }

  /** El equipo está a su lado, a la vista. */
  get near(): boolean {
    return this.open && (this.phase === 'watch' || this.phase === 'study')
  }

  /** En el puesto o a punto de llegar: hay que estar callados. De quien amaga o se espanta no hay que huir: se sigue a cubierto. */
  get quiet(): boolean {
    if (this.open) return false
    return this.phase === 'creep' || this.phase === 'watch' || this.phase === 'study' || this.phase === 'bluff' || this.phase === 'bolt' || (this.phase === 'rest' && this.nerve !== 'charge')
  }

  /** Cara a cara con él: decidiéndose, aguantándole las cargas o viendo cómo se le pasa. */
  get facing(): boolean {
    return this.phase === 'face' || this.phase === 'stand' || this.phase === 'calm'
  }

  /** Descubiertos: corriendo hacia el vehículo o ya en él. */
  get chased(): boolean {
    return this.phase === 'charge' || this.phase === 'flee'
  }

  /** El animal mira hacia el puesto (o está a punto), o se les viene encima: nadie mueve un dedo. */
  get watched(): boolean {
    if (this.open) return false
    return (this.phase === 'watch' && this.mood !== 'feed') || (this.phase === 'bluff' && !this.lost)
  }

  /** Ya se ha visto (y fotografiado) lo que se vino a ver. */
  shown = false
  /** El animal ha dejado de perseguirlos y se marcha por su cuenta: solo queda el equipo. */
  lost = false

  /** Las cargas, si se le planta cara; lo que se ha elegido (null: aún nada) y s que hay para hacerlo. */
  readonly fight = new Standoff()
  choice: 'flee' | 'stand' | null = null
  limit: number = ATTACK.choose
  /** Quien amaga va esta vez en serio. */
  private earnest = false
  /** Parte del rastro que quedará cuando salga él a su encuentro (0: no saldrá). Y ya está delante de ellos. */
  private lurk = 0
  arrived = true
  /** Ha salido de una manada, a plena vista: ni rastro ni puesto. Cuántos quedaban por documentar, y si llegaron a plantarle cara. */
  sudden = false
  herd = 1
  stood = false
  /** Al final ha podido con ellos: alguien vuelve herido y sin nada que contar. */
  beaten = false
  /** Los va a alcanzar mientras huyen, y s desde que lo hace (negativos, los que faltan; −99: aún no). */
  chases = false
  private grabT = -99

  /** s desde el último golpe, sea a la gente o al vehículo (negativos: se está preparando); −99 si no hay ninguno. */
  get sinceBlow(): number {
    return this.phase === 'stand' ? this.fight.sinceBlow : this.phase === 'flee' || this.phase === 'rest' ? this.grabT : -99
  }

  /** ¿Ha llegado ya algún golpe? */
  get battered(): boolean {
    return this.fight.slips > 1 || (this.fight.slips === 1 && this.fight.phase !== 'slip') || (this.phase === 'stand' && this.sinceBlow >= 0)
  }

  /** En plena huida, ya los tiene a tiro. */
  lunge(): void {
    if (this.chases && this.grabT < -90) this.grabT = -ATTACK.blow.at
  }

  /** Avanza el zarpazo a la carga. true en el instante en que llega. */
  grab(dt: number): boolean {
    if (this.grabT < -90) return false
    const before = this.grabT
    this.grabT += dt
    return before < 0 && this.grabT >= 0
  }

  /** Echan a correr. `chance`: probabilidad de que los alcance; quien ya ha ganado no necesita nada más. */
  escape(chance: number): void {
    this.chases = !this.stood && mulberry(this.seed ^ 0x3c6ef372)() < chance
  }

  /** s que quedan para elegir. */
  get deadline(): number {
    return this.phase === 'face' && this.arrived && this.choice === null ? Math.max(0, this.limit - this.t) : 0
  }

  /** Lo que aprieta la escena, de 0 a 1: la siguen la música y los latidos. Con quien no caza, menos. */
  get dread(): number {
    if (this.open) return 0
    const d = STALK.danger[this.nerve]
    switch (this.phase) {
      case 'trail':
        return d * (0.34 + 0.12 * (1 - this.left / Math.max(1, this.trail)))
      case 'creep':
        return d * 0.5
      case 'watch':
        return d * Math.min(0.9, (this.mood === 'feed' ? 0.44 : this.mood === 'sniff' ? 0.62 : 0.74) + 0.16 * this.alarm)
      case 'study':
        return d * 0.66
      case 'calm':
        return 0.3
      case 'face':
      case 'stand':
      case 'charge':
      case 'flee':
      case 'bluff':
        return this.lost ? 0.45 : 1
      case 'bolt':
        return 0.4
      case 'rest':
        return 0.2
      default:
        return 0
    }
  }

  begin(species: SpeciesId, kind: StudyKind, prey: SpeciesId | null, seed: number): void {
    this.phase = 'way'
    this.species = species
    this.kind = kind
    this.act = studyAct(species, kind)
    this.prey = prey
    this.trust = TRUST_OF[species]
    this.nerve = nerveOf(species)
    this.hunter = isHunter(species)
    this.dy = 0
    this.fast = this.met = this.mate.on = false
    this.shown = this.lost = this.sudden = this.stood = this.beaten = this.chases = false
    this.grabT = -99
    this.herd = 1
    this.seed = seed >>> 0
    this.rng = mulberry(this.seed)
    const own = mulberry(this.seed ^ 0x5f3759df)
    this.earnest = own() < ATTACK.bluff
    const [from, to] = ATTACK.ambushAt
    this.lurk = own() < ATTACK.ambush && this.nerve === 'charge' ? from + (to - from) * own() : 0
    this.t = 0
    this.left = this.trail = 0
    this.study = this.alarm = 0
    this.frozen = 0
    this.snapT = 99
    this.stills = this.snaps = this.shots = 0
    this.shotCd = 0
    // Quien sigue rastros sabe llegar con el viento de cara.
    this.wind = this.windGoal = -(0.55 + 0.4 * this.rng())
    this.windT = this.between(STALK.wind.every)
    this.settle('feed', this.open ? TRUST.open.first : STALK.mood.first)
  }

  /** Un animal de una manada se encara de repente. `herd`: los que quedaban por documentar, contándolo a él. */
  spring(species: SpeciesId, herd: number, seed: number): void {
    this.begin(species, 'roar', null, seed)
    this.sudden = this.earnest = true
    this.herd = herd
  }

  /** El cazador los ha olido a ellos y no espera a que lleguen. */
  get turns(): boolean {
    return (this.phase === 'trail' || this.phase === 'creep') && this.lurk > 0 && this.left <= this.trail * this.lurk
  }

  /** ¿Va a cargar de verdad? Entonces ya es un cazador más: de él hay que ponerse a salvo. */
  get charges(): boolean {
    return this.nerve === 'charge' || (this.nerve === 'bluff' && this.earnest)
  }

  /** Se les encara. `edge`: preparación del equipo; `plan`: lo que ha dejado dicho quien juega; `alone`: no hay nadie mirando a quien preguntar. */
  confront(edge: number, plan: AttackPlan, alone: boolean): void {
    this.nerve = 'charge'
    this.choice = null
    this.arrived = true
    this.limit = plan === 'auto' && !alone ? ATTACK.choose : ATTACK.brisk
    this.fight.size(this.species, edge, this.seed ^ 0x2545f491)
    this.enter('face')
  }

  /** Un clic en él sirve de algo ahora mismo: decidirse, un dardo o la bengala. */
  get awaits(): boolean {
    if (this.phase === 'face') return this.arrived && this.choice === null
    return this.phase === 'stand' && this.fight.open
  }

  /** Lo que hará el equipo si nadie elige. */
  planned(plan: AttackPlan): 'flee' | 'stand' {
    return plan === 'auto' ? (this.fight.odds >= ATTACK.dare ? 'stand' : 'flee') : plan
  }

  stop(): void {
    this.phase = 'off'
    this.fight.stop()
    this.frozen = this.dy = 0
    this.fast = this.mate.on = false
  }

  enter(phase: StalkPhase): void {
    this.phase = phase
    this.t = 0
  }

  private between(r: readonly [number, number]): number {
    return r[0] + (r[1] - r[0]) * this.rng()
  }

  private settle(mood: StalkMood, range: readonly [number, number]): void {
    this.mood = mood
    this.moodT = 0
    this.moodFor = this.between(range)
    this.pending = mood === 'look'
    this.ear = STALK.reflex * (this.trust === 'elusive' ? COMMAND.shy : 1)
  }

  /** El viento va cambiando despacio: puede acabar delatándolos. */
  private blow(dt: number): void {
    const w = STALK.wind
    this.windT -= dt
    if (this.windT <= 0) {
      this.windT = this.between(w.every)
      this.windGoal = -1 + 2 * this.rng()
    }
    const d = this.windGoal - this.wind
    const step = w.turn * dt
    this.wind += Math.max(-step, Math.min(step, d))
  }

  /** Probabilidad de que nadie haga ruido mientras mira. `hidden` (0–1): la noche y la niebla ayudan; `skill`, la experiencia. */
  chance(hidden: number, skill: number): number {
    const c = STALK.check
    return Math.max(c.min, Math.min(c.max, c.base + TRUST.check[this.trust] + c.hidden * hidden + c.skill * skill - c.wind * Math.max(0, this.wind) - c.alarm * this.alarm))
  }

  /**
   * De cerca: come tranquilo, se arrima a curiosear y vuelve a lo suyo. Con todo anotado y ya en su sitio (`home`), empieza
   * lo que se vino a ver. Aquí no hay nada que estropear.
   */
  befriend(dt: number, home: boolean): StalkBeat {
    const o = TRUST.open
    if (this.shotCd > 0) this.shotCd -= dt
    this.study = Math.min(1, this.study + dt / o.seconds)
    this.moodT += dt
    if (this.study >= 1) {
      // Se despide del equipo y vuelve a lo suyo.
      if (this.mood === 'look' && this.moodT > o.bye) this.settle('feed', o.feed)
      return home && this.mood === 'feed' ? 'study' : 'none'
    }
    if (this.moodT < this.moodFor) return 'none'
    if (this.mood === 'look') {
      this.settle('feed', o.feed)
      return 'none'
    }
    this.settle('look', o.greet)
    return 'greet'
  }

  /** Un paso de la observación. */
  watch(dt: number, hidden: number, skill: number): StalkBeat {
    this.blow(dt)
    if (this.shotCd > 0) this.shotCd -= dt
    if (this.frozen > 0) this.frozen -= dt
    this.snapT += dt
    this.moodT += dt
    if (this.mood === 'feed') {
      this.study = Math.min(1, this.study + dt / ((this.hunter ? STALK.studySeconds.hunter : STALK.studySeconds.other) * TRUST.seconds[this.trust]))
      this.alarm = Math.max(0, this.alarm + dt * (this.wind > 0 ? STALK.alarm.wind * this.wind : -STALK.alarm.fade))
      if (this.alarm >= 1) return 'spotted'
      if (this.study >= 1) return 'study'
      if (this.moodT < this.moodFor) return 'none'
      this.settle('sniff', STALK.mood.sniff)
      return 'sniff'
    }
    if (this.mood === 'sniff') {
      if (this.moodT < this.moodFor) return 'none'
      this.settle('look', STALK.mood.look)
      // Ya estaban quietos cuando levantó la cabeza.
      if (this.frozen > 0) this.pending = false
      return 'look'
    }
    // Con el jugador al mando no hay suerte que valga: hay que estarse quieto hasta que baje la cabeza.
    if (this.noise !== null && this.moodT >= this.ear) {
      if (this.noise) {
        this.pending = false
        this.ear = this.moodT + STALK.reflex
        return this.crack()
      }
      if (this.pending) {
        this.pending = false
        this.obey()
        return 'still'
      }
    }
    // Mira: pasado un momento se sabe si alguien se ha movido.
    if (this.noise === null && this.pending && this.moodT >= STALK.reflex) {
      this.pending = false
      if (this.rng() >= this.chance(hidden, skill)) return this.crack()
      this.frozen = Math.max(this.frozen, this.moodFor - this.moodT)
      return 'safe'
    }
    if (this.moodT >= this.moodFor) this.settle('feed', STALK.mood.feed)
    return 'none'
  }

  /** Una rama partida. */
  private crack(): 'spotted' | 'snap' {
    this.snaps++
    this.snapT = 0
    this.alarm += this.between(STALK.alarm.snap)
    if (this.alarm >= 1) {
      this.alarm = 1
      return 'spotted'
    }
    // Sospecha: se queda mirando un rato más.
    this.moodFor += STALK.mood.doubt
    return 'snap'
  }

  /** Todos quietos: da tiempo a fijarse en algo más y el animal se calma. */
  private obey(): void {
    this.stills++
    this.frozen = this.mood === 'sniff' ? this.moodFor - this.moodT + STALK.mood.look[1] : this.moodFor - this.moodT
    this.study = Math.min(1, this.study + STALK.still.study)
    this.alarm = Math.max(0, this.alarm - STALK.still.alarm)
  }

  /** ¿Queda carrete (y tiempo) para otra foto a escondidas, o le apetece otro bocado? */
  get handy(): boolean {
    return this.phase === 'watch' && this.mood === 'feed' && this.shotCd <= 0 && this.study < 1 && (this.open || this.shots < STALK.shot.max)
  }

  /**
   * Un clic en el puesto. En cuanto olfatea (y hasta un instante después de levantar la cabeza) es la orden de quedarse
   * quietos, y no falla; mientras come, una foto a escondidas: se anota algo más, pero el obturador se oye. De cerca, un
   * bocado: se arrima a por él.
   */
  click(): StalkClick {
    if (this.phase === 'stand') return this.fight.click()
    if (this.phase !== 'watch') return null
    if (this.open) {
      if (this.shotCd > 0 || this.study >= 1) return 'hush'
      this.shotCd = TRUST.open.treat.cooldown
      this.shots++
      this.study = Math.min(1, this.study + TRUST.open.treat.study)
      if (this.mood === 'feed') this.settle('look', TRUST.open.greet)
      return 'treat'
    }
    if (this.mood !== 'feed') {
      if (this.frozen > 0 || (this.mood === 'look' && !this.pending)) return 'hush'
      this.pending = false
      this.obey()
      return 'still'
    }
    if (this.shotCd > 0 || this.shots >= STALK.shot.max) return 'hush'
    this.shotCd = STALK.shot.cooldown
    this.shots++
    this.study = Math.min(1, this.study + STALK.shot.study)
    this.alarm = Math.min(0.99, this.alarm + STALK.shot.alarm * (1 + Math.max(0, this.wind)))
    return 'snapshot'
  }
}
