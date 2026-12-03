import { useEffect, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router'
import { mantenerAlDia } from '../lib/actualizacion'
import { estadoCatalogo, refrescarCatalogo, suscribirCatalogo } from '../lib/catalogo'

/** Categorías del panel, al día mientras la pantalla esté abierta. */
export function useCatalogo() {
  const estado = useSyncExternalStore(suscribirCatalogo, estadoCatalogo, estadoCatalogo)
  const { pathname } = useLocation()
  useEffect(() => void refrescarCatalogo(), [pathname])
  useEffect(() => mantenerAlDia(() => void refrescarCatalogo()), [])
  return { ...estado, reintentar: () => void refrescarCatalogo() }
}
