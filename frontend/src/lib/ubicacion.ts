/** Llamadas de ubicación: direcciones, mi último lugar y el punto de encuentro de un chat. */
import { Capacitor } from '@capacitor/core'
import type { Punto } from '../data/lugares'
import { api } from './api'
import { apiConSesion } from './sesionApi'

/** El círculo aproximado que ve cualquiera. */
export type Zona = Punto & { radioM: number }

/** El punto que marca quien vende; solo se le devuelve a él. */
export type UbicacionExacta = Punto & { barrio: string | null; municipio: string; departamento: string | null }

export type Lugar = UbicacionExacta & { nombre: string; detalle: string; via?: string | null }

export type Encuentro = {
  id: string
  nombre: string
  /** Sin coordenadas cuando ya no está vigente. */
  lat: number | null
  lon: number | null
  cuando: string
  estado: 'propuesto' | 'aceptado' | 'sin_vigencia' | 'entregado'
  mio: boolean
  cercaDeTuArticulo: boolean
}

export type EstadoEncuentro = {
  encuentro: Encuentro | null
  puedeProponer: boolean
  zona: Zona | null
  /** Hasta cuándo dura el acuerdo. */
  limite: string | null
}

const conCuerpo = (method: string, cuerpo: unknown): RequestInit => ({ method, body: JSON.stringify(cuerpo) })

export const buscarLugares = (texto: string) =>
  api<{ items: Lugar[] }>('/api/v1/ubicacion/lugares', conCuerpo('POST', { texto: texto.trim().slice(0, 120) })).then(
    (r) => r.items,
  )

export const nombrarPunto = ({ lat, lon }: Punto) =>
  api<Lugar | null>('/api/v1/ubicacion/punto', conCuerpo('POST', { lat, lon }))

export const miUltimoLugar = () => apiConSesion<UbicacionExacta | null>('/api/v1/cuenta/ubicacion')

export const moverPublicaciones = (u: UbicacionExacta) =>
  apiConSesion<void>('/api/v1/cuenta/publicaciones-ubicacion', conCuerpo('PUT', u))

const rutaEncuentro = (chat: string) => `/api/v1/conversaciones/${encodeURIComponent(chat)}/encuentro`

export const verEncuentro = (chat: string) => apiConSesion<EstadoEncuentro>(rutaEncuentro(chat))

export const proponerEncuentro = (chat: string, datos: Punto & { nombre: string; cuando: string }) =>
  apiConSesion<void>(rutaEncuentro(chat), conCuerpo('POST', datos))

export const aceptarEncuentro = (chat: string, id: string) =>
  apiConSesion<void>(`${rutaEncuentro(chat)}/${encodeURIComponent(id)}/aceptar`, { method: 'POST' })

/** Abre la app de mapas del teléfono (o el mapa web) con la ruta hasta el punto. */
export function enlaceComoLlegar({ lat, lon }: Punto): string {
  const destino = `${lat.toFixed(6)},${lon.toFixed(6)}`
  return Capacitor.getPlatform() === 'ios'
    ? `https://maps.apple.com/?daddr=${destino}`
    : `https://www.google.com/maps/dir/?api=1&destination=${destino}`
}

const dosDigitos = (n: number) => String(n).padStart(2, '0')

/** Una fecha como la entiende `<input type="datetime-local">` (hora del teléfono). */
export const paraCampoFecha = (f: Date) =>
  `${f.getFullYear()}-${dosDigitos(f.getMonth() + 1)}-${dosDigitos(f.getDate())}T${dosDigitos(f.getHours())}:${dosDigitos(f.getMinutes())}`

/** Dentro de dos horas, en punto y de día; si el acuerdo vence antes, un poco antes de que venza. */
export function horaSugerida(limite: string | null, ahora = new Date()): Date {
  const propuesta = new Date(ahora.getTime() + 2 * 60 * 60 * 1000)
  propuesta.setMinutes(0, 0, 0)
  // De noche no se sugiere verse: se pasa a las 10 de la mañana siguiente.
  const hora = propuesta.getHours()
  if (hora < 8 || hora > 19) {
    if (hora > 19) propuesta.setDate(propuesta.getDate() + 1)
    propuesta.setHours(10)
  }
  const tope = limite ? new Date(new Date(limite).getTime() - 15 * 60 * 1000) : null
  return tope && tope < propuesta ? tope : propuesta
}

export const textoCuando = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(
    new Date(iso),
  )
