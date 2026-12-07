import { useSyncExternalStore } from 'react'

const consulta = '(pointer: coarse)'

const suscribir = (cb: () => void) => {
  const mq = window.matchMedia(consulta)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

/** true en pantallas táctiles (teléfono, tableta, app nativa): ahí tiene sentido ofrecer la cámara. */
export function useTactil() {
  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(consulta).matches,
    () => false,
  )
}
