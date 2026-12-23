import { cladeOf } from './progression/Cladogram'
import { PALEO, SPECIES, type SpeciesId } from './speciesCatalog'

/**
 * Datos reales de cada especie. El significado del nombre está en `species.<id>.means`; el periodo y la longitud, en
 * `PALEO`. Las edades y los pesos son los intervalos que se manejan hoy; `kg: null` = no hay una estimación fiable.
 */
export interface PaleoFacts {
  /** Nombre científico de la especie mejor conocida (o de la especie tipo). */
  sci: string
  /** Edad en millones de años: [más antiguo, más reciente]. */
  ma: readonly [number, number]
  /** Peso estimado de un adulto en kg: [mínimo, máximo]. */
  kg: readonly [number, number] | null
  /** Dónde se han hallado sus fósiles: códigos ISO 3166 de país. */
  at: readonly string[]
  /** Quién nombró el género y en qué año. */
  by: string
  year: number
}

const f = (sci: string, from: number, to: number, kg: readonly [number, number] | null, at: string, by: string, year: number): PaleoFacts =>
  ({ sci, ma: [from, to], kg, at: at.split(' '), by, year })

export const PALEO_FACTS: Readonly<Record<SpeciesId, PaleoFacts>> = {
  triceratops: f('Triceratops horridus', 68, 66, [6000, 9000], 'US CA', 'Marsh', 1889),
  velociraptor: f('Velociraptor mongoliensis', 75, 71, [14, 20], 'MN CN', 'Osborn', 1924),
  brachiosaurus: f('Brachiosaurus altithorax', 154, 150, [28000, 47000], 'US', 'Riggs', 1903),
  stegosaurus: f('Stegosaurus stenops', 155, 145, [3500, 7000], 'US PT', 'Marsh', 1877),
  pteranodon: f('Pteranodon longiceps', 86, 84, [20, 50], 'US', 'Marsh', 1876),
  trex: f('Tyrannosaurus rex', 68, 66, [8000, 9000], 'US CA', 'Osborn', 1905),
  parasaurolophus: f('Parasaurolophus walkeri', 77, 73, [2500, 5000], 'CA US', 'Parks', 1922),
  compsognathus: f('Compsognathus longipes', 150, 145, [1, 3.5], 'DE FR', 'Wagner', 1859),
  gallimimus: f('Gallimimus bullatus', 72, 68, [400, 490], 'MN', 'Osmólska et al.', 1972),
  iguanodon: f('Iguanodon bernissartensis', 126, 122, [3000, 4500], 'BE GB ES DE', 'Mantell', 1825),
  protoceratops: f('Protoceratops andrewsi', 75, 71, [60, 100], 'MN CN', 'Granger & Gregory', 1923),
  dilophosaurus: f('Dilophosaurus wetherilli', 190, 183, [300, 400], 'US', 'Welles', 1970),
  corythosaurus: f('Corythosaurus casuarius', 77, 75, [2800, 3800], 'CA US', 'Brown', 1914),
  deinonychus: f('Deinonychus antirrhopus', 115, 108, [60, 100], 'US', 'Ostrom', 1969),
  troodon: f('Troodon formosus', 77, 75, [40, 50], 'US CA', 'Leidy', 1856),
  dimorphodon: f('Dimorphodon macronyx', 200, 190, [1, 3], 'GB', 'Owen', 1859),
  diplodocus: f('Diplodocus carnegii', 154, 150, [12000, 15000], 'US', 'Marsh', 1878),
  styracosaurus: f('Styracosaurus albertensis', 76, 75, [1800, 2700], 'CA', 'Lambe', 1913),
  spinosaurus: f('Spinosaurus aegyptiacus', 100, 94, [6500, 7500], 'EG MA', 'Stromer', 1915),
  ankylosaurus: f('Ankylosaurus magniventris', 68, 66, [4800, 8000], 'US CA', 'Brown', 1908),
  pachycephalosaurus: f('Pachycephalosaurus wyomingensis', 70, 66, [370, 450], 'US CA', 'Brown & Schlaikjer', 1943),
  kentrosaurus: f('Kentrosaurus aethiopicus', 155, 150, [700, 1600], 'TZ', 'Hennig', 1915),
  edmontosaurus: f('Edmontosaurus regalis', 73, 66, [4000, 5600], 'CA US', 'Lambe', 1917),
  nodosaurus: f('Nodosaurus textilis', 100, 94, [1200, 3500], 'US', 'Marsh', 1889),
  oviraptor: f('Oviraptor philoceratops', 75, 71, [33, 40], 'MN', 'Osborn', 1924),
  pachyrhinosaurus: f('Pachyrhinosaurus canadensis', 74, 68, [3000, 4000], 'CA US', 'Sternberg', 1950),
  chasmosaurus: f('Chasmosaurus belli', 77, 75, [1500, 2000], 'CA', 'Lambe', 1914),
  allosaurus: f('Allosaurus fragilis', 155, 145, [1700, 2700], 'US PT', 'Marsh', 1877),
  carnotaurus: f('Carnotaurus sastrei', 72, 69, [1300, 2100], 'AR', 'Bonaparte', 1985),
  apatosaurus: f('Apatosaurus ajax', 154, 150, [16000, 22000], 'US', 'Marsh', 1877),
  utahraptor: f('Utahraptor ostrommaysi', 139, 135, [250, 500], 'US', 'Kirkland et al.', 1993),
  quetzalcoatlus: f('Quetzalcoatlus northropi', 68, 66, [200, 250], 'US', 'Lawson', 1975),
  giganotosaurus: f('Giganotosaurus carolinii', 100, 95, [6000, 8000], 'AR', 'Coria & Salgado', 1995),
  ichthyosaurus: f('Ichthyosaurus communis', 200, 190, [80, 100], 'GB BE DE PT', 'De la Beche & Conybeare', 1821),
  nothosaurus: f('Nothosaurus mirabilis', 247, 235, null, 'DE FR NL CN IL', 'Münster', 1834),
  archelon: f('Archelon ischyros', 80, 74, [2200, 3200], 'US', 'Wieland', 1896),
  plesiosaurus: f('Plesiosaurus dolichodeirus', 199, 190, null, 'GB', 'De la Beche & Conybeare', 1821),
  dunkleosteus: f('Dunkleosteus terrelli', 382, 358, [950, 1200], 'US CA BE PL MA', 'Lehman', 1956),
  elasmosaurus: f('Elasmosaurus platyurus', 81, 77, null, 'US', 'Cope', 1868),
  tylosaurus: f('Tylosaurus proriger', 90, 70, [6000, 9000], 'US CA', 'Marsh', 1872),
  liopleurodon: f('Liopleurodon ferox', 166, 155, null, 'FR GB DE', 'Sauvage', 1873),
  kronosaurus: f('Kronosaurus queenslandicus', 115, 100, [10000, 12000], 'AU', 'Longman', 1924),
  mosasaurus: f('Mosasaurus hoffmannii', 82, 66, [10000, 15000], 'NL BE US', 'Conybeare', 1822),
  baryonyx: f('Baryonyx walkeri', 130, 125, [1200, 2000], 'GB ES PT', 'Charig & Milner', 1986),
  therizinosaurus: f('Therizinosaurus cheloniformis', 72, 68, [3000, 6000], 'MN', 'Maleev', 1954),
  ouranosaurus: f('Ouranosaurus nigeriensis', 125, 112, [2200, 2200], 'NE', 'Taquet', 1976),
  maiasaura: f('Maiasaura peeblesorum', 77, 76, [2500, 4000], 'US', 'Horner & Makela', 1979),
  psittacosaurus: f('Psittacosaurus mongoliensis', 125, 105, [15, 25], 'MN CN RU', 'Osborn', 1923),
  irritator: f('Irritator challengeri', 113, 110, [500, 1000], 'BR', 'Martill et al.', 1996),
  lambeosaurus: f('Lambeosaurus lambei', 77, 75, [2500, 3300], 'CA', 'Parks', 1923),
  tupandactylus: f('Tupandactylus imperator', 121, 113, null, 'BR', 'Kellner & Campos', 2007),
  suchomimus: f('Suchomimus tenerensis', 125, 112, [2500, 5200], 'NE', 'Sereno et al.', 1998),
  postosuchus: f('Postosuchus kirkpatricki', 228, 202, [250, 300], 'US', 'Chatterjee', 1985),
  deinocheirus: f('Deinocheirus mirificus', 72, 68, [6000, 6500], 'MN', 'Osmólska & Roniewicz', 1970),
  leaellynasaura: f('Leaellynasaura amicagraphica', 118, 105, [4, 8], 'AU', 'Rich & Rich', 1989),
  ugrunaaluk: f('Ugrunaaluk kuukpikensis', 70, 69, null, 'US', 'Mori et al.', 2015),
  ornithomimus: f('Ornithomimus edmontonicus', 76, 66, [150, 170], 'CA US', 'Marsh', 1890),
  alaskacephale: f('Alaskacephale gangloffi', 73, 69, null, 'US', 'Sullivan', 2006),
  edmontonia: f('Edmontonia longiceps', 76, 67, [2500, 3000], 'CA US', 'Sternberg', 1928),
  cryolophosaurus: f('Cryolophosaurus ellioti', 194, 183, [350, 500], 'AQ', 'Hammer & Hickerson', 1994),
  nanuqsaurus: f('Nanuqsaurus hoglundi', 70, 68, null, 'US', 'Fiorillo & Tykoski', 2014),
  muttaburrasaurus: f('Muttaburrasaurus langdoni', 113, 100, [2800, 3000], 'AU', 'Bartholomai & Molnar', 1981),
  yutyrannus: f('Yutyrannus huali', 125, 121, [1100, 1400], 'CN', 'Xu et al.', 2012),
  amargasaurus: f('Amargasaurus cazaui', 130, 120, [2600, 4000], 'AR', 'Salgado & Bonaparte', 1991),
  majungasaurus: f('Majungasaurus crenatissimus', 70, 66, [750, 1100], 'MG', 'Lavocat', 1955),
  torvosaurus: f('Torvosaurus tanneri', 154, 148, [3600, 4100], 'US PT', 'Galton & Jensen', 1979),
  hatzegopteryx: f('Hatzegopteryx thambema', 70, 66, null, 'RO', 'Buffetaut et al.', 2002),
  mapusaurus: f('Mapusaurus roseae', 97, 91, [3000, 5000], 'AR', 'Coria & Currie', 2006),
  saurophaganax: f('Saurophaganax maximus', 154, 150, [2700, 4500], 'US', 'Chure', 1995),
  dreadnoughtus: f('Dreadnoughtus schrani', 76, 70, [38000, 49000], 'AR', 'Lacovara et al.', 2014),
  carcharodontosaurus: f('Carcharodontosaurus saharicus', 100, 94, [5000, 7000], 'MA DZ EG', 'Stromer', 1931),
  argentinosaurus: f('Argentinosaurus huinculensis', 97, 92, [65000, 80000], 'AR', 'Bonaparte & Coria', 1993),
  shuvuuia: f('Shuvuuia deserti', 75, 71, [2.5, 3.5], 'MN', 'Chiappe et al.', 1998),
  khaan: f('Khaan mckennai', 75, 71, null, 'MN', 'Clark et al.', 2001),
  prenocephale: f('Prenocephale prenes', 72, 68, [130, 130], 'MN', 'Maryańska & Osmólska', 1974),
  citipati: f('Citipati osmolskae', 75, 71, [75, 110], 'MN', 'Clark et al.', 2001),
  mononykus: f('Mononykus olecranus', 72, 68, [3, 3.5], 'MN', 'Perle et al.', 1993),
  saichania: f('Saichania chulsanensis', 75, 71, [2000, 2000], 'MN', 'Maryańska', 1977),
  alioramus: f('Alioramus remotus', 72, 68, [500, 700], 'MN', 'Kurzanov', 1976),
  nemegtosaurus: f('Nemegtosaurus mongoliensis', 72, 68, null, 'MN', 'Nowiński', 1971),
  conchoraptor: f('Conchoraptor gracilis', 75, 71, null, 'MN', 'Barsbold', 1986),
  pinacosaurus: f('Pinacosaurus grangeri', 75, 71, [1900, 2000], 'MN CN', 'Gilmore', 1933),
  gigantoraptor: f('Gigantoraptor erlianensis', 96, 70, [1400, 2700], 'CN', 'Xu et al.', 2007),
  tarbosaurus: f('Tarbosaurus bataar', 72, 68, [4500, 5000], 'MN CN', 'Maleev', 1955),
  sinosauropteryx: f('Sinosauropteryx prima', 125, 122, [0.5, 1], 'CN', 'Ji & Ji', 1996),
  caudipteryx: f('Caudipteryx zoui', 125, 121, [4.7, 5.2], 'CN', 'Ji et al.', 1998),
  microraptor: f('Microraptor zhaoianus', 125, 120, [0.5, 1.4], 'CN', 'Xu et al.', 2000),
  archaeopteryx: f('Archaeopteryx lithographica', 151, 148, [0.5, 1], 'DE', 'Meyer', 1861),
  yi_qi: f('Yi qi', 163, 159, [0.4, 0.4], 'CN', 'Xu et al.', 2015),
  jeholopterus: f('Jeholopterus ningchengensis', 165, 159, null, 'CN', 'Wang et al.', 2002),
  confuciusornis: f('Confuciusornis sanctus', 125, 120, [0.2, 0.6], 'CN', 'Hou et al.', 1995),
  beipiaosaurus: f('Beipiaosaurus inexpectus', 125, 125, [27, 50], 'CN', 'Xu et al.', 1999),
  sinornithosaurus: f('Sinornithosaurus millenii', 125, 122, [2, 3], 'CN', 'Xu et al.', 1999),
  concavenator: f('Concavenator corcovatus', 130, 125, [320, 400], 'ES', 'Ortega et al.', 2010),
  austroraptor: f('Austroraptor cabazai', 78, 66, [300, 520], 'AR', 'Novas et al.', 2009),
  acrocanthosaurus: f('Acrocanthosaurus atokensis', 115, 110, [4400, 6600], 'US', 'Stovall & Langston', 1950),
  lystrosaurus: f('Lystrosaurus murrayi', 255, 247, null, 'ZA AQ IN CN RU', 'Cope', 1870),
  diplocaulus: f('Diplocaulus magnicornis', 306, 255, null, 'US MA', 'Cope', 1877),
  eryops: f('Eryops megacephalus', 299, 278, [100, 220], 'US', 'Cope', 1877),
  scutosaurus: f('Scutosaurus karpinskii', 254, 252, [1000, 1200], 'RU', 'Hartmann-Weinberg', 1930),
  moschops: f('Moschops capensis', 265, 260, [320, 340], 'ZA', 'Broom', 1911),
  edaphosaurus: f('Edaphosaurus pogonias', 303, 272, [200, 300], 'US DE', 'Cope', 1882),
  dimetrodon: f('Dimetrodon limbatus', 295, 272, [100, 250], 'US CA DE', 'Cope', 1878),
  inostrancevia: f('Inostrancevia alexandri', 259, 252, [300, 300], 'RU ZA TZ', 'Amalitsky', 1922),
  koolasuchus: f('Koolasuchus cleelandi', 125, 120, [300, 500], 'AU', 'Warren et al.', 1997),
  sarcosuchus: f('Sarcosuchus imperator', 133, 112, [3500, 4300], 'NE DZ TN BR', 'De Broin & Taquet', 1966),
  helicoprion: f('Helicoprion bessonowi', 290, 270, null, 'RU US AU CN MX', 'Karpinsky', 1899),
  deinosuchus: f('Deinosuchus riograndensis', 82, 73, [3500, 8500], 'US MX', 'Holland', 1909),
}

