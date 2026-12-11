import { Link } from 'react-router'
import { IconArrowRight, IconPlus } from './Icons'

import { CORREO_SOPORTE as CORREO, URL_PRIVACIDAD, URL_TERMINOS, URL_TRATAMIENTO_DATOS } from '../lib/legal'
import { EnlaceExterno } from './EnlaceExterno'

// Redes: sin enlace hasta que existan las cuentas
const REDES = ['Instagram', 'TikTok', 'Facebook', 'YouTube']

const ACCESOS = [
  { to: '/categorias', label: 'Categorías' },
  { to: '/buscar?orden=cercanos', label: 'Cerca de ti' },
  { to: '/publicar', label: 'Vender' },
  { to: '/favoritos', label: 'Favoritos' },
  { to: '/chat', label: 'Mensajes' },
  { to: '/ayuda', label: 'Centro de ayuda' },
]

const LEGAL = [
  { href: URL_TERMINOS, label: 'Términos' },
  { href: URL_PRIVACIDAD, label: 'Privacidad' },
  { href: URL_TRATAMIENTO_DATOS, label: 'Tratamiento de datos' },
]

/**
 * «Akampar» con el estilo del logotipo, centrado sobre el borde del pie: la mitad de
 * arriba en verde Bosque (sobre el fondo claro) y la de abajo en crema (sobre el pie verde).
 * La línea de corte (y = 62) cae a media altura de las letras.
 */
function MarcaBorde() {
  return (
    <svg className="pie__marca-borde" viewBox="0 0 520 132" aria-hidden focusable={false}>
      <defs>
        <clipPath id="pie-marca-arriba">
          <rect x="-20" y="-40" width="560" height="102" />
        </clipPath>
        <clipPath id="pie-marca-abajo">
          <rect x="-20" y="62" width="560" height="110" />
        </clipPath>
      </defs>
      <text x="260" y="104" textAnchor="middle" className="pie__marca-arriba" clipPath="url(#pie-marca-arriba)">
        Akampar
      </text>
      <text x="260" y="104" textAnchor="middle" className="pie__marca-abajo" clipPath="url(#pie-marca-abajo)">
        Akampar
      </text>
    </svg>
  )
}

/** Pie de marca (web): «Akampar» partido sobre el borde, acciones y enlaces sobre verde Bosque. */
export function AppFooter() {
  return (
    <footer className="pie">
      <MarcaBorde />

      <div className="contenedor pie__rejilla">
        <div className="pie__acciones">
          <Link to="/buscar" className="pie__cta pie__cta--brote">
            Explorar equipo{' '}
            <span className="pie__cta-icono">
              <IconArrowRight />
            </span>
          </Link>
          <Link to="/publicar" className="pie__cta pie__cta--oscuro">
            Vender mi equipo{' '}
            <span className="pie__cta-icono">
              <IconPlus />
            </span>
          </Link>
        </div>

        <div className="pie__contacto">
          <h2>Contacto</h2>
          <p>
            Medellín, Colombia · <a href={`mailto:${CORREO}`}>{CORREO}</a>
          </p>
          <ul className="pie__redes" aria-label="Redes sociales (próximamente)">
            {REDES.map((r) => (
              <li key={r}>
                {r} <span aria-hidden>↗</span>
              </li>
            ))}
          </ul>
        </div>

        <nav className="pie__accesos" aria-labelledby="pie-accesos-titulo">
          <h2 id="pie-accesos-titulo">Accesos rápidos</h2>
          <ul>
            {ACCESOS.map((a) => (
              <li key={a.to}>
                <Link to={a.to}>{a.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="contenedor pie__base">
        <p>© 2026 Akampar · Hecho en Colombia</p>
        <ul aria-label="Legal">
          {LEGAL.map((l) => (
            <li key={l.label}>
              <EnlaceExterno href={l.href}>{l.label}</EnlaceExterno>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  )
}
