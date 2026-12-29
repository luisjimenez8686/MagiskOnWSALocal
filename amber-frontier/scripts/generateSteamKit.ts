import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ACHIEVEMENT_IDS, achievementNeed, type AchievementId } from '../src/game/progression/AchievementSystem'
import { LOCALES, tIn, type Locale, type TranslationKey } from '../src/i18n'
import { STEAM_ACHIEVEMENTS } from '../src/platform/steamAchievements'
import { achievementPicture } from './steam/achievementArt'
import { EMOTES, emote } from './steam/emotes'
import { jpegWithin, png } from './steam/encode'
import { greyed, times } from './steam/enlarge'
import { GUIDE, PROFILE_TITLES } from './steam/guide'
import { PROFILES, profile } from './steam/profile'
import { pixelsOf, withSoftCanvas } from './steam/SoftCanvas'

/**
 * (L5·91) Kit de imágenes para Steam: `npm run steam:kit` lo deja en `dist-steam-kit/`. Se dibuja con el mismo arte del juego
 * (`Painter`, los sprites y `IconArt`) y sin navegador, así que si cambia un dinosaurio basta con volver a generarlo.
 */

export { appIcon, ICON_SIZES, icoFile } from './steam/appIcon'
export { achievementPicture, pixelsOf, png, profile, withSoftCanvas }

/** Medidas que pide Steamworks. */
export const STEAM_SIZES = { achievement: 256, emoteSmall: 18, emoteLarge: 54, profileW: 1920, profileH: 1080, profileBytes: 350_000 } as const

/** Nombre de cada idioma del juego en Steamworks. */
export const STEAM_LANGUAGE: Readonly<Record<Locale, string>> = { es: 'spanish', en: 'english', pt: 'brazilian', fr: 'french', de: 'german' }

export interface KitFile { readonly file: string; readonly bytes: number }

/** Casilla de un CSV: entre comillas si hace falta. */
const cell = (v: string): string => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)

export function apiName(id: AchievementId): string {
  const name = STEAM_ACHIEVEMENTS[id]
  if (!name) throw new Error(`El logro ${id} no tiene nombre de Steam`)
  return name
}

/** Nombre y texto de los logros en los cinco idiomas, una fila por logro. */
export function achievementSheet(): string {
  const head = ['api_name', 'icon_achieved', 'icon_unachieved', 'goal', ...LOCALES.flatMap((l) => [`${STEAM_LANGUAGE[l]}_name`, `${STEAM_LANGUAGE[l]}_description`])]
  const rows = ACHIEVEMENT_IDS.map((id) => {
    const api = apiName(id)
    const texts = LOCALES.flatMap((l) => [tIn(l, `ach.${id}.name` as TranslationKey), tIn(l, `ach.${id}.text` as TranslationKey)])
    return [api, `${api}_ACHIEVED.png`, `${api}_UNACHIEVED.png`, String(achievementNeed(id)), ...texts].map(cell).join(',')
  })
  // La marca del principio hace que Excel lea bien las tildes.
  return `\ufeff${[head.join(','), ...rows].join('\r\n')}\r\n`
}

export function generateSteamKit(outDir: string, log: (line: string) => void = () => undefined): readonly KitFile[] {
  const files: KitFile[] = []
  const put = (file: string, data: Uint8Array | string): void => {
    const at = path.join(outDir, file)
    mkdirSync(path.dirname(at), { recursive: true })
    writeFileSync(at, data)
    files.push({ file, bytes: typeof data === 'string' ? Buffer.byteLength(data) : data.length })
  }
  withSoftCanvas(() => {
    for (const id of ACHIEVEMENT_IDS) {
      const picture = times(pixelsOf(achievementPicture(id).p.canvas()), 2)
      put(`achievements/${apiName(id)}_ACHIEVED.png`, png(picture))
      put(`achievements/${apiName(id)}_UNACHIEVED.png`, png(greyed(picture)))
    }
    log(`Logros: ${ACHIEVEMENT_IDS.length} en color y ${ACHIEVEMENT_IDS.length} en gris, ${STEAM_SIZES.achievement} × ${STEAM_SIZES.achievement}`)
    for (const id of EMOTES) for (const size of [STEAM_SIZES.emoteSmall, STEAM_SIZES.emoteLarge] as const) put(`emoticons/${id}_${size}.png`, png(emote(id, size)))
    log(`Emoticonos: ${EMOTES.length}, a ${STEAM_SIZES.emoteSmall} y ${STEAM_SIZES.emoteLarge} px`)
    for (const id of PROFILES) {
      const { file, quality } = jpegWithin(times(profile(id), 4), STEAM_SIZES.profileBytes)
      put(`backgrounds/${id}.jpg`, file)
      log(`Fondo «${PROFILE_TITLES[id].es}»: ${Math.round(file.length / 1000)} KB, calidad ${quality}`)
    }
  })
  put('achievements.csv', achievementSheet())
  put('LEEME.md', GUIDE)
  return files
}
