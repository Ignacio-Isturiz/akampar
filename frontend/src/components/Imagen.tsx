import { useState, type ImgHTMLAttributes } from 'react'

type Props = ImgHTMLAttributes<HTMLImageElement> & {
  /** Imagen visible al abrir la pantalla (portada, primera foto): carga con prioridad y sin lazy. */
  prioridad?: boolean
}

/**
 * Imagen con esqueleto: muestra un brillo suave mientras descarga y la revela con un fundido.
 * Perezosa por defecto; con `prioridad` se pide primero (fetchpriority alta).
 */
export function Imagen({ prioridad, className, onLoad, onError, ...resto }: Props) {
  const [lista, setLista] = useState(false)
  return (
    <img
      {...resto}
      alt={resto.alt ?? ''}
      className={['imagen', lista && 'imagen--lista', className].filter(Boolean).join(' ')}
      loading={prioridad ? 'eager' : (resto.loading ?? 'lazy')}
      fetchPriority={prioridad ? 'high' : 'auto'}
      decoding="async"
      ref={(el) => {
        // Si ya estaba en caché, onLoad puede haberse disparado antes de hidratar
        if (el?.complete && el.naturalWidth > 0) setLista(true)
      }}
      onLoad={(e) => {
        setLista(true)
        onLoad?.(e)
      }}
      onError={(e) => {
        setLista(true)
        onError?.(e)
      }}
    />
  )
}
