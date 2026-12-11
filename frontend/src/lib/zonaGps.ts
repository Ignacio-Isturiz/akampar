/**
 * La zona propia, con la dirección donde está la persona («Carrera 70, Laureles, Medellín»).
 * Mientras responde el mapa (o si falla) se usa la ciudad conocida más cercana.
 */
import { lugaresDelPais, type Punto } from '../data/lugares'
import { nombrarPunto } from './ubicacion'
import { distanciaKm, elegirZona, estadoZona } from './zona'

const SIN_NOMBRE = 'Cerca de ti'
/** Como se guardaba antes: se vuelve a nombrar. */
const GENERICOS = new Set(['Mi ubicación', SIN_NOMBRE])
const CIUDAD_CERCA_KM = 25
/** Con más error que esto no se sabe en qué calle está: se dice solo el barrio. */
const PRECISION_CALLE_M = 150

type Partes = { via?: string | null; barrio?: string | null; municipio?: string }

/** Calle, barrio y municipio, sin número de casa y sin repetir. */
export function direccionDe({ via, barrio, municipio }: Partes): string {
  return [...new Set([via, barrio, municipio].filter(Boolean))].join(', ')
}

function ciudadCercana(p: Punto): string {
  const [primera] = lugaresDelPais()
    .map((l) => ({ nombre: l.nombre, km: distanciaKm(l, p) }))
    .sort((a, b) => a.km - b.km)
  return primera && primera.km <= CIUDAD_CERCA_KM ? primera.nombre : SIN_NOMBRE
}

const nombreDe = (lugar: Partes, precisionM: number) =>
  direccionDe(precisionM > PRECISION_CALLE_M ? { ...lugar, via: null } : lugar)

/** Guarda el punto (del teléfono o marcado en el mapa) como zona propia y le pone nombre. */
export async function usarPosicion(
  { lat, lon, precisionM = 0 }: Punto & { precisionM?: number },
  alNombrar: (nombre: string) => void = () => {},
  origen: 'gps' | 'lugar' = 'gps',
): Promise<void> {
  const fijar = (nombre: string, municipio?: string) => {
    elegirZona({ lat, lon, nombre, origen, municipio })
    alNombrar(nombre)
  }
  const cercana = ciudadCercana({ lat, lon })
  fijar(cercana, cercana === SIN_NOMBRE ? undefined : cercana)
  const lugar = await nombrarPunto({ lat, lon }).catch(() => null)
  const propia = estadoZona().propia
  // Mientras llegaba el nombre la persona pudo elegir otro lugar.
  if (!lugar || propia?.lat !== lat || propia.lon !== lon) return
  fijar(nombreDe(lugar, precisionM), lugar.municipio)
}

/** La persona se movió: la zona cambia solo si el mapa dice dónde está, para no perder la dirección buena. */
export async function seguirPosicion({ lat, lon, precisionM }: Punto & { precisionM: number }): Promise<void> {
  const antes = estadoZona().propia
  const lugar = await nombrarPunto({ lat, lon }).catch(() => null)
  if (!lugar || estadoZona().propia !== antes) return
  elegirZona({ lat, lon, nombre: nombreDe(lugar, precisionM), municipio: lugar.municipio, origen: 'gps' })
}

/** Una zona guardada sin nombre real se nombra al mostrarla. */
export function nombrarSiFalta(): void {
  const { propia } = estadoZona()
  if (propia?.origen === 'gps' && GENERICOS.has(propia.nombre)) void usarPosicion(propia)
}
