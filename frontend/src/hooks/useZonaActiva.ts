import { useContext, useMemo } from 'react'
import { centroDe } from '../data/lugares'
import { SesionContexto } from '../lib/sesion'
import { useZona, type EstadoZona } from '../lib/zona'

/** La zona con la que se busca. Con sesión y sin haber elegido, el centro de la ciudad del perfil. */
export function useZonaActiva(): EstadoZona {
  const estado = useZona()
  // Sin proveedor de sesión (una tarjeta suelta) se usa solo lo elegido en el dispositivo.
  const ciudad = useContext(SesionContexto)?.usuario?.ciudad
  return useMemo(() => {
    if (estado.zona) return estado
    const centro = centroDe(ciudad)
    return centro ? { ...estado, zona: { ...centro, origen: 'lugar' as const } } : estado
  }, [estado, ciudad])
}
