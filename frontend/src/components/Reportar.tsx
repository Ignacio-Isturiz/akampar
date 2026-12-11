import { Animado } from './Animado'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { reportarChat } from '../lib/chat'
import {
  MAX_DETALLE_REPORTE,
  MOTIVOS_REPORTE,
  MOTIVOS_REPORTE_USUARIO,
  mensajeDeError,
  reportarPublicacion,
  reportarResena,
  reportarUsuario,
  type MotivoReporte,
  type MotivoReporteUsuario,
} from '../lib/publicaciones'
import { useSesion } from '../lib/sesion'
import { destinoSeguro } from '../lib/validacion'
import { HojaModal } from './HojaModal'
import { IconArrowLeft, IconCheckCircle, IconChevronRight, IconClose, IconFlag } from './Icons'

type Objetivo = { tipo: 'publicacion' | 'usuario' | 'chat' | 'resena'; id: string }
type Motivo = { valor: string; texto: string }
type Paso = 'cerrado' | 'motivos' | 'detalle' | 'gracias'

const TEXTOS = {
  publicacion: {
    etiqueta: 'Reportar publicación',
    pregunta: '¿Por qué quieres reportar esta publicación?',
    gracias: 'Revisaremos esta publicación y tomaremos medidas si no cumple nuestras normas.',
    motivos: MOTIVOS_REPORTE as Motivo[],
  },
  usuario: {
    etiqueta: 'Reportar usuario',
    pregunta: '¿Por qué quieres reportar a este usuario?',
    gracias: 'Revisaremos este perfil y tomaremos medidas si no cumple nuestras normas.',
    motivos: MOTIVOS_REPORTE_USUARIO as Motivo[],
  },
  chat: {
    etiqueta: 'Reportar usuario',
    pregunta: '¿Por qué quieres reportar a este usuario?',
    gracias: 'Revisaremos esta conversación y tomaremos medidas si no cumple nuestras normas.',
    motivos: MOTIVOS_REPORTE_USUARIO as Motivo[],
  },
  resena: {
    etiqueta: 'Reportar comentario',
    pregunta: '¿Por qué quieres reportar este comentario?',
    gracias: 'Revisaremos este comentario y lo ocultaremos si no cumple nuestras normas.',
    // De un comentario no aplican los motivos que son de un encuentro o de un perfil.
    motivos: MOTIVOS_REPORTE_USUARIO.filter((m) => ['acoso', 'estafa', 'spam', 'otro'].includes(m.valor)) as Motivo[],
  },
}

const ENVIAR = { usuario: reportarUsuario, chat: reportarChat, resena: reportarResena }

function enviarReporte(objetivo: Objetivo, motivo: string, detalle: string) {
  return objetivo.tipo === 'publicacion'
    ? reportarPublicacion(objetivo.id, motivo as MotivoReporte, detalle)
    : ENVIAR[objetivo.tipo](objetivo.id, motivo as MotivoReporteUsuario, detalle)
}

type Props = {
  objetivo: Objetivo
  className?: string
  /** Contenido visible del botón; sin él, solo la bandera (y la etiqueta queda para lectores de pantalla). */
  children?: ReactNode
}

/**
 * «Reportar» (exigido por Apple y Google en todo contenido de usuarios): el botón abre la lista de
 * motivos; tras elegir uno, la persona puede contar más (opcional) y enviar. Pide sesión.
 */
