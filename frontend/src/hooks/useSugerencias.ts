import { useEffect, useState } from 'react'
import { sugerir, type Sugerencias } from '../lib/publicaciones'
import { MIN_LETRAS, PAUSA_MS } from '../lib/sugerencias'
import { useZonaActiva } from './useZonaActiva'

/**
 * Sugerencias para lo que se está escribiendo. Espera una pausa entre teclas, cancela la petición
 * anterior si llega otra letra y descarta respuestas que llegan tarde. Sin conexión no muestra nada.
 */
export function useSugerencias(q: string, activo: boolean) {
  const texto = q.trim()
  const pedir = activo && texto.length >= MIN_LETRAS
  const { zona, radio } = useZonaActiva()
  const [estado, setEstado] = useState<{ texto: string; datos: Sugerencias | null }>({ texto: '', datos: null })

  useEffect(() => {
    if (!pedir) return
    const control = new AbortController()
    const espera = setTimeout(() => {
      sugerir(texto, control.signal, zona, radio).then(
        (datos) => setEstado({ texto, datos }),
        () => !control.signal.aborted && setEstado({ texto, datos: null }),
      )
    }, PAUSA_MS)
    return () => {
      clearTimeout(espera)
      control.abort()
    }
  }, [pedir, texto, zona, radio])

  // Mientras llega la respuesta nueva se siguen viendo las anteriores: la lista no parpadea en cada tecla.
  return { sugerencias: pedir ? estado.datos : null, buscando: pedir && estado.texto !== texto }
}
