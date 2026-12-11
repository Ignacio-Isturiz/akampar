import { useMemo } from 'react'
import { nombreCiudad } from '../../data/ciudades'
import { useZonaActiva } from '../../hooks/useZonaActiva'
import type { Detalle } from '../../lib/publicaciones'
import { distanciaKm, quedaLejos, textoDistancia, type ZonaBusqueda } from '../../lib/zona'
import { IconPin } from '../Icons'
import { MapaDiferido } from './MapaDiferido'

type ConLugar = Pick<Detalle, 'ciudad' | 'barrio' | 'zona'>

function distancia(d: ConLugar, desde: ZonaBusqueda | null): string {
  if (!desde || !d.zona) return ''
  const km = textoDistancia(distanciaKm(desde, d.zona)).toLowerCase()
  const referencia = desde.origen === 'gps' ? 'de ti' : `desde ${desde.nombre}`
  return ` · a ${km} ${referencia}`
}

/** «Laureles, Medellín · a ~3 km de ti». */
export function LineaDeZona({ d }: Readonly<{ d: ConLugar }>) {
  const { zona } = useZonaActiva()
  const lugar = [d.barrio, nombreCiudad(d.ciudad)].filter(Boolean).join(', ')
  return (
    <p className="detalle__lugar">
      <IconPin />
      {lugar}
      {distancia(d, zona)}
    </p>
  )
}

/** Dónde se entrega: solo la zona aproximada, como un círculo. El punto exacto nunca llega al teléfono. */
export function ZonaDeEntrega({ d, propia }: Readonly<{ d: ConLugar; propia: boolean }>) {
  const { zona } = useZonaActiva()
  const { lat, lon, radioM } = d.zona ?? {}
  const circulo = useMemo(
    () => (lat !== undefined && lon !== undefined && radioM ? { lat, lon, radioM } : null),
    [lat, lon, radioM],
  )
  const vista = useMemo(() => circulo && { ...circulo, zoom: circulo.radioM > 1000 ? 12 : 14 }, [circulo])
  return (
    <>
      {!propia && quedaLejos(d, zona) && (
        <p className="detalle__reservada">Está lejos de ti. La entrega es en persona: confirma que puedes ir.</p>
      )}
      {circulo && vista && (
        <>
          <div className="detalle__mapa">
            <MapaDiferido vista={vista} circulo={circulo} fijo etiqueta="Mapa con la zona aproximada del artículo" />
          </div>
          <p className="detalle__nota">Zona aproximada. El lugar de entrega lo acuerdan en el chat.</p>
        </>
      )}
    </>
  )
}
