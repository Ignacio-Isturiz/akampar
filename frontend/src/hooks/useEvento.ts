import { useEffect, useEffectEvent, type RefObject } from 'react'

/**
 * Escucha un evento del DOM en un elemento que no es un control (el fondo de un modal, un diálogo).
 * Los controles de verdad usan `onClick`/`onKeyDown`. Se vuelve a enganchar en cada render porque el
 * elemento puede aparecer después.
 */
export function useEvento<K extends keyof HTMLElementEventMap>(
  elemento: RefObject<HTMLElement | null>,
  tipo: K,
  oyente: (evento: HTMLElementEventMap[K]) => void,
) {
  const alOcurrir = useEffectEvent(oyente)
  useEffect(() => {
    const actual = elemento.current
    if (!actual) return
    const escuchar = (evento: HTMLElementEventMap[K]) => alOcurrir(evento)
    actual.addEventListener(tipo, escuchar)
    return () => actual.removeEventListener(tipo, escuchar)
  })
}