/** En los voladores, `PALEO` guarda la envergadura en vez de la longitud. */
export const isWingspan = (id: SpeciesId): boolean => SPECIES[id].diet === 'flyer'

const REX = PALEO_FACTS.trex.ma
/** Millones de años que separan a la especie del T-Rex, o 0 si coincidieron en el tiempo. */
export function yearsBeforeRex(id: SpeciesId): number {
  return Math.max(0, PALEO_FACTS[id].ma[1] - REX[0])
}

/** Franja de la escala del tiempo geológico (en millones de años) que ocupa la especie, en % desde el Devónico hasta hoy. */
export const TIMELINE_START = 385
export function timelineSpan(id: SpeciesId): readonly [number, number] {
  const [from, to] = PALEO_FACTS[id].ma
  return [100 * (1 - from / TIMELINE_START), 100 * (1 - to / TIMELINE_START)]
}
export const TIMELINE: readonly (readonly ['devonian' | 'carboniferous' | 'permian' | 'triassic' | 'jurassic' | 'cretaceous' | 'cenozoic', number, number])[] = [
  ['devonian', TIMELINE_START, 359], ['carboniferous', 359, 299], ['permian', 299, 252], ['triassic', 252, 201],
  ['jurassic', 201, 145], ['cretaceous', 145, 66], ['cenozoic', 66, 0],
]

