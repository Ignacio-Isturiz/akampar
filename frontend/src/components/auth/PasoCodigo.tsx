import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useCuentaAtras } from '../../hooks/useCuentaAtras'
import { CODIGO_SIMULADO, ES_SIMULADO, mensajeDeError, reenviarCodigo } from '../../lib/auth'
import { validarCodigo } from '../../lib/validacion'
import { CampoCodigo } from './Campos'

const ESPERA_REENVIO = 45

type Props = {
  correo: string
  motivo: 'verificacion' | 'recuperacion'
  textoBoton: string
  /** Comprueba el código; si lanza, se muestra el error bajo las casillas. */
  onVerificar: (codigo: string) => Promise<void>
}

/** Escribir el código de 6 dígitos: se envía solo al completarlo y permite reenviarlo. */
export function PasoCodigo({ correo, motivo, textoBoton, onVerificar }: Props) {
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

  const enviar = async (e: FormEvent) => {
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
      await reenviarCodigo(correo, motivo)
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
        {enviando ? 'Comprobando…' : textoBoton}
      </button>

      <div className="reenviar" aria-live="polite">
        {aviso && <p className="reenviar__aviso">{aviso}</p>}
        <p>
          ¿No te llegó? Revisa la carpeta de spam o{' '}
          {restante > 0 ? (
            <span className="reenviar__espera">pide otro en 0:{String(restante).padStart(2, '0')}</span>
          ) : (
            <button type="button" className="enlace" onClick={reenviar}>
              reenvía el código
            </button>
          )}
          .
        </p>
      </div>

      {ES_SIMULADO && import.meta.env.DEV && (
        <p className="nota-dev">
          Modo simulado: usa el código <strong>{CODIGO_SIMULADO}</strong>.
        </p>
      )}
    </form>
  )
}
