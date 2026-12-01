import { useEffect } from 'react'

/** Título de la pestaña por pantalla (en la app nativa no se ve, pero sí en web y en el historial). */
export function useDocumentTitle(titulo: string) {
  useEffect(() => {
    document.title = titulo
  }, [titulo])
}
