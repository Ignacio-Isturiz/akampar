import type { ReactNode } from 'react'
import { Footer } from '../components/Footer'
import { Logo } from '../components/Logo'

/** Plantilla para páginas de texto (legales y 404): cabecera simple, contenido y pie. */
export function SimplePage({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <header className="cabecera-simple">
        <div className="contenedor">
          <a href="/" aria-label="Akampar, volver al inicio">
            <Logo />
          </a>
        </div>
      </header>
      <main id="contenido" className="contenedor documento">
        {children}
      </main>
      <Footer />
    </>
  )
}
