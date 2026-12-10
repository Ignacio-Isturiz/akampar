import { StrictMode, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router'
import { Aviso, Logo } from './components/Base'
import { escucharExpiracion, mensajeDe, renovar, salir, type Administrador } from './lib/api'
import { Actividad } from './pages/Actividad'
import { Categorias } from './pages/Categorias'
import { Ingresar } from './pages/Ingresar'
import { Publicaciones } from './pages/Publicaciones'
import { Reportes } from './pages/Reportes'
import { Revision } from './pages/Revision'
import { Usuarios } from './pages/Usuarios'
import './styles/admin.css'

/** `undefined`: comprobando; `null`: sin sesión. */
function useSesion() {
  const [quien, setQuien] = useState<Administrador | null | undefined>(undefined)
  const [error, setError] = useState('')
  const comprobar = useCallback(() => {
    renovar().then(setQuien, (e) => setError(mensajeDe(e)))
  }, [])
  useEffect(() => {
    comprobar()
    return escucharExpiracion(() => setQuien(null))
  }, [comprobar])
  const cerrar = () => {
    // La pantalla se cierra aunque el servidor no responda.
    salir().catch(() => undefined)
    setQuien(null)
  }
  const reintentar = () => {
    setError('')
    comprobar()
  }
  return { quien, error, reintentar, entrar: setQuien, cerrar }
}

/** En el teléfono las secciones van en una fila deslizable: la activa siempre queda a la vista. */
function Secciones() {
  const nav = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' })
  }, [pathname])
  return (
    <nav ref={nav} aria-label="Secciones">
      {/* Aún sin contenido: se anuncia como no disponible (en el teléfono no se muestra). */}
      <span className="lateral__pronto" aria-disabled="true" title="Aún no disponible">
        Panel general
      </span>
      <NavLink to="/revision">Revisión</NavLink>
      <NavLink to="/usuarios">Usuarios</NavLink>
      <NavLink to="/publicaciones">Publicaciones</NavLink>
      <NavLink to="/reportes">Reportes</NavLink>
      <NavLink to="/actividad">Actividad</NavLink>
      <NavLink to="/categorias">Categorías</NavLink>
    </nav>
  )
}

function Panel() {
  const { quien, error, reintentar, entrar, cerrar } = useSesion()
  if (quien === null) return <Ingresar onEntrar={entrar} />
  if (!quien) {
    return (
      <main className="acceso">
        <Aviso>{error}</Aviso>
        {error ? (
          <button type="button" className="btn" onClick={reintentar}>
            Reintentar
          </button>
        ) : (
          <p className="nota">Cargando…</p>
        )}
      </main>
    )
  }
  return (
    <div className="marco">
      <header className="lateral">
        <Logo claro />
        <Secciones />
        <div className="lateral__cuenta">
          <span>{quien.nombre}</span>
          <button type="button" onClick={cerrar}>
            Cerrar sesión
          </button>
        </div>
      </header>
      <main className="contenido">
        <Routes>
          <Route path="/revision" element={<Revision />} />
          <Route path="/usuarios" element={<Usuarios />} />
          <Route path="/publicaciones" element={<Publicaciones />} />
          <Route path="/reportes" element={<Reportes />} />
          <Route path="/actividad" element={<Actividad />} />
          <Route path="/categorias" element={<Categorias />} />
          <Route path="*" element={<Navigate to="/usuarios" replace />} />
        </Routes>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Panel />
    </BrowserRouter>
  </StrictMode>,
)
