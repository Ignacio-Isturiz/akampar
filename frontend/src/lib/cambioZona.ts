/**
 * Al abrir el Inicio: si ya hay permiso (nunca se pide aquí), se mira dónde está el teléfono.
 * Cerca de la zona guardada se actualiza sin avisar; lejos, se le pregunta a la persona.
 */
import { enColombia } from '../data/lugares'
import { permisoConcedido, ubicarme, type Posicion } from './posicion'
import { avisoPospuesto, distanciaKm, estadoZona, RADIO_MAXIMO } from './zona'
import { seguirPosicion } from './zonaGps'

/** Por debajo de esto no vale la pena volver a buscar. */
const MINIMO_KM = 0.3

async function dondeEsta(): Promise<Posicion | null> {
  if (!(await permisoConcedido())) return null
  try {
    const posicion = await ubicarme(true)
    return enColombia(posicion) ? posicion : null
  } catch {
    return null
  }
}

/** Devuelve la posición actual solo si quedó lejos de la zona guardada y toca ofrecerla. */
export async function revisarZona(): Promise<Posicion | null> {
  if (!estadoZona().propia) return null
  const posicion = await dondeEsta()
  // Mientras se esperaba, la persona pudo cambiar o borrar su zona.
  const { propia } = estadoZona()
  if (!posicion || !propia) return null
  const km = distanciaKm(propia, posicion)
  if (km > RADIO_MAXIMO) return avisoPospuesto() ? null : posicion
  // Una lectura imprecisa no pisa la dirección buena: hay que haberse movido más que su error.
  if (propia.origen === 'gps' && km > Math.max(MINIMO_KM, posicion.precisionM / 1000)) await seguirPosicion(posicion) // se movió: cambia también el nombre del lugar
  return null
}
