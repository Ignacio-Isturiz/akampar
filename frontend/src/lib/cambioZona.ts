/**
 * Al abrir el Inicio: si ya hay permiso (nunca se pide aquí), se mira dónde está el teléfono.
 * Cerca de la zona guardada se actualiza sin avisar; lejos, se le pregunta a la persona.
 */
import { enColombia } from '../data/lugares'
import { permisoConcedido, ubicarme, type Posicion } from './posicion'
import { avisoPospuesto, distanciaKm, elegirZona, estadoZona, RADIO_MAXIMO } from './zona'

/** Por debajo de esto no vale la pena volver a buscar. */
const MINIMO_KM = 0.3

async function dondeEsta(): Promise<Posicion | null> {
  if (!(await permisoConcedido())) return null
  try {
    const posicion = await ubicarme()
    return enColombia(posicion) ? posicion : null
  } catch {
    return null
  }
}

/** Devuelve la posición actual solo si quedó lejos de la zona guardada y toca ofrecerla. */
export async function revisarZona(): Promise<Posicion | null> {
  if (!estadoZona().propia || estadoZona().explorando) return null
  const posicion = await dondeEsta()
  // Mientras se esperaba, la persona pudo cambiar de zona o ponerse a explorar.
  const { propia, explorando } = estadoZona()
  if (!posicion || !propia || explorando) return null
  const km = distanciaKm(propia, posicion)
  if (km > RADIO_MAXIMO) return avisoPospuesto() ? null : posicion
  if (propia.origen === 'gps' && km > MINIMO_KM) elegirZona({ ...propia, lat: posicion.lat, lon: posicion.lon })
  return null
}
