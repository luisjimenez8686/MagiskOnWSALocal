import type { GameWorld } from '../game/GameWorld'
import { frameGoal, framesShown, frameUnlocked, PHOTO_STICKERS, type PhotoFrameId, type PhotoSticker } from '../game/PhotoFrames'
import { isWingspan } from '../game/paleoFacts'
import { periodName, SPECIES, SPECIES_IDS, PALEO } from '../game/speciesCatalog'
import { getLocale, LOCALE_INFO, t, type TranslationKey } from '../i18n'
import { iconImg } from '../render/IconArt'
import { composePhoto, cropSize, PHOTO_ZOOMS, type PhotoShot } from '../render/ParkPhoto'
import type { CleanFrame } from '../render/Renderer'
import { GRANT_IDS, GRANT_PRIZE, type GrantFrame } from '../game/endgame/Grants'
import { button, el, setDisabled, setText, tip } from './dom'
import { metresText } from './realFacts'

/** Pasos de las flechas de encuadre (px de la franja). */
const NUDGE = 24
const VIEW_W = 300

/** Qué hay que hacer para conseguir un marco (los de las subvenciones, terminar su proyecto). */
function needOf(id: PhotoFrameId, n: number): string {
  for (const g of GRANT_IDS) {
    const p = GRANT_PRIZE[g]
    if ('frame' in p && p.frame === id) return t('photo.need.grant', { name: t(`grant.${g}.name`) })
  }
  return t(`photo.need.${id as Exclude<PhotoFrameId, GrantFrame>}`, { n })
}

export interface PhotoHost {
  world: GameWorld
  /** Fotograma limpio del Santuario con el dinosaurio enfocado (null si no hay ninguno). */
  capture(): CleanFrame | null
  save(url: string): Promise<boolean>
  /** null = el portapapeles de imágenes no está disponible. */
  copy: ((canvas: HTMLCanvasElement) => Promise<boolean>) | null
  chooseFrame(id: PhotoFrameId): void
  chooseStickers(list: readonly PhotoSticker[]): void
  closed(): void
}

/**
 * (L3·42) Modo Fotografía: congela un instante del Santuario, oculta el HUD y deja encuadrar libremente
 * (arrastrar, flechas y zoom). La partida sigue por debajo; solo se detiene el dibujo de la franja.
 */
