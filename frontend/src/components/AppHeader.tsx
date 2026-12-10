import { Link, NavLink, useLocation } from 'react-router'
import { nombreCiudad } from '../data/ciudades'
import { useSinLeer } from '../hooks/useSinLeer'
import { useSesion } from '../lib/sesion'
import { Avatar } from './Avatar'
import { Buscador } from './Buscador'
import { destinoSeguro } from '../lib/validacion'
import { IconBell, IconHeart, IconLogin, IconMessage, IconPin, IconSearch, IconUser } from './Icons'
import { Logo } from './Logo'

/** Cabecera de vidrio fija. Web: buscador y accesos (con sesión, el perfil; sin ella, iniciar sesión). Móvil: logo y buscar. */
export function AppHeader() {
  const { pathname, search } = useLocation()
  const { usuario } = useSesion()
  const ciudad = nombreCiudad(usuario?.ciudad)
  const sinLeer = useSinLeer()
  const etiquetaCampana = sinLeer ? `Notificaciones, ${sinLeer} sin leer` : 'Notificaciones'
  const zona = ciudad ?? 'Colombia'
  // En Buscar, el campo muestra lo que se está buscando (y se reinicia si cambia desde otro lado).
  const buscado = pathname === '/buscar' ? (new URLSearchParams(search).get('q') ?? '') : ''
  // Tras entrar, regresa a la pantalla donde estaba.
  const ingresar = pathname === '/' ? '/ingresar' : `/ingresar?volver=${encodeURIComponent(destinoSeguro(pathname + search))}`

  return (
    <header className="cabecera">
      <div className="contenedor cabecera__fila">
        <Link to="/" className="cabecera__logo" aria-label="Akampar, inicio">
          <Logo />
        </Link>

        <Buscador
          key={buscado}
          className="buscador"
          claseIcono="buscador__icono"
          id="buscar"
          etiqueta="Buscar equipo"
          placeholder="¿Qué equipo buscas hoy?"
          inicial={buscado}
        >
          <Link
            to={ciudad ? `/buscar?ciudad=${encodeURIComponent(ciudad)}` : '/buscar'}
            className="buscador__zona"
            aria-label={ciudad ? `Ver lo publicado en ${ciudad}` : 'Ver lo publicado en toda Colombia'}
          >
            <IconPin /> {zona}
          </Link>
        </Buscador>

        <nav className="cabecera__accesos" aria-label="Tu cuenta">
          <NavLink to="/chat" className="cabecera__icono" aria-label="Mensajes, tienes mensajes nuevos">
            <IconMessage />
            <span className="punto" aria-hidden />
          </NavLink>
          <NavLink to="/notificaciones" className="cabecera__icono" aria-label={etiquetaCampana}>
            <IconBell />
            {sinLeer > 0 && <span className="punto" aria-hidden />}
          </NavLink>
          <NavLink to="/favoritos" className="cabecera__icono" aria-label="Favoritos">
            <IconHeart />
          </NavLink>
          {usuario ? (
            <NavLink to="/perfil" className="cabecera__avatar" aria-label="Tu perfil">
              {usuario.foto ? <Avatar nombre={usuario.nombre} foto={usuario.foto} /> : <IconUser />}
            </NavLink>
          ) : (
            <Link to={ingresar} className="cabecera__icono cabecera__ingresar" aria-label="Iniciar sesión" title="Iniciar sesión">
              <IconLogin />
            </Link>
          )}
        </nav>

        <div className="cabecera__movil">
          <Link to="/notificaciones" className="cabecera__icono" aria-label={etiquetaCampana}>
            <IconBell />
            {sinLeer > 0 && <span className="punto" aria-hidden />}
          </Link>
          <Link to="/buscar" className="cabecera__icono" aria-label="Buscar">
            <IconSearch />
          </Link>
        </div>
      </div>
    </header>
  )
}
