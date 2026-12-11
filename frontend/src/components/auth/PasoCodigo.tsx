import { Animado } from '../Animado'
import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useCuentaAtras } from '../../hooks/useCuentaAtras'
import { mensajeDeError } from '../../lib/auth'
import { validarCodigo } from '../../lib/validacion'
import { CampoCodigo } from './Campos'

const ESPERA_REENVIO = 60 // el servidor exige un minuto entre envíos

type Props = {
  /** Pide al servidor un código nuevo. */
  onReenviar: () => Promise<void>
  textoBoton: string
  /** Comprueba el código; si lanza, se muestra el error bajo las casillas. */
  onVerificar: (codigo: string) => Promise<void>
}

/** Escribir el código de 6 dígitos: se envía solo al completarlo y permite reenviarlo. */
export function PasoCodigo({ onReenviar, textoBoton, onVerificar }: Readonly<Props>) {
  const formRef = useRef<HTMLFormElement>(null)
  const [codigo, setCodigo] = useState('')
  const [error, setError] = useState<string>()
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [restante, reiniciar] = useCuentaAtras(ESPERA_REENVIO)

  // Al completar las 6 cifras (escritas, pegadas o autocompletadas) se envía solo.
  useEffect(() => {
    if (codigo.length === 6) formRef.current?.requestSubmit()
  }, [codigo])

  const enviar = async (e: SubmitEvent) => {
    e.preventDefault()
    if (enviando) return
    const problema = validarCodigo(codigo)
    if (problema) {
      setError(problema)
      return
    }
    setEnviando(true)
    setError(undefined)
    try {
      await onVerificar(codigo)
    } catch (err) {
      setError(mensajeDeError(err))
      setCodigo('')
      setEnviando(false)
      // El input estuvo deshabilitado mientras se comprobaba: devolverle el foco.
      requestAnimationFrame(() => formRef.current?.querySelector('input')?.focus())
    }
  }

  const reenviar = async () => {
    setAviso(null)
    setError(undefined)
    try {
      await onReenviar()
      reiniciar()
      setAviso('Te enviamos un código nuevo. El anterior ya no sirve.')
    } catch (err) {
      setError(mensajeDeError(err))
    }
  }

  return (
    <form ref={formRef} className="formulario" onSubmit={enviar} noValidate>
      <CampoCodigo
        id="codigo"
        etiqueta="Código de verificación"
        valor={codigo}
        onCambio={(v) => {
          setCodigo(v)
          setError(undefined)
        }}
        error={error}
        deshabilitado={enviando}
      />

      <button type="submit" className="btn auth__enviar" disabled={enviando} aria-busy={enviando}>
        {enviando && <span className="girando girando--claro" aria-hidden />}
        <Animado>{enviando ? 'Comprobando…' : textoBoton}</Animado>
      </button>

      <div className="reenviar" aria-live="polite">
        {aviso && <p className="reenviar__aviso">{aviso}</p>}
        <p>
          ¿No te llegó? Revisa la carpeta de spam o{' '}
          {restante > 0 ? (
            <span className="reenviar__espera">pide otro en {Math.floor(restante / 60)}:{String(restante % 60).padStart(2, '0')}</span>
          ) : (
            <button type="button" className="enlace" onClick={reenviar}>
              reenvía el código
            </button>
          )}
          .
        </p>
      </div>

    </form>
  )
}
