import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { cerrarConAtras } from '../lib/botonAtras'
import { MOTIVOS_REPORTE, mensajeDeError, reportarPublicacion, type MotivoReporte } from '../lib/publicaciones'
import { useSesion } from '../lib/sesion'
import { destinoSeguro } from '../lib/validacion'
import { IconCheckCircle, IconChevronRight, IconClose, IconFlag } from './Icons'

type Paso = 'cerrado' | 'motivos' | 'gracias'

/**
 * «Reportar publicación» (exigido por Apple y Google en todo contenido de usuarios): un ícono de
 * bandera abre la lista de motivos; al tocar uno se envía y sale la confirmación. Pide sesión.
 */
export function ReportarPublicacion({ id, className }: { id: string; className?: string }) {
  const { usuario } = useSesion()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [paso, setPaso] = useState<Paso>('cerrado')
  const [enviando, setEnviando] = useState<MotivoReporte | null>(null)
  const [error, setError] = useState('')
  const disparador = useRef<HTMLButtonElement>(null)
  const hoja = useRef<HTMLDivElement>(null)

  const abierto = paso !== 'cerrado'

  useEffect(() => {
    if (!abierto) return
    hoja.current?.querySelector<HTMLElement>('[data-foco]')?.focus()
  }, [abierto, paso])

  const cerrar = () => {
    if (!enviando) setPaso('cerrado')
  }
  const alAtras = useEffectEvent(() => cerrar())
  const alTeclear = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape') cerrar()
  })

  // Mientras está abierta: la página de atrás no se desplaza ni recibe foco (ni con Tab ni con el
  // lector de pantalla) y Escape cierra aunque el foco se haya perdido. Al cerrar, el foco vuelve.
  useEffect(() => {
    if (!abierto) return
    const raiz = document.getElementById('root')
    const antes = document.body.style.overflow
    const boton = disparador.current
    document.body.style.overflow = 'hidden'
    if (raiz) raiz.inert = true
    document.addEventListener('keydown', alTeclear)
    // En Android, «atrás» cierra la hoja en vez de salir de la publicación.
    const quitarAtras = cerrarConAtras(alAtras)
    return () => {
      quitarAtras()
      document.removeEventListener('keydown', alTeclear)
      if (raiz) raiz.inert = false
      document.body.style.overflow = antes
      boton?.focus()
    }
  }, [abierto])

  const abrir = () => {
    if (!usuario) return void navigate(`/ingresar?volver=${encodeURIComponent(destinoSeguro(pathname + search))}`)
    setError('')
    setPaso('motivos')
  }

  const enviar = async (motivo: MotivoReporte) => {
    setEnviando(motivo)
    setError('')
    try {
      await reportarPublicacion(id, motivo)
      setPaso('gracias')
    } catch (fallo) {
      setError(mensajeDeError(fallo))
      hoja.current?.focus() // el botón tocado quedó deshabilitado y perdió el foco
    } finally {
      setEnviando(null)
    }
  }

  return (
    <>
      <button
        ref={disparador}
        type="button"
        className={className}
        aria-label="Reportar publicación"
        aria-haspopup="dialog"
        onClick={abrir}
      >
        <IconFlag />
      </button>

      {abierto &&
        createPortal(
          <div className="reportar-modal" onClick={(e) => e.target === e.currentTarget && cerrar()}>
            <div
              ref={hoja}
              className="reportar-modal__hoja"
              role="dialog"
              aria-modal="true"
              aria-labelledby="reportar-titulo"
              tabIndex={-1}
            >
              {paso === 'motivos' ? (
                <>
                  <header className="reportar-modal__cabecera">
                    <button type="button" className="reportar-modal__cerrar" aria-label="Cerrar" data-foco onClick={cerrar}>
                      <IconClose />
                    </button>
                    <h2 id="reportar-titulo">Reportar</h2>
                  </header>
                  <p className="reportar-modal__pregunta">¿Por qué quieres reportar esta publicación?</p>
                  {error && (
                    <p className="reportar-modal__error" role="alert">
                      {error}
                    </p>
                  )}
                  <ul className="reportar-modal__motivos">
                    {MOTIVOS_REPORTE.map((m) => (
                      <li key={m.valor}>
                        <button type="button" disabled={enviando !== null} onClick={() => void enviar(m.valor)}>
                          <span>{enviando === m.valor ? 'Enviando…' : m.texto}</span>
                          <IconChevronRight />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <div className="reportar-modal__gracias">
                  <IconCheckCircle className="reportar-modal__check" />
                  <h2 id="reportar-titulo">Gracias por avisarnos</h2>
                  <p>Revisaremos esta publicación y tomaremos medidas si no cumple nuestras normas.</p>
                  <button type="button" className="btn" data-foco onClick={cerrar}>
                    Cerrar
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
