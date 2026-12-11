import { useState } from 'react'
import { entrarConProveedor, mensajeDeError, type Proveedor } from '../../lib/auth'
import { URL_PRIVACIDAD, URL_TERMINOS } from '../../lib/legal'
import { mostrarExito } from '../../lib/exito'
import { useSesion } from '../../lib/sesion'
import { EnlaceExterno } from '../EnlaceExterno'
import { IconApple, IconGoogle } from '../Icons'
import { AvisoError } from './Campos'

type Props = {
  deshabilitado?: boolean
}

/**
 * Google y Apple. Apple exige ofrecer «Iniciar sesión con Apple» si hay otro login social
 * (guía 4.8) y con su estilo: botón negro, logo blanco y el mismo tamaño que los demás.
 */
export function BotonesSociales({ deshabilitado }: Readonly<Props>) {
  const { abrir } = useSesion()
  const [cargando, setCargando] = useState<Exclude<Proveedor, 'correo'> | null>(null)
  const [error, setError] = useState<string | null>(null)

  const entrar = async (proveedor: Exclude<Proveedor, 'correo'>) => {
    setCargando(proveedor)
    setError(null)
    try {
      abrir(await entrarConProveedor(proveedor))
      mostrarExito('Sesión iniciada')
    } catch (e) {
      setError(mensajeDeError(e))
      setCargando(null)
    }
  }

  const bloqueado = deshabilitado || cargando !== null

  return (
    <div className="sociales">
      <div className="sociales__fila">
        <button
          type="button"
          className="social social--google"
          onClick={() => entrar('google')}
          disabled={bloqueado}
          aria-busy={cargando === 'google'}
        >
          {cargando === 'google' ? <span className="girando" aria-hidden /> : <IconGoogle />}
          Continuar con Google
        </button>
        <button
          type="button"
          className="social social--apple"
          onClick={() => entrar('apple')}
          disabled={bloqueado}
          aria-busy={cargando === 'apple'}
        >
          {cargando === 'apple' ? <span className="girando girando--claro" aria-hidden /> : <IconApple />}
          Continuar con Apple
        </button>
      </div>
      <AvisoError mensaje={error} />
    </div>
  )
}

/** «o con tu correo». En móvil queda solo «o», porque el botón de abajo ya dice «con correo». */
export function SeparadorO() {
  return (
    <div className="separador" role="separator">
      <span>
        o<span className="separador__resto"> con tu correo</span>
      </span>
    </div>
  )
}

/** Quien entra con Google o Apple acepta los términos y autoriza el tratamiento de datos al continuar. */
export function AvisoLegalSocial({ className = '' }: Readonly<{ className?: string }>) {
  return (
    <p className={`sociales__legal ${className}`}>
      Al continuar con Google o Apple aceptas los <EnlaceExterno href={URL_TERMINOS}>Términos</EnlaceExterno> y
      autorizas el tratamiento de tus datos según la{' '}
      <EnlaceExterno href={URL_PRIVACIDAD}>Política de privacidad</EnlaceExterno>.
    </p>
  )
}
