import { useEffect, useState } from 'react'
import { valoresUsados } from '../lib/publicaciones'
import { PAUSA_MS } from '../lib/sugerencias'

/**
 * Valores que otras publicaciones ya usan en un dato de texto (la marca), para autocompletar.
 * Así «nike», «Nike» y «NIKE» terminan como una sola marca en el filtro. Sin conexión no ofrece nada.
 */
export function useValoresUsados(atributoId: string, escrito: string, activo: boolean) {
  const [valores, setValores] = useState<string[]>([])
  useEffect(() => {
    if (!activo) return
    const control = new AbortController()
    const espera = setTimeout(() => {
      valoresUsados(atributoId, escrito, control.signal).then(setValores, () => undefined)
    }, PAUSA_MS)
    return () => {
      clearTimeout(espera)
      control.abort()
    }
  }, [activo, atributoId, escrito])
  // Si ya escribió exactamente una de las opciones, no hace falta seguir sugiriéndola.
  return activo ? valores.filter((v) => v !== escrito.trim()) : []
}