const ELEPHANT_KG = 6000
const PERSON_KG = 70
/** Peso medio comparado con algo que todos conocemos; null si no hay estimación o es demasiado pequeño para comparar. */
export function weightLike(id: SpeciesId): readonly ['elephants' | 'people', number] | null {
  const kg = PALEO_FACTS[id].kg
  if (kg === null) return null
  const mid = (kg[0] + kg[1]) / 2
  const elephants = mid / ELEPHANT_KG
  if (elephants >= 1.25) return ['elephants', elephants < 4 ? Math.round(elephants * 2) / 2 : Math.round(elephants)]
  const people = mid / PERSON_KG
  if (people >= 1.5) return ['people', people < 20 ? Math.round(people) : Math.round(people / 5) * 5]
  return null
}

export const realMetres = (id: SpeciesId): number => PALEO[id][1]

/**
 * Grupo real de las especies que las ramas del cladograma del juego reúnen por comodidad (marinos, Pérmico...).
 * Las que no están aquí pertenecen al grupo que da nombre a su rama.
 */
export type RealGroup = 'pachycephalosaur' | 'ichthyosaur' | 'plesiosaur' | 'nothosaur' | 'mosasaur' | 'turtle' | 'placoderm' | 'chimaera' | 'croc' | 'amphibian' | 'synapsid' | 'pareiasaur' | 'bird'
export const REAL_GROUP: Partial<Readonly<Record<SpeciesId, RealGroup>>> = {
  pachycephalosaurus: 'pachycephalosaur', prenocephale: 'pachycephalosaur', alaskacephale: 'pachycephalosaur',
  ichthyosaurus: 'ichthyosaur', plesiosaurus: 'plesiosaur', elasmosaurus: 'plesiosaur', liopleurodon: 'plesiosaur', kronosaurus: 'plesiosaur',
  nothosaurus: 'nothosaur', tylosaurus: 'mosasaur', mosasaurus: 'mosasaur', archelon: 'turtle',
  dunkleosteus: 'placoderm', helicoprion: 'chimaera',
  postosuchus: 'croc', sarcosuchus: 'croc', deinosuchus: 'croc',
  eryops: 'amphibian', diplocaulus: 'amphibian', koolasuchus: 'amphibian',
  lystrosaurus: 'synapsid', moschops: 'synapsid', edaphosaurus: 'synapsid', dimetrodon: 'synapsid', inostrancevia: 'synapsid',
  scutosaurus: 'pareiasaur', confuciusornis: 'bird',
}
/** Dinosaurio en sentido estricto (las aves descienden de ellos; pterosaurios, reptiles marinos y sinápsidos, no). */
export function isDinosaur(id: SpeciesId): boolean {
  const g = REAL_GROUP[id]
  return g === undefined ? cladeOf(id) !== 'pterosaur' : g === 'pachycephalosaur' || g === 'bird'
}

