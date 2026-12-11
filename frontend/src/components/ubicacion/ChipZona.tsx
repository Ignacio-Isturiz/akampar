import { useEffect, useState } from 'react'
import { useZonaActiva } from '../../hooks/useZonaActiva'
import { nombrarSiFalta } from '../../lib/zonaGps'
import { IconPin } from '../Icons'
import { ElegirZona } from './ElegirZona'

/** Dónde se está buscando; al tocarlo se cambia. */
export function ChipZona({ className = 'chip-zona' }: Readonly<{ className?: string }>) {
  const { zona } = useZonaActiva()
  const [abierto, setAbierto] = useState(false)
  useEffect(nombrarSiFalta, [])
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={zona ? `Buscando en ${zona.nombre}. Cambiar` : 'Elegir tu zona'}
        onClick={() => setAbierto(true)}
      >
        <IconPin /> <span>{zona?.nombre ?? 'Elige tu zona'}</span>
      </button>
      {abierto && <ElegirZona alCerrar={() => setAbierto(false)} />}
    </>
  )
}
