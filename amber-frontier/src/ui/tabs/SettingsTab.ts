import { POMODORO, PRESENCE, PRODUCTIVITY, type RestMinutes } from '../../game/config'
import { getLocale, LOCALE_INFO, LOCALES, t } from '../../i18n'
import { activeShotKey, meetingKeyLabel, POMO_KEYS, pomoKeyLabel, SHOT_KEYS, shotKeyLabel, STRIP_SIZES } from '../../../shared/ipc'
import { ANCHORS, BREAK_TIPS, clampOpacity, HOVER_DIMS, MEETING_KEYS, POMO_CHAINS, POMO_BELLS, POMO_PRESETS, PROFILE_IDS, profileOf, UI_SCALES, UI_SOUNDS, UI_THEMES, type UiScale, type UiTheme } from '../../game/Settings'
import { HUD_ACTIONS, pickQuick, type HudAction } from '../../game/HudQuick'
import { button, choice, copyText, el, section, setLabel, setText, slider, toggle, tip } from '../dom'
import { commandHelp } from '../commandHelp'
import { jukeboxBlock } from '../jukeboxBlock'
import { quietBlock } from '../quietBlock'
import { studyBlock } from '../studyBlock'
import { baseTheme } from '../../game/packs/PackSchema'
import { packCredit, packsBlock } from '../packsBlock'
import { slotsBlock } from '../slotsBlock'
import { dressTheme } from '../packTheme'
import { iconImg, type IconId } from '../../render/IconArt'
import type { TabRender } from '../types'
import { DEMO_MODE } from '../../game/demo'
import { DEBUG_BUILD } from '../../platform/build'
import { ACHIEVEMENT_IDS } from '../../game/progression/AchievementSystem'

function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString(LOCALE_INFO[getLocale()].htmlLang, { hour: '2-digit', minute: '2-digit' })
}

/** Iconos de los accesos rápidos en su selector. */
const QUICK_ICON: Readonly<Record<HudAction, IconId>> = { mode: 'park', leader: 'rotate', pomodoro: 'timer', focus: 'frame', peaceful: 'peace', meeting: 'briefcase', photo: 'camera', duck: 'sound' }

