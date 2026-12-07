import { useState, type FormEvent } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { nombreCiudad } from '../data/ciudades'
import { useSesion } from '../lib/sesion'
import { Avatar } from './Avatar'
import { destinoSeguro } from '../lib/validacion'
import { IconBell, IconHeart, IconLogin, IconMessage, IconPin, IconSearch, IconUser } from './Icons'
import { Logo } from './Logo'

/** Cabecera de vidrio fija. Web: buscador y accesos (con sesión, el perfil; sin ella, iniciar sesión). Móvil: logo y buscar. */
export function AppHeader() {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const { usuario } = useSesion()
  const zona = nombreCiudad(usuario?.ciudad) ?? 'Colombia'
  const [q, setQ] = useState('')
  // Tras entrar, regresa a la pantalla donde estaba.
  const ingresar = pathname === '/' ? '/ingresar' : `/ingresar?volver=${encodeURIComponent(destinoSeguro(pathname + search))}`

  const buscar = (e: FormEvent) => {
    e.preventDefault()
    navigate(q.trim() ? `/buscar?q=${encodeURIComponent(q.trim())}` : '/buscar')
  }

  return (
    <header className="cabecera">
      <div className="contenedor cabecera__fila">
        <Link to="/" className="cabecera__logo" aria-label="Akampar, inicio">
          <Logo />
        </Link>

        <form role="search" className="buscador" onSubmit={buscar}>
          <IconSearch className="buscador__icono" />
          <label htmlFor="buscar" className="sr-only">
            Buscar equipo
          </label>
          <input
            id="buscar"
            type="search"
            enterKeyHint="search"
            placeholder="¿Qué equipo buscas hoy?"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button type="button" className="buscador__zona" aria-label={`Ubicación: ${zona}`}>
            <IconPin /> {zona}
          </button>
        </form>

        <nav className="cabecera__accesos" aria-label="Tu cuenta">
          <NavLink to="/chat" className="cabecera__icono" aria-label="Mensajes, tienes mensajes nuevos">
            <IconMessage />
            <span className="punto" aria-hidden />
          </NavLink>
          <NavLink to="/notificaciones" className="cabecera__icono" aria-label="Notificaciones, tienes notificaciones nuevas">
            <IconBell />
            <span className="punto" aria-hidden />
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
          <Link to="/notificaciones" className="cabecera__icono" aria-label="Notificaciones, tienes notificaciones nuevas">
            <IconBell />
            <span className="punto" aria-hidden />
          </Link>
          <Link to="/buscar" className="cabecera__icono" aria-label="Buscar">
            <IconSearch />
          </Link>
        </div>
      </div>
    </header>
  )
}
