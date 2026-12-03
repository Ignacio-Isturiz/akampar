import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { PantallaExito } from '../../components/auth/PantallaExito'
import { PasoCodigo } from '../../components/auth/PasoCodigo'
import { IconMail } from '../../components/Icons'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { reenviarCodigoRegistro, verificarCorreo, type Usuario } from '../../lib/auth'
import { useSesion } from '../../lib/sesion'
import { destinoSeguro, ocultarCorreo } from '../../lib/validacion'

type Estado = { correo?: string; registroId?: string; volver?: string } | null

/** Paso 2 del registro: confirmar el correo con el código de 6 dígitos. */
export function VerificarCorreo() {
  useDocumentTitle('Confirma tu correo · Akampar')
  const { abrir } = useSesion()
  const estado = useLocation().state as Estado
  const [verificado, setVerificado] = useState<Usuario | null>(null)

  // Sin correo (recarga o enlace directo) no sabemos a quién verificar: a iniciar sesión,
  // que vuelve a enviar el código si la cuenta sigue sin confirmar.
  if (!estado?.correo || !estado.registroId) return <Navigate to="/ingresar" replace />
  const { correo, registroId } = estado
  const destino = destinoSeguro(estado.volver)

  if (verificado) {
    return (
      <PantallaExito
        titulo="¡Correo confirmado!"
        acciones={
          <>
            <Link to={destino} replace className="btn auth__enviar">
              Empezar a explorar
            </Link>
            <Link to="/publicar" replace className="btn btn--contorno auth__enviar">
              Vender mi primer artículo
            </Link>
          </>
        }
      >
        <p>Bienvenido a Akampar, {verificado.nombre.split(' ')[0]}. Tu cuenta ya está activa.</p>
      </PantallaExito>
    )
  }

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
          setVerificado(usuario)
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
