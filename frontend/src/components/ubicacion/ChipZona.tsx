import { useState } from 'react'
import { useZonaActiva } from '../../hooks/useZonaActiva'
import { dejarDeExplorar } from '../../lib/zona'
import { IconPin } from '../Icons'
import { ElegirZona } from './ElegirZona'

/** Dónde se está buscando; al tocarlo se cambia. */
export function ChipZona({ className = 'chip-zona', conRadio = true }: { className?: string; conRadio?: boolean }) {
  const { zona, radio, explorando } = useZonaActiva()
  const [abierto, setAbierto] = useState(false)
  const texto = zona ? `${zona.nombre}${conRadio ? ` · ${radio} km` : ''}` : 'Elige tu zona'
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={zona ? `Buscando en ${zona.nombre}, a ${radio} km. Cambiar` : 'Elegir tu zona'}
        onClick={() => setAbierto(true)}
      >
        <IconPin /> {texto}
      </button>
      {abierto && <ElegirZona modo={explorando ? 'explorar' : 'zona'} alCerrar={() => setAbierto(false)} />}
    </>
  )
}

/** Aviso mientras se mira otro lugar. */
export function AvisoExplorando() {
  const { zona, explorando } = useZonaActiva()
  if (!explorando || !zona) return null
  return (
    <p className="aviso-explorando" role="status">
      <span>Explorando {zona.nombre}</span>
      <button type="button" onClick={dejarDeExplorar}>
        Volver a mi zona
      </button>
    </p>
  )
}

export function BotonExplorar({ className = 'btn btn--contorno' }: { className?: string }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setAbierto(true)}>
        Explorar otro lugar
      </button>
      {abierto && <ElegirZona modo="explorar" alCerrar={() => setAbierto(false)} />}
    </>
  )
}
