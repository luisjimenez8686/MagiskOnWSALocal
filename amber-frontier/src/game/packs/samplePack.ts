import { PACK } from '../config'

/** Paquete de muestra que se deja en `packs/` la primera vez que se abre la carpeta: enseña las tres clases de pieza. */
export const SAMPLE_PACK = {
  format: PACK.format,
  version: PACK.version,
  id: 'helechal',
  name: 'Helechal',
  author: 'Amber Frontier',
  themes: [
    { id: 'penumbra', name: 'Penumbra', panel: '#1c2618', ink: '#eef0d8', accent: '#d8c24a' },
    { id: 'herbario', name: 'Herbario', panel: '#eef0dc', ink: '#26301a', accent: '#3d5a14', muted: '#465232', line: '#9aa67c' },
  ],
  uniforms: [
    { id: 'helecho', name: 'Helecho', main: '#5c7a34', shadow: '#26371c', light: '#c8dc8c' },
    { id: 'corteza', name: 'Corteza', main: '#7a5236', shadow: '#33201c', light: '#dcb488' },
  ],
  crests: [
    {
      id: 'brote', name: 'Brote', shield: 'heater', icon: 'leaf', field: '#26371c', mark: '#c8dc8c',
      figure: [
        '...####....',
        '..#+++##...',
        '.#+....##..',
        '.#..##..##.',
        '.#.#+.#.##.',
        '.##..##.##.',
        '..####.+#-.',
        '......+##..',
        '#+#..+##.#+',
        '.####+#-##.',
        '....+#-....',
      ],
    },
  ],
} as const
