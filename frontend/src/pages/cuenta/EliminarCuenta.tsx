import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { AvisoError, Campo, CampoContrasena, Casilla } from '../../components/auth/Campos'
import { PantallaExito } from '../../components/auth/PantallaExito'
import { IconArrowLeft, IconTrash } from '../../components/Icons'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFormulario, type Errores } from '../../hooks/useFormulario'
import { eliminarCuenta } from '../../lib/auth'
import { borrarFavoritosLocales } from '../../lib/favoritos'
import { URL_PRIVACIDAD } from '../../lib/legal'
import { useSesion } from '../../lib/sesion'
import { IrAIngresar } from './MiCuenta'
import { EnlaceExterno } from '../../components/EnlaceExterno'

type Valores = { confirmacion: string; entiendo: boolean }
const PALABRA = 'ELIMINAR'

/**
 * Borrar la cuenta desde la app: lo exigen App Store (5.1.1 v) y Google Play.
 * Cuentas con correo confirman con su contraseña; las de Google/Apple, escribiendo ELIMINAR.
 */
function errorDeConfirmacion(valor: string, conContrasena: boolean) {
  if (conContrasena) return valor ? undefined : 'Escribe tu contraseña para confirmar.'
  return valor.trim().toUpperCase() === PALABRA ? undefined : `Escribe ${PALABRA} para confirmar.`
}

export function EliminarCuenta() {
  useDocumentTitle('Eliminar cuenta · Akampar')
  const { usuario, cerrar } = useSesion()
  const [eliminada, setEliminada] = useState(false)
  const conContrasena = usuario?.proveedor === 'correo'

  const validar = useCallback(
    (v: Valores): Errores<Valores> => ({
      confirmacion: errorDeConfirmacion(v.confirmacion, conContrasena),
      entiendo: v.entiendo ? undefined : 'Confirma que entiendes que no se puede deshacer.',
    }),
    [conContrasena],
  )
  const f = useFormulario<Valores>({ confirmacion: '', entiendo: false }, validar)

  // Primero el mensaje final: tras borrar ya no hay sesión y no debe saltar al login.
  if (eliminada) {
    return (
      <section className="contenedor cuenta">
        <div className="cuenta__tarjeta cuenta__formulario">
          <PantallaExito
            titulo="Tu cuenta fue eliminada"
            acciones={
              <Link to="/" replace className="btn auth__enviar">
                Ir al inicio
              </Link>
            }
          >
            <p>
              Borramos tu perfil y tus datos. Gracias por haber sido parte de Akampar; aquí estaremos si quieres volver.
            </p>
          </PantallaExito>
        </div>
      </section>
    )
  }
  if (!usuario) return <IrAIngresar />

  const borrar = f.enviar(async (v) => {
    await eliminarCuenta(conContrasena ? v.confirmacion : undefined)
    borrarFavoritosLocales(usuario.id)
    setEliminada(true)
    cerrar()
  })

  return (
    <section className="contenedor cuenta" aria-labelledby="eliminar-titulo">
      <Link to="/perfil/ajustes" className="cuenta__volver">
        <IconArrowLeft /> Ajustes
      </Link>
      <div className="cuenta__tarjeta cuenta__formulario">
        <span className="auth__icono auth__icono--peligro">
          <IconTrash />
        </span>
        <h1 id="eliminar-titulo" className="auth__titulo">
          Eliminar mi cuenta
        </h1>
        <p className="auth__subtitulo">Esta acción es permanente. Al eliminar tu cuenta borramos:</p>
        <ul className="lista-borrado">
          <li>Tu perfil, correo, celular y ciudad.</li>
          <li>Tus publicaciones y sus fotos.</li>
          <li>Tus mensajes, ofertas y favoritos.</li>
          <li>Las reseñas que escribiste.</li>
        </ul>
        <p className="cuenta__nota">
          Solo conservamos lo que la ley nos obliga a guardar (por ejemplo, registros de pagos), como explica la{' '}
          <EnlaceExterno href={URL_PRIVACIDAD} className="enlace enlace--fuerte">
            Política de privacidad
          </EnlaceExterno>
          .
        </p>

        <form className="formulario" onSubmit={borrar} noValidate>
          {conContrasena ? (
            <CampoContrasena
              id="confirmacion"
              etiqueta="Tu contraseña"
              autoComplete="current-password"
              value={f.valores.confirmacion}
              onChange={(e) => f.cambiar('confirmacion', e.target.value)}
              onBlur={() => f.tocar('confirmacion')}
              error={f.error('confirmacion')}
            />
          ) : (
            <Campo
              id="confirmacion"
              etiqueta={`Escribe ${PALABRA} para confirmar`}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={f.valores.confirmacion}
              onChange={(e) => f.cambiar('confirmacion', e.target.value)}
              onBlur={() => f.tocar('confirmacion')}
              error={f.error('confirmacion')}
              ok={f.ok('confirmacion')}
            />
          )}
          <Casilla
            id="entiendo"
            marcada={f.valores.entiendo}
            onCambio={(v) => f.cambiar('entiendo', v)}
            error={f.error('entiendo')}
          >
            Entiendo que mi cuenta y mis datos se borran y no se pueden recuperar.
          </Casilla>
          <AvisoError mensaje={f.errorGeneral} />
          <button type="submit" className="btn btn--peligro auth__enviar" disabled={f.enviando} aria-busy={f.enviando}>
            {f.enviando && <span className="girando girando--claro" aria-hidden />}
            {f.enviando ? 'Eliminando…' : 'Eliminar mi cuenta'}
          </button>
          <Link to="/perfil/ajustes" className="btn btn--contorno auth__enviar">
            Cancelar
          </Link>
        </form>
      </div>
    </section>
  )
}
