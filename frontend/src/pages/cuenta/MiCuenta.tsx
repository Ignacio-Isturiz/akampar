import { Link, Navigate, useLocation } from 'react-router'
import { IconArrowLeft, IconChevronRight, IconKey, IconLogout, IconPin, IconTrash, IconUserLine } from '../../components/Icons'
import { nombreCiudad } from '../../data/ciudades'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { CORREO_SOPORTE, URL_PRIVACIDAD, URL_TERMINOS } from '../../lib/legal'
import { useSesion } from '../../lib/sesion'
import { EnlaceExterno } from '../../components/EnlaceExterno'
import { Avatar } from '../../components/Avatar'

const PROVEEDOR = { google: 'Google', apple: 'Apple' } as const

const ENLACE_UBICACION = (
  <Link to="/perfil/ubicacion" className="cuenta__item">
    <IconPin /> <span>Ubicación y privacidad</span> <IconChevronRight className="cuenta__flecha" />
  </Link>
)

/** Redirige a iniciar sesión y, al terminar, regresa aquí. */
export function IrAIngresar() {
  const { pathname } = useLocation()
  return <Navigate to={`/ingresar?volver=${encodeURIComponent(pathname)}`} replace />
}

export function MiCuenta() {
  useDocumentTitle('Ajustes · Akampar')
  const { usuario, cerrar } = useSesion()

  if (!usuario) {
    return (
      <section className="contenedor cuenta" aria-labelledby="cuenta-titulo">
        <div className="cuenta__tarjeta cuenta__invitado">
          <span className="cuenta__avatar" aria-hidden>
            <IconUserLine />
          </span>
          <h1 id="cuenta-titulo">Tu cuenta</h1>
          <p>Ingresa para publicar tu equipo, negociar ofertas y guardar tus favoritos.</p>
          <div className="cuenta__botones">
            <Link to="/ingresar?volver=%2Fperfil" className="btn">
              Iniciar sesión
            </Link>
            <Link to="/registro?volver=%2Fperfil" className="btn btn--contorno">
              Crear cuenta
            </Link>
          </div>
          {ENLACE_UBICACION}
        </div>
      </section>
    )
  }

  const ciudad = nombreCiudad(usuario.ciudad)

  return (
    <section className="contenedor cuenta" aria-labelledby="cuenta-titulo">
      <Link to="/perfil" className="cuenta__volver">
        <IconArrowLeft /> Mi perfil
      </Link>
      <div className="cuenta__tarjeta">
        <div className="cuenta__perfil">
          <span className="cuenta__avatar">
            <Avatar nombre={usuario.nombre} foto={usuario.foto} />
          </span>
          <div>
            <h1 id="cuenta-titulo">{usuario.nombre}</h1>
            <p>{usuario.correo}</p>
            {ciudad && <p>{ciudad}</p>}
          </div>
        </div>
        <Link to="/perfil/editar" className="btn btn--contorno cuenta__editar">
          <IconUserLine /> Editar perfil y foto
        </Link>
      </div>

      <div className="cuenta__tarjeta">
        <h2 className="cuenta__seccion">Seguridad</h2>
        <ul className="cuenta__lista">
          {usuario.proveedor === 'correo' ? (
            <li>
              <Link to="/perfil/contrasena" className="cuenta__item">
                <IconKey /> <span>Cambiar contraseña</span> <IconChevronRight className="cuenta__flecha" />
              </Link>
            </li>
          ) : (
            <li className="cuenta__item cuenta__item--info">
              <IconKey />{' '}
              <span>
                Entras con {PROVEEDOR[usuario.proveedor]}: tu contraseña la gestiona {PROVEEDOR[usuario.proveedor]}.
              </span>
            </li>
          )}
          <li>
            <button type="button" className="cuenta__item" onClick={cerrar}>
              <IconLogout /> <span>Cerrar sesión</span>
            </button>
          </li>
          <li>
            <Link to="/perfil/eliminar-cuenta" className="cuenta__item cuenta__item--peligro">
              <IconTrash /> <span>Eliminar mi cuenta</span> <IconChevronRight className="cuenta__flecha" />
            </Link>
          </li>
        </ul>
      </div>

      <div className="cuenta__tarjeta">
        <h2 className="cuenta__seccion">Legal y ayuda</h2>
        <ul className="cuenta__lista">
          <li>{ENLACE_UBICACION}</li>
          <li>
            <EnlaceExterno href={URL_PRIVACIDAD} className="cuenta__item">
              <span>Política de privacidad</span> <IconChevronRight className="cuenta__flecha" />
            </EnlaceExterno>
          </li>
          <li>
            <EnlaceExterno href={URL_TERMINOS} className="cuenta__item">
              <span>Términos y condiciones</span> <IconChevronRight className="cuenta__flecha" />
            </EnlaceExterno>
          </li>
          <li>
            <a href={`mailto:${CORREO_SOPORTE}`} className="cuenta__item">
              <span>Soporte: {CORREO_SOPORTE}</span> <IconChevronRight className="cuenta__flecha" />
            </a>
          </li>
        </ul>
      </div>
    </section>
  )
}
