import type { WeatherKind } from '../game/world/biomes'
import type { IconId } from '../render/IconArt'

export const WEATHER_ICON: Readonly<Record<WeatherKind, IconId>> = { clear: 'sun', rain: 'rain', storm: 'storm', fog: 'fog', ash: 'ash', aurora: 'aurora', sandstorm: 'sandstorm', spores: 'spores', mineral: 'mineral', eclipse: 'eclipse' }
