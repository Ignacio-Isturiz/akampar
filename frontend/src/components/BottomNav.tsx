import { NavLink } from 'react-router'
import { useChatsSinLeer } from '../hooks/useChatsSinLeer'
import { IconBag, IconHeart, IconHome, IconMessage, IconPlus, IconUserLine } from './Icons'

const ITEMS = [
  { to: '/', label: 'Inicio', Icono: IconHome, end: true },
  { to: '/buscar', label: 'Tienda', Icono: IconBag },
  { to: '/chat', label: 'Chat', Icono: IconMessage, punto: true },
  { to: '/favoritos', label: 'Favoritos', Icono: IconHeart },
  { to: '/perfil', label: 'Perfil', Icono: IconUserLine },
]

/** Barra inferior flotante de vidrio (solo móvil). El activo se expande con su nombre. */
export function BottomNav() {
  const nuevos = useChatsSinLeer()
  return (
    <nav className="barra-inferior" aria-label="Principal">
      <ul className="barra-inferior__pildora">
        {ITEMS.map(({ to, label, Icono, end, punto }) => (
          <li key={to}>
            <NavLink to={to} end={end} className="barra-inferior__item">
              <span className="barra-inferior__icono">
                <Icono />
                {punto && nuevos > 0 && (
                  <>
                    <span className="punto" aria-hidden />
                    <span className="sr-only">, tienes mensajes nuevos</span>
                  </>
                )}
              </span>
              <span className="barra-inferior__texto">{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
      <NavLink to="/publicar" className="barra-inferior__mas" aria-label="Publicar un producto">
        <IconPlus />
      </NavLink>
    </nav>
  )
}
