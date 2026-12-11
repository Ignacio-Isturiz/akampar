import { useEffect, useRef, type ReactNode } from 'react'
import { IconCheckCircle } from '../Icons'

type Props = {
  titulo: string
  children: ReactNode
  /** Botón o enlace principal (y secundarios, si los hay). */
  acciones: ReactNode
}

/** Confirmación al terminar un flujo. El título recibe el foco para anunciarse. */
export function PantallaExito({ titulo, children, acciones }: Readonly<Props>) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => ref.current?.focus(), [])

  return (
    <div className="exito">
      <span className="exito__icono">
        <IconCheckCircle />
      </span>
      <h1 ref={ref} tabIndex={-1} className="auth__titulo">
        {titulo}
      </h1>
      <div className="auth__subtitulo">{children}</div>
      <div className="exito__acciones">{acciones}</div>
    </div>
  )
}
