import { useEffect, useState } from 'react'
import { IconClose, IconMenu } from './Icons'
import { Logo } from './Logo'

const NAV = [
  { href: '#como-funciona', label: 'Cómo funciona' },
  { href: '#fotos-pro', label: 'Fotos pro' },
  { href: '#cerca', label: 'Cerca de ti' },
  { href: '#confianza', label: 'Seguridad' },
  { href: '#preguntas', label: 'Preguntas' },
]

/** Cabecera sobre el hero. Al hacer scroll se vuelve sólida; en móvil el menú se pliega. */
export function Header() {
  const [abierto, setAbierto] = useState(false)
  const [solida, setSolida] = useState(false)

  useEffect(() => {
    const onScroll = () => setSolida(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!abierto) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [abierto])

  const cerrar = () => setAbierto(false)

  return (
    <header className={`cabecera${solida || abierto ? ' cabecera--solida' : ''}`}>
      <div className="contenedor cabecera__fila">
        <a href="/" className="cabecera__logo" aria-label="Akampar, inicio">
          <Logo tono="claro" />
        </a>

        <nav className="cabecera__nav" aria-label="Secciones">
          <ul>
            {NAV.map((item) => (
              <li key={item.href}>
                <a href={item.href}>{item.label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <a href="#descargar" className="btn btn--fogata cabecera__cta">
          Descargar la app
        </a>

        <button
          type="button"
          className="cabecera__menu"
          aria-expanded={abierto}
          aria-controls="menu-movil"
          aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
          onClick={() => setAbierto((v) => !v)}
        >
          {abierto ? <IconClose /> : <IconMenu />}
        </button>
      </div>

      <div id="menu-movil" className="menu-movil" hidden={!abierto}>
        <nav aria-label="Secciones">
          <ul>
            {NAV.map((item) => (
              <li key={item.href}>
                <a href={item.href} onClick={cerrar}>
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <a href="#descargar" className="btn btn--fogata" onClick={cerrar}>
          Descargar la app
        </a>
      </div>
    </header>
  )
}