export class PhotoMode {
  private root: HTMLDivElement | null = null
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') this.close()
  }

  constructor(private readonly parent: HTMLElement, private readonly host: PhotoHost) {}

  get isOpen(): boolean {
    return this.root !== null
  }

  open(): boolean {
    if (this.root) return true
    const got = this.host.capture()
    if (!got) return false
    const { world } = this.host
    const def = SPECIES[got.species]
    // De visita, el apodo y el nivel son los de la otra Reserva.
    const guest = world.visit.card
    const nick = guest ? (world.visit.pen(got.species)?.nickname ?? '') : world.park.nickname(got.species)
    const date = new Date().toLocaleDateString(LOCALE_INFO[getLocale()].htmlLang)
    const [period, metres] = PALEO[got.species]
    const shot: PhotoShot = {
      scene: got.canvas,
      phase: world.scenePhase,
      x: 0,
      y: 0,
      zoom: 1,
      frame: frameUnlocked(world.settings.photoFrame, world.endgame.archive) ? world.settings.photoFrame : 'amber',
      title: nick ? `${nick} · ${def.name}` : def.name,
      subtitle: t('photo.caption', { level: guest?.level ?? world.park.state.level, date }),
      stickers: world.settings.photoStickers,
      name: nick || def.name,
      date,
      facts: [t('photo.tag.number', { n: String(SPECIES_IDS.indexOf(got.species) + 1).padStart(3, '0') }), periodName(period), isWingspan(got.species) ? metresText(got.species) : t('photo.tag.length', { m: metres.toLocaleString(LOCALE_INFO[getLocale()].htmlLang) })],
    }

    const root = el('div', 'tablet tb-dialog photo-panel')
    root.dataset['interactive'] = ''
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-label', t('photo.title'))
    const head = el('div', 'tablet-head')
    const close = button('\u00d7', () => this.close())
    tip(close, t('photo.close'))
    head.append(iconImg('camera'), el('span', 'tablet-title', t('photo.title')), close)
    const view = el('canvas', 'photo-view')
    view.setAttribute('role', 'img')
    view.setAttribute('aria-label', shot.title)
    tip(view, t('photo.drag'))

    const status = el('div', 'photo-status tb-small tb-muted')
    const draw = (): void => {
      const c = cropSize(shot.zoom)
      shot.x = Math.min(Math.max(0, shot.scene.width - c.w), Math.max(0, shot.x))
      shot.y = Math.min(shot.scene.height - c.h, Math.max(0, shot.y))
      composePhoto(view, shot)
    }
    /** Cambia el zoom sin mover el centro del encuadre. */
    const zoomTo = (z: number, cx: number, cy: number): void => {
      shot.zoom = z
      const c = cropSize(z)
      shot.x = cx - c.w / 2
      shot.y = cy - c.h / 2
      zooms.forEach((b, i) => {
        b.classList.toggle('active', PHOTO_ZOOMS[i] === z)
        b.setAttribute('aria-pressed', String(PHOTO_ZOOMS[i] === z))
      })
      draw()
    }
    const nudge = (dx: number, dy: number): void => {
      shot.x += dx / shot.zoom
      shot.y += dy / shot.zoom
      draw()
    }
    const zooms = PHOTO_ZOOMS.map((z) =>
      button(`\u00d7${z}`, () => {
        const c = cropSize(shot.zoom)
        zoomTo(z, shot.x + c.w / 2, shot.y + c.h / 2)
      }),
    )
    const aim = el('div', 'photo-row')
    const arrow = (label: string, key: TranslationKey, dx: number, dy: number): HTMLButtonElement => {
      const b = button(label, () => nudge(dx, dy))
      tip(b, t(key))
      b.setAttribute('aria-label', t(key))
      return b
    }
    aim.append(
      ...zooms,
      arrow('\u2190', 'photo.left', -NUDGE, 0),
      arrow('\u2191', 'photo.up', 0, -NUDGE),
      arrow('\u2193', 'photo.down', 0, NUDGE),
      arrow('\u2192', 'photo.right', NUDGE, 0),
      button(t('photo.again'), () => {
        const again = this.host.capture()
        if (!again) return
        shot.scene = again.canvas
        shot.phase = world.scenePhase
        zoomTo(shot.zoom, again.x, again.y)
      }, 'rotate'),
    )

    // Marcos: se pueden ver todos; los bloqueados dicen cómo conseguirlos y no dejan guardar.
    const frames = el('div', 'photo-row')
    const frameName = el('span', 'tb-grow tb-small')
    frameName.style.textAlign = 'center'
    const step = (d: number): void => {
      const all = framesShown(world.endgame.archive)
      shot.frame = all[(all.indexOf(shot.frame) + d + all.length) % all.length] ?? 'amber'
      if (frameUnlocked(shot.frame, world.endgame.archive)) this.host.chooseFrame(shot.frame)
      refresh()
      draw()
    }
    const prev = button('\u2039', () => step(-1))
    const next = button('\u203a', () => step(1))
    tip(prev, t('photo.prevFrame'))
    tip(next, t('photo.nextFrame'))
    prev.style.flex = next.style.flex = '0 0 26px'
    frames.append(prev, frameName, next)

    const out = el('div', 'photo-row')
    const save = button(t('photo.save'), () => {
      void this.host.save(view.toDataURL('image/png')).then((ok) => setText(status, t(ok ? 'photo.saved' : 'photo.notSaved')))
    }, 'export')
    out.append(save)
    const copyFn = this.host.copy
    const copy = copyFn
      ? button(t('photo.copy'), () => {
          void copyFn(view).then((ok) => setText(status, t(ok ? 'photo.copied' : 'photo.notCopied')))
        }, 'card')
      : null
    if (copy) out.append(copy)
    // (L4·47) Pegatinas: se encienden y apagan sin salir de la fotografía.
    for (const s of PHOTO_STICKERS) {
      const b = button('', () => {
        const on = shot.stickers.includes(s)
        shot.stickers = PHOTO_STICKERS.filter((x) => (x === s ? !on : shot.stickers.includes(x)))
        this.host.chooseStickers(shot.stickers)
        mark()
        draw()
      }, s)
      b.style.flex = '0 0 26px'
      tip(b, t(`photo.sticker.${s}`))
      const mark = (): void => {
        const on = shot.stickers.includes(s)
        b.classList.toggle('active', on)
        b.setAttribute('aria-pressed', String(on))
      }
      mark()
      out.append(b)
    }
    const refresh = (): void => {
      const ok = frameUnlocked(shot.frame, world.endgame.archive)
      const g = frameGoal(shot.frame, world.endgame.archive)
      const all = framesShown(world.endgame.archive)
      setText(frameName, `${t(`photo.frame.${shot.frame}`)} (${all.indexOf(shot.frame) + 1}/${all.length})`)
      setText(status, ok ? t('photo.drag') : t('photo.locked', { need: needOf(shot.frame, g.need), have: g.have, n: g.need }))
      setDisabled(save, !ok)
      if (copy) setDisabled(copy, !ok)
    }

    // Arrastrar la fotografía mueve el encuadre.
    let drag: { x: number; y: number } | null = null
    view.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY }
      view.setPointerCapture(e.pointerId)
    })
    view.addEventListener('pointermove', (e) => {
      if (!drag) return
      const k = VIEW_W / (view.getBoundingClientRect().width || VIEW_W)
      nudge((drag.x - e.clientX) * k, (drag.y - e.clientY) * k)
      drag = { x: e.clientX, y: e.clientY }
    })
    const drop = (): void => { drag = null }
    view.addEventListener('pointerup', drop)
    view.addEventListener('pointercancel', drop)

    root.append(head, view, aim, frames, out, status)
    document.documentElement.classList.add('photo')
    this.parent.append(root)
    this.root = root
    window.addEventListener('keydown', this.onKey)
    zoomTo(PHOTO_ZOOMS[1], got.x, got.y)
    refresh()
    save.focus()
    return true
  }

  close(): void {
    if (!this.root) return
    window.removeEventListener('keydown', this.onKey)
    this.root.remove()
    this.root = null
    document.documentElement.classList.remove('photo')
    this.host.closed()
  }
}

