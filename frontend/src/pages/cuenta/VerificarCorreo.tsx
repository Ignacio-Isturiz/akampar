import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { PasoCodigo } from '../../components/auth/PasoCodigo'
import { IconMail } from '../../components/Icons'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { reenviarCodigoRegistro, verificarCorreo } from '../../lib/auth'
import { mostrarExito } from '../../lib/exito'
import { useSesion } from '../../lib/sesion'
import { ocultarCorreo } from '../../lib/validacion'

type Estado = { correo?: string; registroId?: string } | null

/** Paso 2 del registro: confirmar el correo con el código de 6 dígitos. */
export function VerificarCorreo() {
  useDocumentTitle('Confirma tu correo · Akampar')
  const { abrir } = useSesion()
  const estado = useLocation().state as Estado
  const [verificado, setVerificado] = useState(false)

  // Sin correo (recarga o enlace directo) no sabemos a quién verificar: a iniciar sesión,
  // que vuelve a enviar el código si la cuenta sigue sin confirmar.
  if (!estado?.correo || !estado.registroId) return <Navigate to="/ingresar" replace />
  const { correo, registroId } = estado

  if (verificado) return <Navigate to="/" replace />

  return (
    <>
      <span className="auth__icono">
        <IconMail />
      </span>
      <h1 className="auth__titulo">Confirma tu correo</h1>
      <p className="auth__subtitulo">
        Te enviamos un código de 6 dígitos a <strong>{ocultarCorreo(correo)}</strong>. Escríbelo para activar tu cuenta;
        vence en 10 minutos.
      </p>

      <PasoCodigo
        onReenviar={() => reenviarCodigoRegistro(correo, registroId)}
        textoBoton="Confirmar correo"
        onVerificar={async (codigo) => {
          const usuario = await verificarCorreo(registroId, codigo)
          abrir(usuario)
          mostrarExito('¡Cuenta creada!', `Bienvenido a Akampar, ${usuario.nombre.split(' ')[0]}.`)
          setVerificado(true)
        }}
      />

      <p className="auth__pie">
        ¿Escribiste mal el correo?{' '}
        <Link to="/registro" replace className="enlace enlace--fuerte">
          Corrígelo
        </Link>
      </p>
    </>
  )
}
