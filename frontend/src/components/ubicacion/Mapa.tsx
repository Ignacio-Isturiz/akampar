/** Mapa de OpenStreetMap. Se carga solo cuando una pantalla lo necesita (ver `MapaDiferido`). */
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useEffectEvent, useRef } from 'react'
import type { Punto } from '../../data/lugares'

// Para otro proveedor (o más tráfico del que admite OpenStreetMap) basta definir estas variables.
const TESELAS = import.meta.env.VITE_MAP_TILES ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const CREDITO =
  import.meta.env.VITE_MAP_ATTRIBUTION ??
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>'

export type PropsMapa = {
  /** Al cambiar este objeto, el mapa se mueve allí. */
  vista: Punto & { zoom: number }
  /** Qué muestra, para quien usa lector de pantalla. */
  etiqueta: string
  /** Zona aproximada, sin marcador: nunca el punto exacto. */
  circulo?: Punto & { radioM: number }
  marcador?: Punto
  /** Solo para ver: no se arrastra ni se amplía. */
  fijo?: boolean
  alMover?: (centro: Punto, zoom: number) => void
}

export default function Mapa({ vista, etiqueta, circulo, marcador, fijo, alMover }: Readonly<PropsMapa>) {
  const caja = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const mover = useEffectEvent((centro: L.LatLng, zoom: number) => alMover?.({ lat: centro.lat, lon: centro.lng }, zoom))
  const inicial = useEffectEvent(() => vista)

  useEffect(() => {
    const { lat, lon, zoom } = inicial()
    const m = L.map(caja.current as HTMLDivElement, {
      center: [lat, lon],
      zoom,
      zoomControl: !fijo,
      dragging: !fijo,
      touchZoom: !fijo,
      scrollWheelZoom: !fijo,
      doubleClickZoom: !fijo,
      boxZoom: !fijo,
      keyboard: !fijo,
      attributionControl: false,
    })
    L.control.attribution({ prefix: false }).addTo(m)
    L.tileLayer(TESELAS, { maxZoom: 19, attribution: CREDITO }).addTo(m)
    m.on('moveend', () => mover(m.getCenter(), m.getZoom()))
    mapa.current = m
    // Dentro de una hoja que se está abriendo, el tamaño real llega un instante después.
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => m.invalidateSize())
    observador?.observe(caja.current as HTMLDivElement)
    return () => {
      observador?.disconnect()
      mapa.current = null
      m.remove()
    }
  }, [fijo])

  useEffect(() => {
    mapa.current?.setView([vista.lat, vista.lon], vista.zoom)
  }, [vista])

  useEffect(() => {
    const m = mapa.current
    if (!m) return
    const capas = L.layerGroup().addTo(m)
    const verde = { color: '#1f5c3a', fillColor: '#2b7a4d', weight: 2 }
    if (circulo) {
      L.circle([circulo.lat, circulo.lon], { ...verde, radius: circulo.radioM, fillOpacity: 0.18 }).addTo(capas)
    }
    if (marcador) {
      L.circleMarker([marcador.lat, marcador.lon], { ...verde, color: '#fff', fillOpacity: 1, radius: 9 }).addTo(capas)
    }
    return () => {
      capas.remove()
    }
  }, [circulo, marcador])

  return <section ref={caja} className="mapa" aria-label={etiqueta} />
}
