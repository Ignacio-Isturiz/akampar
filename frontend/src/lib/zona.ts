/**
 * La zona donde busca quien usa la app. Vive solo en este dispositivo: el servidor la recibe con cada
 * búsqueda (en una cabecera) y no la guarda.
 */
import { useSyncExternalStore } from 'react'
import { ciudadExacta } from '../data/ciudades'
import type { Punto } from '../data/lugares'

/** Hasta dónde se busca. Es interno: a la persona no se le muestra ni lo elige. */
export const RADIO_MAXIMO = 5
export type Radio = typeof RADIO_MAXIMO

/** `gps`: la del teléfono; `lugar`: una ciudad o barrio que eligió la persona. */
export type ZonaBusqueda = Punto & { nombre: string; origen: 'gps' | 'lugar'; municipio?: string }

export type EstadoZona = {
  /** Con la que se busca ahora. */
  zona: ZonaBusqueda | null
  /** La que eligió en este dispositivo (`zona` puede ser la ciudad del perfil). */
  propia: ZonaBusqueda | null
  radio: Radio
}

const CLAVE = 'akampar-zona'
const UN_DIA = 24 * 60 * 60 * 1000

type Guardado = { zona?: ZonaBusqueda; sinAvisoHasta?: number }

const esZona = (z: unknown): z is ZonaBusqueda => {
  const v = z as Partial<ZonaBusqueda> | undefined
  return Boolean(v && Number.isFinite(v.lat) && Number.isFinite(v.lon) && typeof v.nombre === 'string')
}

function leer(): Guardado {
  try {
    const dato = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Guardado
    return {
      zona: esZona(dato.zona) ? dato.zona : undefined,
      sinAvisoHasta: Number(dato.sinAvisoHasta) || undefined,
    }
  } catch {
    return {}
  }
}

let guardado = leer()
const oyentes = new Set<() => void>()

const calcular = (): EstadoZona => ({
  zona: guardado.zona ?? null,
  propia: guardado.zona ?? null,
  radio: RADIO_MAXIMO,
})
let estado = calcular()

function cambiar(nuevo: Guardado = guardado) {
  guardado = nuevo
  try {
    localStorage.setItem(CLAVE, JSON.stringify(guardado))
  } catch {
    // Sin almacenamiento (modo privado): se recuerda mientras dure la página.
  }
  estado = calcular()
  oyentes.forEach((oyente) => oyente())
}

export const estadoZona = () => estado

function suscribir(oyente: () => void) {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}

export const useZona = () => useSyncExternalStore(suscribir, estadoZona)

export function elegirZona(zona: ZonaBusqueda) {
  cambiar({ ...guardado, zona })
}

/** La ciudad que se guarda en una cuenta nueva: la de la dirección puesta (id de la lista o su nombre). */
export function ciudadDeMiZona(): string | null {
  const municipio = estado.propia?.municipio
  return municipio ? (ciudadExacta(municipio)?.id ?? municipio) : null
}

/** Al cerrar sesión o desde «Ubicación y privacidad». */
export function borrarZona() {
  cambiar({})
}

/** «Seguir en X»: no volver a ofrecer la ubicación actual en un día. */
export function posponerAviso(ahora = Date.now()) {
  cambiar({ ...guardado, sinAvisoHasta: ahora + UN_DIA })
}

export const avisoPospuesto = (ahora = Date.now()) => (guardado.sinAvisoHasta ?? 0) > ahora

/** Vuelve a leer lo guardado (pruebas y cambios hechos en otra pestaña). */
export function recargarZona() {
  guardado = leer()
  estado = calcular()
  oyentes.forEach((oyente) => oyente())
}

/** Tres decimales son unos 110 m: suficiente para buscar a kilómetros de distancia. */
export const cabeceraDeZona = (z: Punto): Record<string, string> => ({
  'X-Akampar-Zona': `${z.lat.toFixed(3)},${z.lon.toFixed(3)}`,
})

const rad = (grados: number) => (grados * Math.PI) / 180

export function distanciaKm(a: Punto, b: Punto): number {
  const s =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(s))
}

/** Nunca con más precisión que la de la zona pública: «Menos de 1 km», «~3 km», «~15 km». */
export function textoDistancia(km: number): string {
  if (km < 1) return 'Menos de 1 km'
  let paso = 10
  if (km < 10) paso = 1
  else if (km < 50) paso = 5
  return `~${Math.round(km / paso) * paso} km`
}

type ConLugar = { ciudad: string; barrio?: string | null; zona?: Punto | null }

/** Segunda línea de una tarjeta: «Laureles · ~3 km»; sin barrio ni zona, la ciudad. */
export function lineaDeLugar(p: ConLugar, desde: Punto | null): string {
  const lugar = p.barrio || p.ciudad
  return desde && p.zona ? `${lugar} · ${textoDistancia(distanciaKm(desde, p.zona))}` : lugar
}

/** Está más lejos de lo que muestran Inicio y Buscar (llegó por un enlace, un favorito o un chat). */
export const quedaLejos = (p: ConLugar, desde: Punto | null) =>
  Boolean(desde && p.zona && distanciaKm(desde, p.zona) > RADIO_MAXIMO)