/** Lo que comía de verdad (la dieta del juego agrupa además por medio: volador, nadador). */
export type Eats = 'plants' | 'meat' | 'fish' | 'insects' | 'mixed' | 'shells'
const BY_GAME_DIET = { herbivore: 'plants', carnivore: 'meat', flyer: 'fish', swimmer: 'fish' } as const
const EATS: Partial<Readonly<Record<SpeciesId, Eats>>> = {
  oviraptor: 'mixed', khaan: 'mixed', citipati: 'mixed', conchoraptor: 'mixed', gigantoraptor: 'mixed', caudipteryx: 'mixed',
  gallimimus: 'mixed', ornithomimus: 'mixed', deinocheirus: 'mixed', confuciusornis: 'mixed',
  shuvuuia: 'insects', mononykus: 'insects', jeholopterus: 'insects', yi_qi: 'insects', archaeopteryx: 'insects', dimorphodon: 'insects',
  compsognathus: 'insects', sinosauropteryx: 'insects',
  spinosaurus: 'fish', baryonyx: 'fish', suchomimus: 'fish', irritator: 'fish', eryops: 'fish', diplocaulus: 'fish',
  dunkleosteus: 'meat', tylosaurus: 'meat', liopleurodon: 'meat', kronosaurus: 'meat', mosasaurus: 'meat',
  quetzalcoatlus: 'meat', hatzegopteryx: 'meat', microraptor: 'meat', sarcosuchus: 'meat', deinosuchus: 'meat', koolasuchus: 'meat', postosuchus: 'meat',
  tupandactylus: 'plants', therizinosaurus: 'plants', beipiaosaurus: 'plants',
  archelon: 'shells', helicoprion: 'shells',
}
export const eats = (id: SpeciesId): Eats => EATS[id] ?? BY_GAME_DIET[SPECIES[id].diet]
