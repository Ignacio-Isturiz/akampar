/**
 * Centros de las ciudades para elegir zona con un toque, sin permiso de ubicación ni conexión al mapa.
 * Mismos puntos que la migración `0014_ubicacion.py` del backend.
 */
import { CIUDADES, normalizar } from './ciudades'

export type Punto = { lat: number; lon: number }
export type LugarConocido = Punto & { nombre: string }

const CENTROS: Record<string, [number, number]> = {
  bogota: [4.6097, -74.0817],
  medellin: [6.2442, -75.5812],
  cali: [3.4516, -76.532],
  barranquilla: [10.9685, -74.7813],
  cartagena: [10.391, -75.4794],
  bucaramanga: [7.1193, -73.1227],
  cucuta: [7.8939, -72.5078],
  pereira: [4.8133, -75.6961],
  manizales: [5.0689, -75.5174],
  armenia: [4.5339, -75.6811],
  ibague: [4.4389, -75.2322],
  'santa-marta': [11.2408, -74.199],
  villavicencio: [4.142, -73.6266],
  pasto: [1.2136, -77.2811],
  neiva: [2.9273, -75.2819],
  tunja: [5.5353, -73.3678],
  popayan: [2.4448, -76.6147],
  monteria: [8.7479, -75.8814],
  valledupar: [10.4631, -73.2532],
  sincelejo: [9.3047, -75.3978],
  riohacha: [11.5444, -72.9072],
  florencia: [1.6144, -75.6062],
  yopal: [5.3378, -72.3959],
  quibdo: [5.6947, -76.6611],
  'san-andres': [12.5847, -81.7006],
  leticia: [-4.2153, -69.9406],
  mocoa: [1.1521, -76.6466],
  arauca: [7.0847, -70.7591],
  chia: [4.8631, -74.0539],
  zipaquira: [5.0221, -74.0048],
  soacha: [4.5794, -74.2168],
  envigado: [6.1759, -75.5917],
  rionegro: [6.1551, -75.3737],
  bello: [6.3373, -75.5579],
  palmira: [3.5394, -76.3036],
  'san-gil': [6.5551, -73.1335],
}

/** Las que se ofrecen primero al elegir zona. */
const PRINCIPALES = ['bogota', 'medellin', 'cali', 'barranquilla', 'bucaramanga', 'pereira']

/** Destinos de aventura para «Explorar otro lugar». */
export const DESTINOS: LugarConocido[] = [
  { nombre: 'San Gil', lat: 6.5551, lon: -73.1335 },
  { nombre: 'Guatapé', lat: 6.2336, lon: -75.1592 },
  { nombre: 'Salento', lat: 4.6376, lon: -75.5709 },
  { nombre: 'Villa de Leyva', lat: 5.6333, lon: -73.5256 },
]

const conCentro = (id: string, nombre: string): LugarConocido[] =>
  CENTROS[id] ? [{ nombre, lat: CENTROS[id][0], lon: CENTROS[id][1] }] : []

export const CIUDADES_PRINCIPALES: LugarConocido[] = PRINCIPALES.flatMap((id) => {
  const ciudad = CIUDADES.find((c) => c.id === id)
  return ciudad ? conCentro(ciudad.id, ciudad.nombre) : []
})

/** El centro de una ciudad escrita como sea («medellin», «Medellín») o por su id; null si no la conocemos. */
export function centroDe(ciudad: string | undefined | null): LugarConocido | null {
  if (!ciudad) return null
  const q = normalizar(ciudad)
  const hallada = CIUDADES.find((c) => c.id === ciudad || normalizar(c.nombre) === q)
  if (hallada) return conCentro(hallada.id, hallada.nombre)[0] ?? null
  return DESTINOS.find((d) => normalizar(d.nombre) === q) ?? null
}

/** Colombia, a grandes rasgos: los mismos límites que usa el servidor. */
export const enColombia = ({ lat, lon }: Punto) => lat >= -4.3 && lat <= 13.6 && lon >= -81.9 && lon <= -66.8

/** Ciudades y destinos que coinciden con lo escrito, sin salir a internet. */
export function lugaresConocidos(texto: string, max = 5): LugarConocido[] {
  const q = normalizar(texto)
  if (!q) return []
  const todos = [...CIUDADES.flatMap((c) => conCentro(c.id, c.nombre)), ...DESTINOS]
  const unicos = new Map(todos.map((l) => [l.nombre, l]))
  return [...unicos.values()].filter((l) => normalizar(l.nombre).includes(q)).slice(0, max)
}
