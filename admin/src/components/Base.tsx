import { useId, type ReactNode } from 'react'
import { useEnvio } from '../hooks/useEnvio'
import { useModal } from '../hooks/useModal'

/** Logotipo: el mismo de la app (cumbre sobre la «A»). */
export function Logo({ claro = false }: Readonly<{ claro?: boolean }>) {
  return (
    <span className={claro ? 'logo logo--claro' : 'logo'}>
      <svg className="logo__cumbre" viewBox="0 0 40 16" aria-hidden focusable={false}>
        <path d="M2 15 15 2.5l5.5 5.3L24 4.6 38 15Z" fill="currentColor" />
        <path d="m15 2.5-3.2 4.6 3.2-1.2 2.7 1.6Z" fill="var(--logo-nieve, #fff)" />
      </svg>
      <span className="logo__texto">Akampar</span>
      <span className="logo__panel">Panel</span>
    </span>
  )
}

export function Aviso({ children }: { children: ReactNode }) {
  return children ? (
    <p className="aviso" role="alert">
      {children}
    </p>
  ) : null
}

type DialogoProps = {
  titulo: string
  accion: string
  peligro?: boolean
  onCerrar: () => void
  onGuardar: () => Promise<void>
  children: ReactNode
}

/** Ventana con formulario sobre `<dialog>`: foco atrapado y Escape sin código propio. */
export function Dialogo({ titulo, accion, peligro, onCerrar, onGuardar, children }: Readonly<DialogoProps>) {
  const ref = useModal()
  const id = useId()
  const { ocupado, error, enviar } = useEnvio(async () => {
    await onGuardar()
    onCerrar()
  })
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby={id} onClose={onCerrar}>
      <form onSubmit={enviar}>
        <h2 id={id}>{titulo}</h2>
        {children}
        <Aviso>{error}</Aviso>
        <div className="dialogo__acciones">
          <button type="button" className="btn btn--contorno" onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className={peligro ? 'btn btn--fogata' : 'btn'} disabled={ocupado}>
            {ocupado ? 'Un momento…' : accion}
          </button>
        </div>
      </form>
    </dialog>
  )
}

/** Ventana solo para consultar: sin formulario. */
export function Consulta({ titulo, onCerrar, children }: Readonly<Pick<DialogoProps, 'titulo' | 'onCerrar' | 'children'>>) {
  const ref = useModal()
  const id = useId()
  return (
    <dialog ref={ref} className="dialogo" aria-labelledby={id} onClose={onCerrar}>
      <div className="dialogo__cuerpo">
        <h2 id={id}>{titulo}</h2>
        {children}
        <div className="dialogo__acciones">
          <button type="button" className="btn btn--contorno" onClick={onCerrar}>
            Cerrar
          </button>
        </div>
      </div>
    </dialog>
  )
}
