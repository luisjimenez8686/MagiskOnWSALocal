import type { Locale } from '../../src/i18n'
import { EMOTES } from './emotes'
import type { ProfileId } from './profile'

/** (L5·91) Título de cada fondo de perfil en los idiomas del juego. */
export const PROFILE_TITLES: Readonly<Record<ProfileId, Readonly<Record<Locale, string>>>> = {
  amber_river: { es: 'El Río de Ámbar', en: 'The Amber River', pt: 'O Rio de Âmbar', fr: 'La Rivière d’ambre', de: 'Der Bernsteinfluss' },
  twilight_garden: { es: 'Jardín Abisal', en: 'Twilight Deep', pt: 'Jardim Abissal', fr: 'Jardin abyssal', de: 'Dämmertiefe' },
  fern_falls: { es: 'Cascada del Valle de Helechos', en: 'Fern Valley Falls', pt: 'Cachoeira do Vale das Samambaias', fr: 'Cascade de la Vallée des fougères', de: 'Wasserfall im Farntal' },
}

const titles = Object.entries(PROFILE_TITLES).map(([id, t]) => `| \`${id}.jpg\` | ${t.es} | ${t.en} | ${t.pt} | ${t.fr} | ${t.de} |`).join('\n')

/** La guía que acompaña a las imágenes. */
export const GUIDE = `# Kit de imágenes para Steam · Amber Frontier

Todo sale del arte del juego. Para volver a generarlo después de un cambio: \`npm run steam:kit\`.

## 1. Logros (carpeta \`achievements\`)

Cada logro tiene dos imágenes PNG de 256 × 256:

- \`NOMBRE_ACHIEVED.png\`: en color, para quien ya lo consiguió.
- \`NOMBRE_UNACHIEVED.png\`: la misma en gris, para quien todavía no.

En Steamworks: **Technical Tools → Edit Steamworks Settings → Stats & Achievements → Achievements**.

1. Crea el logro con el mismo **API Name** que aparece en \`achievements.csv\` (el juego lo llama por ese nombre).
2. Copia del CSV el nombre y la descripción de cada idioma: \`english\`, \`spanish\`, \`brazilian\`, \`french\` y \`german\`.
3. Sube las dos imágenes: **Achieved** la de color y **Unachieved** la gris.
4. Al terminar, publica los cambios en la pestaña **Publish**. Hasta entonces no se ven en el juego.

La columna \`goal\` del CSV dice cuánto hay que juntar. Es solo una ayuda: el juego ya lleva la cuenta.

## 2. Emoticonos (carpeta \`emoticons\`)

Cinco, en PNG transparente y en los dos tamaños que pide Steam (18 × 18 y 54 × 54): ${EMOTES.map((e) => `\`:${e}:\``).join(', ')}.

## 3. Fondos de perfil (carpeta \`backgrounds\`)

Tres, en JPG de 1920 × 1080 y menos de 350 KB. Los lados y la parte de abajo se apagan hasta el negro.

| Archivo | Español | English | Português | Français | Deutsch |
|---|---|---|---|---|---|
${titles}

## Cuándo se pueden subir los emoticonos y los fondos

Los logros, desde el primer día. Los emoticonos y los fondos forman parte del paquete de la comunidad (Steam Trading Cards), que Steam activa solo cuando
el juego llega a ciertas ventas y jugadores. En ese momento pide también los cromos y las insignias, que este kit no incluye.

Documentación: https://partner.steamgames.com/doc/features/achievements/ach_guide y https://partner.steamgames.com/doc/marketing/tradingcards
`
