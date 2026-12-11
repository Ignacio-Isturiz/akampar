import { useEffect, type ReactNode } from 'react'
import { ApiError } from '../lib/api'
import { Estado } from './Estado'

type Props = {
  titulo: string
  /** Con qué falló: si el servidor respondió, no se culpa a la conexión. */
  error?: unknown
  onReintentar: () => unknown
  /** Salidas además de «Reintentar». */
  children?: ReactNode
  nivel?: 'h1' | 'h2' | 'h3'
  compacto?: boolean
}

/** Algo no cargó. Sin conexión, se reintenta solo cuando vuelve. */
export function Falla({ titulo, error, onReintentar, children, nivel, compacto }: Readonly<Props>) {
  useEffect(() => {
    const volvio = () => void onReintentar()
    window.addEventListener('online', volvio)
    return () => window.removeEventListener('online', volvio)
  }, [onReintentar])

  const delServidor = error instanceof ApiError && navigator.onLine
  return (
    <Estado
      alerta
      foto={delServidor ? 'carpa' : 'senal'}
      titulo={titulo}
      texto={delServidor ? 'Algo falló de nuestro lado. Inténtalo de nuevo en un momento.' : 'Revisa tu conexión e inténtalo de nuevo.'}
      nivel={nivel}
      compacto={compacto}
    >
      <button type="button" className="btn" onClick={() => void onReintentar()}>
        Reintentar
      </button>
      {children}
    </Estado>
  )
}
