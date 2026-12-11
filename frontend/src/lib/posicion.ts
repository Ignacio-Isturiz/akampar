/**
 * La posición del teléfono, solo cuando la persona la pide y con la app a la vista. Nunca en segundo plano.
 *
 * En Android se pide la ubicación aproximada; la precisa solo la entrega el botón del sistema
 * (`<os-location-button>`), como exige Google Play. iOS y la web muestran su propio diálogo.
 */
import { Capacitor } from '@capacitor/core'
import { Geolocation } from '@capacitor/geolocation'
import type { Punto } from '../data/lugares'

export type Posicion = Punto & { precisionM: number }
export type Motivo = 'negado' | 'sin_senal'

export class ErrorPosicion extends Error {
  readonly motivo: Motivo

  constructor(motivo: Motivo) {
    super(motivo)
    this.name = 'ErrorPosicion'
    this.motivo = motivo
  }
}

const ESPERA = 10_000
// GeolocationPositionError.PERMISSION_DENIED en la web; en la app, los códigos del plugin.
const NEGADOS = new Set<unknown>([1, 'OS-PLUG-GLOC-0003', 'OS-PLUG-GLOC-0008', 'OS-PLUG-GLOC-0009'])

function comoError(error: unknown): ErrorPosicion {
  if (error instanceof ErrorPosicion) return error
  const codigo = (error as { code?: unknown } | null)?.code
  return new ErrorPosicion(NEGADOS.has(codigo) ? 'negado' : 'sin_senal')
}

const concedido = (estado: { location: string; coarseLocation: string }) =>
  estado.location === 'granted' || estado.coarseLocation === 'granted'

/** Si ya había permiso. No muestra ningún diálogo. */
export async function permisoConcedido(): Promise<boolean> {
  try {
    return concedido(await Geolocation.checkPermissions())
  } catch {
    return false // sin servicios de ubicación o navegador sin la API de permisos
  }
}

/** Pide permiso si hace falta (aquí aparece el diálogo del sistema) y devuelve dónde está el teléfono. */
export async function ubicarme(precisa = false): Promise<Posicion> {
  try {
    if (Capacitor.isNativePlatform() && !(await permisoConcedido())) {
      if (!concedido(await Geolocation.requestPermissions({ permissions: ['coarseLocation'] }))) {
        throw new ErrorPosicion('negado')
      }
    }
    const { coords } = await Geolocation.getCurrentPosition({
      // En Android, pedir alta precisión hace que el plugin pida el permiso preciso: allí solo la da el botón del sistema.
      enableHighAccuracy: precisa && Capacitor.getPlatform() !== 'android',
      timeout: ESPERA,
      maximumAge: 60_000,
    })
    return { lat: coords.latitude, lon: coords.longitude, precisionM: coords.accuracy }
  } catch (error) {
    throw comoError(error)
  }
}

/** Android con el botón de ubicación precisa del sistema (o su versión compatible). */
export async function hayBotonPreciso(): Promise<boolean> {
  if (Capacitor.getPlatform() !== 'android') return false
  try {
    return (await Geolocation.getLocationButtonState()).state !== 'unavailable'
  } catch {
    return false
  }
}

/** Qué hacer si la persona negó el permiso y quiere activarlo después. */
export function comoActivarUbicacion(plataforma: string = Capacitor.getPlatform()): string {
  if (plataforma === 'ios') return 'Actívala en Ajustes › AKAMPAR › Ubicación.'
  if (plataforma === 'android') return 'Actívala en Ajustes › Aplicaciones › AKAMPAR › Permisos › Ubicación.'
  return 'Actívala en el candado junto a la dirección del navegador, en Ubicación.'
}