/** Ajustes: idioma, audio y paisajes sonoros, escenario, atenuar, privacidad, guardado y Steam (y, solo en desarrollo, depuración). */
export const renderSettingsTab: TabRender = (root, ctx) => {
  const { world, actions } = ctx
  const s = (): typeof world.settings => world.settings
  const set = actions.setSettings

  if (DEMO_MODE) root.append(el('div', 'tb-small tb-muted', t('ui.demo.banner')))
  const lang = section(t('ui.set.language'), 'settings')
  lang.append(choice(LOCALES.map((l) => ({ value: l, label: LOCALE_INFO[l].native })), getLocale(), (v) => set({ locale: v })))
  root.append(lang)

  // (L3·37/38) Perfiles rápidos y Modo Reunión.
  const prof = section(t('ui.set.profiles'), 'briefcase')
  const profRow = el('div', 'tb-choice')
  const profBtns = PROFILE_IDS.map((id) => {
    const b = button(t(`profile.${id}`), () => actions.applyProfile(id))
    tip(b, t(`profile.${id}.tip`))
    profRow.append(b)
    return () => b.classList.toggle('active', profileOf(s()) === id)
  })
  const profNote = el('div', 'tb-small tb-muted')
  prof.append(profRow, profNote, toggle(t('ui.set.meeting'), s().meeting, (v) => set({ meeting: v })), el('div', 'tb-small tb-muted', t('ui.set.meetingNote')))
  const keyNote = el('div', 'tb-small')
  if (actions.desktop) {
    prof.append(
      el('div', 'tb-small tb-muted', t('ui.set.meetingKey')),
      choice(MEETING_KEYS.map((k) => ({ value: k, label: meetingKeyLabel(k) || t('ui.set.noKey') })), s().meetingKey, (v) => set({ meetingKey: v })),
      keyNote,
    )
  }
  root.append(prof)

  // (L5·74) Horario tranquilo: hasta dos franjas al día.
  const quiet = quietBlock(world, set)
  root.append(quiet.root)

  // (L5·77) Atajos globales, siempre de una lista cerrada.
  const extraNote = el('div', 'tb-small')
  if (actions.desktop) {
    const keys = section(t('ui.set.keys'), 'tablet')
    const none = t('ui.set.noKey')
    keys.append(
      el('div', 'tb-small tb-muted', t('ui.set.pomoKey')),
      choice(POMO_KEYS.map((k) => ({ value: k, label: pomoKeyLabel(k) || none })), s().pomoKey, (v) => set({ pomoKey: v })),
      el('div', 'tb-small tb-muted', t('ui.set.shotKey')),
      choice(SHOT_KEYS.map((k) => ({ value: k, label: shotKeyLabel(k) || none })), s().shotKey, (v) => set({ shotKey: v })),
      extraNote,
      el('div', 'tb-small tb-muted', t('ui.set.keysNote')),
    )
    root.append(keys)
  }

  root.append(commandHelp())

  // Descanso en la base: la historia solo avanza con la computadora en uso.
  const rest = section(t('ui.set.rest'), 'moon')
  rest.append(
    choice(PRESENCE.options.map((m) => ({ value: String(m), label: t('ui.set.restMinutes', { n: m }) })), String(s().restMinutes), (v) => {
      const m = PRESENCE.options.find((x) => String(x) === v)
      if (m !== undefined) set({ restMinutes: m as RestMinutes })
    }),
    el('div', 'tb-small tb-muted', t('ui.set.restNote')),
  )
  root.append(rest)

  // (L3·33/36) Racha: Modo Días Laborales y Escudos.
  const streak = section(t('ui.set.streak'), 'shield')
  const streakLine = el('div', 'tb-row tb-small tb-strong')
  streak.append(streakLine, el('div', 'tb-small tb-muted', t('ui.set.shieldNote')), toggle(t('ui.set.weekdays'), s().weekdays, (v) => set({ weekdays: v })), el('div', 'tb-small tb-muted', t('ui.set.weekdaysNote')))
  root.append(streak)
  let lastStreak = ''

  // (F6·45/46/50) Vista, ventana y accesibilidad.
  // (L3·43) Tema: cada botón lleva `data-theme`, así que se ve con sus propios colores.
  const looks = section(t('ui.set.theme'), 'tablet')
  const themes = el('div', 'tb-themes')
  const themeBtn = (base: UiTheme, label: string, on: () => boolean, pick: () => void): { b: HTMLButtonElement; on: () => boolean } => {
    const b = el('button', 'tb-theme')
    b.type = 'button'
    b.dataset['interactive'] = ''
    b.dataset['theme'] = base
    b.append(el('span', 'tb-theme-dot'), el('span', '', label))
    b.addEventListener('click', (e) => {
      e.stopPropagation()
      pick()
      paintThemes()
    })
    themes.append(b)
    return { b, on }
  }
  const packed = (): boolean => world.packs.theme(s().packTheme) !== null
  const themeBtns = UI_THEMES.map((id) => themeBtn(id, t(`theme.${id}`), () => !packed() && s().theme === id, () => set({ theme: id, packTheme: '' })))
  // (L5·10) Los de los paquetes, cada uno con sus colores.
  for (const p of world.packs.packs) for (const th of p.themes) {
    const key = `${p.id}/${th.id}`
    const x = themeBtn(baseTheme(th), th.name, () => s().packTheme === key, () => set({ packTheme: key }))
    dressTheme(x.b.style, th)
    tip(x.b, packCredit(p))
    themeBtns.push(x)
  }
  const paintThemes = (): void => {
    for (const { b, on } of themeBtns) {
      b.classList.toggle('active', on())
      b.setAttribute('aria-pressed', String(on()))
    }
  }
  paintThemes()
  looks.append(themes)
  root.append(looks)
  const packs = packsBlock(world, actions)
  if (actions.desktop || world.packs.rev > 0) root.append(packs.root)

  const view = section(t('ui.set.view'), 'biome_fern')
  view.dataset['anchor'] = 'window'
  const phaseBtn = button('', () => world.dayNight.cycleOverride(), 'sun')
  view.append(
    choice([{ value: 'diorama' as const, label: t('ui.set.viewDiorama') }, { value: 'focus' as const, label: t('ui.set.viewFocus') }], s().viewMode, (v) => set({ viewMode: v })),
    el('div', 'tb-small tb-muted', t('ui.set.strip')),
    choice(STRIP_SIZES.map((id) => ({ value: id, label: t(`strip.${id}`) })), s().strip, (v) => set({ strip: v })),
    el('div', 'tb-small tb-muted', t('ui.set.stripMini')),
    el('div', 'tb-small tb-muted', t('ui.set.uiScale')),
    choice(UI_SCALES.map((k) => ({ value: String(k), label: `${Math.round(k * 100)} %` })), String(s().uiScale), (v) => {
      const k = UI_SCALES.find((x) => String(x) === v)
      if (k !== undefined) set({ uiScale: k as UiScale })
    }),
    phaseBtn,
  )
  if (actions.desktop) {
    view.append(
      toggle(t('ui.set.autoHide'), s().autoHideFullscreen, (v) => set({ autoHideFullscreen: v })),
      el('div', 'tb-small tb-muted', t('ui.set.anchor')),
      choice(ANCHORS.map((a) => ({ value: a, label: t(`tray.anchor.${a}`) })), s().anchor, (v) => set({ anchor: v })),
      el('div', 'tb-small tb-muted', t('ui.set.anchorNote')),
      el('div', 'tb-small tb-muted', t('ui.set.edge')),
      choice([{ value: 'bottom' as const, label: t('ui.set.edgeBottom') }, { value: 'top' as const, label: t('ui.set.edgeTop') }], s().edge, (v) => set({ edge: v })),
    )
  }
  root.append(view)

  // (L5·96) Todo lo que ayuda a ver y a no marearse, junto.
  const access = section(t('ui.set.access'), 'eye')
  access.dataset['anchor'] = 'access'
  const camera = toggle(t('ui.set.stillCam'), world.stillCamera, (v) => set({ stillCamera: v }))
  const calmCam = camera.querySelector('input') as HTMLInputElement
  access.append(
    toggle(t('ui.set.still'), world.still, (v) => {
      set({ reduceMotion: v })
      // Mientras no se toque la cámara, va con esto.
      calmCam.checked = world.stillCamera
    }),
    el('div', 'tb-small tb-muted', t('ui.set.stillNote')),
    camera,
    el('div', 'tb-small tb-muted', t('ui.set.stillCamNote')),
    toggle(t('ui.set.shake'), s().screenShake, (v) => set({ screenShake: v })),
    toggle(t('ui.set.cleanFont'), s().cleanFont, (v) => set({ cleanFont: v })),
    el('div', 'tb-small tb-muted', t('ui.set.cleanFontNote')),
    toggle(t('ui.set.colorblind'), s().colorblind, (v) => set({ colorblind: v })),
    // (L5·75) Noche de oficina.
    toggle(t('ui.set.softNight'), s().softNight, (v) => set({ softNight: v })),
    el('div', 'tb-small tb-muted', t('ui.set.softNightNote')),
  )
  root.append(access)

  // (L4·84) Los dos accesos rápidos de la barra: al pulsar otro, sale el más antiguo.
  const quick = section(t('ui.set.hud'), 'tablet')
  const quickRow = el('div', 'tb-choice')
  const quickBtns = HUD_ACTIONS.map((a) => {
    const b = button(t(`hud.quick.${a}`), () => {
      set({ hudQuick: pickQuick(s().hudQuick, a) })
      paintQuick()
    }, QUICK_ICON[a])
    quickRow.append(b)
    return { a, b }
  })
  const paintQuick = (): void => {
    for (const { a, b } of quickBtns) {
      const on = s().hudQuick.includes(a)
      b.classList.toggle('active', on)
      b.setAttribute('aria-pressed', String(on))
    }
  }
  paintQuick()
  quick.append(quickRow, el('div', 'tb-small tb-muted', t('ui.set.hudNote')))
  // (L5·1) La Tableta se va destapando con el juego, salvo que se quiera ver entera.
  quick.append(toggle(t('ui.set.allPanels'), s().allPanels, (v) => set({ allPanels: v })), el('div', 'tb-small tb-muted', t('ui.set.allPanelsNote')))
  root.append(quick)

  // (F6·48) Productividad.
  const prod = section(t('ui.set.productivity'), 'timer')
  // (L4·86) Perfil a medida: de 10 a 90 min de foco y de 2 a 20 de descanso.
  const PC = PRODUCTIVITY.custom
  const mins = (v: number): string => t('ui.focus.min', { m: v })
  const custom = el('div', 'tb-stack')
  custom.append(
    slider(t('ui.set.pomoFocus'), s().pomoFocus, PC.focusMin, PC.focusMax, PC.focusStep, (v) => set({ pomoFocus: v }), mins),
    slider(t('ui.set.pomoRest'), s().pomoBreak, PC.restMin, PC.restMax, 1, (v) => set({ pomoBreak: v }), mins),
  )
  const boost = (i: number): number => Math.round((POMODORO.chain.boosts[i] ?? 0) * 100)
  const paintCustom = (): void => {
    custom.hidden = s().pomoPreset !== 'custom'
  }
  paintCustom()
  prod.append(
    el('div', 'tb-small tb-muted', t('ui.set.pomo')),
    choice(POMO_PRESETS.map((id) => ({ value: id, label: t(`pomo.${id}`) })), s().pomoPreset, (v) => {
      set({ pomoPreset: v })
      paintCustom()
    }),
    custom,
    // (L5·72) Focos seguidos.
    el('div', 'tb-small tb-muted', t('ui.set.chain')),
    choice(POMO_CHAINS.map((n) => ({ value: String(n), label: `\u00d7${n}` })), String(s().pomoChain), (v) => {
      const n = POMO_CHAINS.find((x) => String(x) === v)
      if (n !== undefined) set({ pomoChain: n })
    }),
    el('div', 'tb-small tb-muted', t('ui.hud.chainTip', { a: boost(0), b: boost(1), c: boost(2) })),
    el('div', 'tb-small tb-muted', t('ui.set.pomoBell')),
    choice(POMO_BELLS.map((id) => ({ value: id, label: t(`bell.${id}`) })), s().pomoBell, (v) => {
      set({ pomoBell: v })
      // Se elige de oído.
      actions.uiSound(v)
    }),
    el('div', 'tb-small tb-muted', t('ui.set.breakTip')),
    choice(BREAK_TIPS.map((id) => ({ value: id, label: t(`breakTip.${id}`) })), s().breakTip, (v) => set({ breakTip: v })),
    el('div', 'tb-small tb-muted', t('ui.set.breakTipNote')),
    toggle(t('ui.set.peaceful'), s().peaceful, (v) => set({ peaceful: v })),
    toggle(t('ui.set.autoFocusEmergency'), s().autoFocusEmergency, (v) => set({ autoFocusEmergency: v })),
    el('div', 'tb-small tb-muted', t('ui.set.autoFocusEmergencyNote')),
    toggle(t('ui.set.autoParkBreak'), s().autoParkBreak, (v) => set({ autoParkBreak: v })),
    toggle(t('ui.set.eyeBreak'), s().eyeBreak, (v) => set({ eyeBreak: v })),
    el('div', 'tb-small tb-muted', t('ui.set.flowNote')),
  )
  if (actions.desktop) prod.append(toggle(t('ui.set.pomoNotify'), s().pomoNotify, (v) => set({ pomoNotify: v })))
  root.append(prod)

  // (L3·39) Ahorro de batería.
  const power = section(t('ui.set.power'), 'battery')
  const powerLine = el('div', 'tb-small tb-muted')
  power.append(toggle(t('ui.set.batterySaver'), s().batterySaver, (v) => set({ batterySaver: v })), el('div', 'tb-small tb-muted', t('ui.set.batteryNote')), powerLine)
  if (actions.desktop) root.append(power)

  const audio = section(t('ui.set.audio'), 'sound')
  audio.append(
    toggle(t('ui.set.mute'), s().muted, (v) => set({ muted: v })),
    slider(t('ui.set.volume'), s().volume, 0, 1, 0.05, (v) => set({ volume: v })),
    toggle(t('ui.set.ambient'), s().ambientOn, (v) => set({ ambientOn: v })),
    toggle(t('ui.set.office'), s().officeMode, (v) => set({ officeMode: v })),
    toggle(t('ui.set.safari'), s().parkView === 'safari', (v) => set({ parkView: v ? 'safari' : 'classic' })),
    slider(t('ui.set.ambientVolume'), s().ambientVolume, 0, 1, 0.05, (v) => set({ ambientVolume: v })),
    // (L5·88) Con qué suena la Tableta; al elegir se oye una muestra.
    el('div', 'tb-small tb-muted', t('ui.set.uiSound')),
    choice(UI_SOUNDS.map((id) => ({ value: id, label: t(`uisound.${id}`) })), s().uiSound, (v) => {
      set({ uiSound: v })
      actions.uiSound('tab')
    }),
  )
  root.append(audio)

  const juke = jukeboxBlock(ctx)
  root.append(juke.root)
  const study = studyBlock(ctx)
  root.append(study.root)

  const music = section(t('ui.set.music'), 'music')
  const musicOn = toggle(t('ui.set.musicOn'), !s().musicMuted, (v) => set({ musicMuted: !v }))
  const musicBox = musicOn.querySelector('input')
  music.append(
    musicOn,
    slider(t('ui.set.musicVolume'), s().musicVolume, 0, 1, 0.05, (v) => set({ musicVolume: v })),
    choice(
      [{ value: 'generative' as const, label: t('ui.set.musicGenerative') }, { value: 'local' as const, label: t('ui.set.musicLocal', { n: s().musicTracks.length }) }],
      s().musicSource,
      (v) => set({ musicSource: v }),
    ),
    toggle(t('ui.set.musicDynamic'), s().musicDynamic, (v) => set({ musicDynamic: v })),
    toggle(t('ui.set.musicSync'), s().musicSync, (v) => set({ musicSync: v })),
    toggle(t('ui.set.musicLabel'), s().musicLabel, (v) => set({ musicLabel: v })),
  )
  if (actions.desktop) music.append(button(t('ui.set.musicPick'), () => actions.pickMusic(), 'import'))
  root.append(music)

  const scene = section(t('ui.set.scenery'), 'biome_fern')
  scene.append(
    choice([{ value: 'full' as const, label: t('ui.set.sceneFull') }, { value: 'ground' as const, label: t('ui.set.sceneGround') }], s().sceneryMode, (v) => set({ sceneryMode: v })),
    slider(t('ui.set.opacity'), s().sceneryOpacity, 0.35, 1, 0.05, (v) => set({ sceneryOpacity: clampOpacity(v) })),
    // (L5·78) Qué hace la franja bajo el cursor.
    el('div', 'tb-small tb-muted', t('ui.set.hover')),
    choice(HOVER_DIMS.map((id) => ({ value: id, label: t(`hover.${id}`) })), s().hoverDim, (v) => set({ hoverDim: v })),
    el('div', 'tb-small tb-muted', t('ui.set.hoverNote')),
    // (L5·71) Reloj discreto.
    toggle(t('ui.set.clock'), s().sceneClock, (v) => set({ sceneClock: v })),
    el('div', 'tb-small tb-muted', t('ui.set.clockNote')),
    toggle(t('ui.set.weather'), s().weatherEnabled, (v) => set({ weatherEnabled: v })),
    toggle(t('ui.set.seasonal'), s().seasonalPark, (v) => set({ seasonalPark: v })),
    toggle(t('ui.park.tour'), s().parkTour, (v) => set({ parkTour: v })),
    toggle(t('ui.set.voyage'), s().seaVoyage, (v) => set({ seaVoyage: v })),
  )
  root.append(scene)

  const privacy = section(t('ui.set.privacy'), 'alert')
  privacy.dataset['anchor'] = 'streamer'
  // (L5·95) Modo Streamer / Co-Working.
  const shotLine = el('div', 'tb-small')
  privacy.append(
    toggle(t('ui.set.streamer'), s().streamer, (v) => set({ streamer: v })),
    el('div', 'tb-small tb-muted', t('ui.set.streamerNote')),
  )
  if (actions.desktop) privacy.append(el('div', 'tb-small tb-muted', t('ui.set.streamerDialogs')), shotLine)
  privacy.append(
    button(t('ui.set.cleanShot'), () => actions.cleanShot(), 'camera'),
    toggle(t('ui.set.activity'), s().activityEnabled, (v) => set({ activityEnabled: v })),
    el('div', 'tb-small tb-muted', t('ui.set.activityNote')),
  )
  if (actions.desktop) privacy.append(toggle(t('ui.set.openAtLogin'), s().openAtLogin, (v) => set({ openAtLogin: v })))
  root.append(privacy)

  const save = section(t('ui.set.save'), 'export')
  // (L5·92) Tres partidas.
  save.append(slotsBlock(world, actions))
  const saveRow = el('div', 'tb-row tb-wrap')
  saveRow.append(
    button(t('ui.set.export'), () => actions.exportSave(), 'export'),
    button(t('ui.set.import'), () => actions.importSave(), 'import'),
    button(t('ui.set.card'), () => actions.exportCard(), 'card'),
    button(t('ui.set.postcard'), () => actions.exportPostcard(), 'camera'),
  )
  if (actions.desktop) saveRow.append(button(t('ui.set.copyCard'), () => actions.copyCard(), 'card'))
  save.append(saveRow, el('div', 'tb-small tb-muted', t('ui.set.saveNote')))
  root.append(save)

  const steam = section(t('ui.set.steam'), 'steam')
  const steamLine = el('div', 'tb-small')
  const cloudLine = el('div', 'tb-small tb-muted')
  steam.append(steamLine, cloudLine, el('div', 'tb-small tb-muted', t('ui.set.steamAch', { n: world.achievements.unlocked.size, total: ACHIEVEMENT_IDS.length })))
  root.append(steam)

  // (L5·98) Diagnóstico en un clic: se copia y se enseña tal cual, para que se vea qué lleva.
  const support = section(t('ui.set.support'), 'wrench')
  support.dataset['anchor'] = 'support'
  const diagnosis = el('pre', 'tb-diag tb-small')
  diagnosis.hidden = true
  const copyDiag = button(t('ui.set.diag'), () => {
    void actions.diagnostic().then(async (text) => {
      diagnosis.textContent = text
      diagnosis.hidden = false
      setLabel(copyDiag, t((await copyText(text)) ? 'ui.set.diagCopied' : 'ui.set.diagFailed'))
    })
  }, 'scroll')
  support.append(el('div', 'tb-small tb-muted', t('ui.set.diagNote')), copyDiag, diagnosis)
  root.append(support)

  if (DEBUG_BUILD) {
    const debug = section(t('ui.set.debug'), 'alert')
    debug.append(
      toggle(t('ui.set.hitboxes'), s().debugHitboxes, (v) => set({ debugHitboxes: v })),
      button(t('ui.set.testPomodoro'), () => world.startPomodoro(Date.now(), true), 'timer'),
    )
    root.append(debug)
  }

  return () => {
    for (const f of profBtns) f()
    const cur = profileOf(s())
    setText(profNote, cur ? t(`profile.${cur}.tip`) : t('ui.set.profileCustom'))
    if (actions.desktop) setText(keyNote, actions.meetingKeyFree() ? '' : t('toast.keyTakenText'))
    if (actions.desktop) {
      const free = actions.extraKeysFree()
      setText(extraNote, free.pomo && free.shot ? '' : t('toast.keyTakenText'))
    }
    quiet.update()
    juke.update()
    study.update()
    // La gramola también enciende la música.
    if (musicBox) musicBox.checked = !s().musicMuted
    const pw = actions.power()
    setText(powerLine, t(pw.saving ? 'ui.set.powerSaving' : pw.battery ? 'ui.set.powerBattery' : 'ui.set.powerAc'))
    const sk = world.streak
    const line = `${sk.state.current}|${sk.state.shields}|${sk.shieldCap}`
    if (line !== lastStreak) {
      lastStreak = line
      const row: Node[] = [document.createTextNode(t('ui.set.streakLine', { n: sk.state.current, s: sk.state.shields, max: sk.shieldCap }))]
      for (let i = 0; i < sk.shieldCap; i++) row.push(iconImg('shield', i < sk.state.shields ? '' : 'tb-dim'))
      streakLine.replaceChildren(...row)
    }
    const st = actions.steamStatus()
    // (L3·48) Hora de la última sincronización de Steam Cloud.
    setText(cloudLine, !st.available || !st.cloudEnabled ? '' : st.cloudFailed ? t('ui.set.cloudFailed') : st.cloudSyncedAt === null ? t('ui.set.cloudWaiting') : t('ui.set.cloudSynced', { time: clockTime(st.cloudSyncedAt) }))
    cloudLine.classList.toggle('tb-warn', st.cloudFailed)
    packs.update()
    setText(shotLine, s().streamer ? t('ui.set.cleanShotKey', { key: shotKeyLabel(activeShotKey(s())) }) : '')
    setText(steamLine, st.available
      ? t('ui.set.steamOn', { name: s().streamer ? t('ui.set.steamHidden') : st.personaName ?? '-', cloud: t(st.cloudEnabled ? 'ui.on' : 'ui.off') })
      : t('ui.set.steamOff'))
    const o = world.dayNight.override
    const label = t('ui.set.phase', { phase: o === 'auto' ? t('ui.auto') : t(`phase.${o}`) })
    if (phaseBtn.lastChild?.textContent !== label) phaseBtn.lastChild!.textContent = label
  }
}
