import { Estado } from '../../components/Estado'
import { useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { IconArrowLeft } from '../../components/Icons'
import { formatoPrecio } from '../../data/mock'
import { COMPRAS, VENTAS, type Operacion } from '../../data/perfil'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useSesion } from '../../lib/sesion'
import { IrAIngresar } from '../cuenta/MiCuenta'

type Vista = 'compras' | 'ventas'

const VISTAS: { id: Vista; label: string; items: Operacion[]; vacio: string; ir: string; boton: string; foto: 'binoculares' | 'camara' }[] = [
  { id: 'compras', label: 'Compras', items: COMPRAS, vacio: 'Aún no has comprado nada. Explora el equipo de tu zona.', ir: '/buscar', boton: 'Explorar la tienda', foto: 'binoculares' as const },
  { id: 'ventas', label: 'Ventas', items: VENTAS, vacio: 'Aún no has vendido nada. Publica tu primer equipo.', ir: '/publicar', boton: 'Vender un artículo', foto: 'camara' as const },
]

function Fila({ o }: Readonly<{ o: Operacion }>) {
  return (
    <li className="operacion">
      <Link to={`/publicacion/${o.publicacion}`} className="operacion__foto producto__foto--verde" aria-label={`Ver ${o.titulo}`} />
      <div className="operacion__datos">
        <h3>{o.titulo}</h3>
        <p className="operacion__precio">{formatoPrecio(o.precio)}</p>
        <span className={`estado estado--${o.tono}`}>{o.estado}</span>
        {o.detalle && <small>{o.detalle}</small>}
        {o.accion && (
          <Link to="/chat" className="btn operacion__accion">
            {o.accion}
          </Link>
        )}
        {o.fecha && <small>{o.fecha}</small>}
      </div>
    </li>
  )
}

/** Mis operaciones: compras y ventas con su estado y la acción pendiente de cada una. */
export function Operaciones() {
  useDocumentTitle('Mis operaciones · Akampar')
  const { usuario } = useSesion()
  const [vista, setVista] = useState<Vista>('compras')
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  if (!usuario) return <IrAIngresar />

  const actual = VISTAS.find((v) => v.id === vista) ?? VISTAS[0]

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = VISTAS.findIndex((v) => v.id === vista)
    const sig = (i + 1) % VISTAS.length
    setVista(VISTAS[sig].id)
    tabs.current[sig]?.focus()
  }

  return (
    <section className="contenedor operaciones" aria-labelledby="operaciones-titulo">
      <header className="operaciones__cabeza">
        <Link to="/perfil" className="detalle__atras" aria-label="Volver a mi perfil">
          <IconArrowLeft />
        </Link>
        <h1 id="operaciones-titulo">Mis operaciones</h1>
      </header>

      <div className="operaciones__pestanas" role="tablist" tabIndex={-1} aria-label="Tipo de operación" onKeyDown={onKeyDown}>
        {VISTAS.map((v, i) => (
          <button
            key={v.id}
            ref={(el) => {
              tabs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`op-${v.id}`}
            aria-selected={vista === v.id}
            aria-controls="panel-operaciones"
            tabIndex={vista === v.id ? 0 : -1}
            onClick={() => setVista(v.id)}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div id="panel-operaciones" role="tabpanel" aria-labelledby={`op-${vista}`} key={vista}>
        {actual.items.length ? (
          <ul className="operaciones__lista">
            {actual.items.map((o) => (
              <Fila key={o.id} o={o} />
            ))}
          </ul>
        ) : (
          <Estado compacto foto={actual.foto} titulo={actual.vacio}>
            <Link to={actual.ir} className="btn">
              {actual.boton}
            </Link>
          </Estado>
        )}
      </div>
    </section>
  )
}
