/**
 * La zona donde busca quien usa la app. Vive solo en este dispositivo: el servidor la recibe con cada
 * búsqueda (en una cabecera) y no la guarda.
 */
import { useSyncExternalStore } from 'react'
import type { Punto } from '../data/lugares'

export const RADIOS = [1, 3, 5] as const
export type Radio = (typeof RADIOS)[number]
export const RADIO_MAXIMO: Radio = 5

/** `gps`: la del teléfono; `lugar`: una ciudad o barrio que eligió la persona. */
export type ZonaBusqueda = Punto & { nombre: string; origen: 'gps' | 'lugar' }

export type EstadoZona = {
  /** Con la que se busca ahora. */
  zona: ZonaBusqueda | null
  /** La suya, aunque esté explorando otra. */
  propia: ZonaBusqueda | null
  explorando: boolean
  radio: Radio
}

const CLAVE = 'akampar-zona'
const UN_DIA = 24 * 60 * 60 * 1000

type Guardado = { zona?: ZonaBusqueda; radio?: Radio; sinAvisoHasta?: number }

const esZona = (z: unknown): z is ZonaBusqueda => {
  const v = z as Partial<ZonaBusqueda> | undefined
  return Boolean(v && Number.isFinite(v.lat) && Number.isFinite(v.lon) && typeof v.nombre === 'string')
}

function leer(): Guardado {
  try {
    const dato = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Guardado
    return {
      zona: esZona(dato.zona) ? dato.zona : undefined,
      radio: RADIOS.find((r) => r === dato.radio),
      sinAvisoHasta: Number(dato.sinAvisoHasta) || undefined,
    }
  } catch {
    return {}
  }
}

let guardado = leer()
let explorada: ZonaBusqueda | null = null // dura lo que dure la app abierta
const oyentes = new Set<() => void>()

const calcular = (): EstadoZona => ({
  zona: explorada ?? guardado.zona ?? null,
  propia: guardado.zona ?? null,
  explorando: explorada !== null,
  radio: guardado.radio ?? RADIO_MAXIMO,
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
  return () => void oyentes.delete(oyente)
}

export const useZona = () => useSyncExternalStore(suscribir, estadoZona)

/** Elige la zona propia (y deja de explorar). */
export function elegirZona(zona: ZonaBusqueda) {
  explorada = null
  cambiar({ ...guardado, zona })
}

/** Mira otro lugar sin cambiar la zona propia. */
export function explorar(lugar: Punto & { nombre: string }) {
  explorada = { lat: lugar.lat, lon: lugar.lon, nombre: lugar.nombre, origen: 'lugar' }
  cambiar()
}

export function dejarDeExplorar() {
  explorada = null
  cambiar()
}

export function elegirRadio(radio: Radio) {
  cambiar({ ...guardado, radio })
}

/** Al cerrar sesión o desde «Ubicación y privacidad». */
export function borrarZona() {
  explorada = null
  cambiar({})
}

/** «Seguir en X»: no volver a ofrecer la ubicación actual en un día. */
export function posponerAviso(ahora = Date.now()) {
  cambiar({ ...guardado, sinAvisoHasta: ahora + UN_DIA })
}

export const avisoPospuesto = (ahora = Date.now()) => (guardado.sinAvisoHasta ?? 0) > ahora

/** Vuelve a leer lo guardado (pruebas y cambios hechos en otra pestaña). */
export function recargarZona() {
  explorada = null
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
  const paso = km < 10 ? 1 : km < 50 ? 5 : 10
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
