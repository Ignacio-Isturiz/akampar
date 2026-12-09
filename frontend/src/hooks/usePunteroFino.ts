import { useSyncExternalStore } from 'react'

/** Escritorio con ratón: ahí tiene sentido la lupa al pasar el cursor (en táctil no hay «pasar»). */
const CONSULTA = '(hover: hover) and (pointer: fine) and (min-width: 900px)'

const lista = () => (typeof window.matchMedia === 'function' ? window.matchMedia(CONSULTA) : null)

function suscribir(avisar: () => void) {
  const m = lista()
  m?.addEventListener('change', avisar)
  return () => m?.removeEventListener('change', avisar)
}

export function usePunteroFino(): boolean {
  return useSyncExternalStore(suscribir, () => lista()?.matches ?? false)
}