export function Reportar({ objetivo, className, children }: Readonly<Props>) {
  const { usuario } = useSesion()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [paso, setPaso] = useState<Paso>('cerrado')
  const [motivo, setMotivo] = useState<Motivo | null>(null)
  const [detalle, setDetalle] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const aviso = useRef<HTMLParagraphElement>(null)
  const disparador = useRef<HTMLButtonElement>(null)
  const ids = useId()
  const textos = TEXTOS[objetivo.tipo]

  // El botón de enviar queda deshabilitado mientras envía y pierde el foco: el error lo recibe.
  useEffect(() => {
    if (error) aviso.current?.focus()
  }, [error])

  const abrir = () => {
    if (!usuario) return void navigate(`/ingresar?volver=${encodeURIComponent(destinoSeguro(pathname + search))}`)
    setError('')
    setMotivo(null)
    setDetalle('')
    setPaso('motivos')
  }
  const cerrar = () => {
    if (!enviando) setPaso('cerrado')
  }
  // En el paso del texto, Escape y «atrás» vuelven a los motivos (lo escrito se conserva). Un toque
  // fuera no cierra si ya hay algo escrito, tampoco en la lista de motivos.
  const retroceder = () => {
    if (paso !== 'detalle') cerrar()
    else if (!enviando) setPaso('motivos')
  }
  const alTocarFuera = () => {
    if (paso === 'gracias' || !detalle.trim()) cerrar()
  }
  const elegir = (m: Motivo) => {
    setMotivo(m)
    setError('')
    setPaso('detalle')
  }

  const enviar = async (e: React.SubmitEvent) => {
    e.preventDefault()
    if (!motivo) return
    setEnviando(true)
    setError('')
    try {
      await enviarReporte(objetivo, motivo.valor, detalle)
      setPaso('gracias')
    } catch (error_) {
      setError(mensajeDeError(error_))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <button
        ref={disparador}
        type="button"
        className={className}
        aria-label={children ? undefined : textos.etiqueta}
        aria-haspopup="dialog"
        onClick={abrir}
      >
        {children ?? <IconFlag />}
      </button>

      {paso !== 'cerrado' && (
        <HojaModal
          tituloId={`${ids}-titulo`}
          alCerrar={retroceder}
          alTocarFuera={alTocarFuera}
          paso={paso}
          volverA={disparador}
        >
          {paso === 'gracias' ? (
            <div className="reportar-modal__gracias">
              <IconCheckCircle className="reportar-modal__check" />
              <h2 id={`${ids}-titulo`}>Gracias por avisarnos</h2>
              <p>{textos.gracias}</p>
              <button type="button" className="btn" data-foco onClick={cerrar}>
                Cerrar
              </button>
            </div>
          ) : (
            <>
              <header className="reportar-modal__cabecera">
                {paso === 'detalle' ? (
                  <button type="button" className="reportar-modal__cerrar" aria-label="Volver a los motivos" data-foco disabled={enviando} onClick={() => setPaso('motivos')}>
                    <IconArrowLeft />
                  </button>
                ) : (
                  <button type="button" className="reportar-modal__cerrar" aria-label="Cerrar" data-foco onClick={cerrar}>
                    <IconClose />
                  </button>
                )}
                <h2 id={`${ids}-titulo`}>Reportar</h2>
              </header>
              {paso === 'motivos' ? (
                <>
                  <p className="reportar-modal__pregunta">{textos.pregunta}</p>
                  <ul className="reportar-modal__motivos">
                    {textos.motivos.map((m) => (
                      <li key={m.valor}>
                        <button type="button" onClick={() => elegir(m)}>
                          <span>{m.texto}</span>
                          <IconChevronRight />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <form className="reportar-modal__detalle" onSubmit={(e) => void enviar(e)}>
                  <p className="reportar-modal__elegido">{motivo?.texto}</p>
                  <label htmlFor={`${ids}-detalle`}>
                    Cuéntanos qué pasó <span>(opcional)</span>
                  </label>
                  <textarea
                    id={`${ids}-detalle`}
                    rows={4}
                    maxLength={MAX_DETALLE_REPORTE}
                    value={detalle}
                    aria-describedby={`${ids}-ayuda`}
                    placeholder="Lo que viste, cuándo pasó… nos ayuda a revisarlo más rápido."
                    onChange={(e) => setDetalle(e.target.value)}
                  />
                  <p id={`${ids}-ayuda`} className="reportar-modal__ayuda">
                    <span>No incluyas contraseñas ni datos de tarjetas.</span>
                    <span>
                      {detalle.length}/{MAX_DETALLE_REPORTE}
                    </span>
                  </p>
                  {error && (
                    <p ref={aviso} className="reportar-modal__error" role="alert" tabIndex={-1}>
                      {error}
                    </p>
                  )}
                  <button type="submit" className="btn" disabled={enviando}>
                    <Animado>{enviando ? 'Enviando…' : 'Enviar reporte'}</Animado>
                  </button>
                </form>
              )}
            </>
          )}
        </HojaModal>
      )}
    </>
  )
}

/** La bandera sobre la galería de una publicación. */
export function ReportarPublicacion({ id, className }: Readonly<{ id: string; className?: string }>) {
  return <Reportar objetivo={{ tipo: 'publicacion', id }} className={className} />
}
