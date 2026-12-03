import { useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { BANNER_ANCHO } from '../data/banners'
import { EXPLORA_MAS, POR_TU_ZONA, UBICACION, type Publicacion } from '../data/mock'
import { BannerPromo } from './Banners'
import { IconArrowRight, IconPin } from './Icons'
import { ListingCard } from './ListingCard'

const POR_BLOQUE = 8 // 4 × 2 en web, 2 × 4 en móvil
const BLOQUES = 2 // el inicio tiene final: lo demás se ve en Buscar

type Vista = 'zona' | 'explora'

const VISTAS: Record<Vista, { label: string; items: Publicacion[]; verTodo: string }> = {
  zona: { label: 'En tu zona', items: POR_TU_ZONA, verTodo: '/buscar?cerca=1' },
  explora: { label: 'Explora más', items: EXPLORA_MAS, verTodo: '/buscar' },
}
const ORDEN: Vista[] = ['zona', 'explora']

/** Bloque de publicaciones del inicio: pestañas «En tu zona» / «Explora más», 8 + banner + 8. */
export function Listados() {
  const [vista, setVista] = useState<Vista>('zona')
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  const { items, verTodo } = VISTAS[vista]
  const bloques = Array.from({ length: BLOQUES }, (_, i) => items.slice(i * POR_BLOQUE, (i + 1) * POR_BLOQUE)).filter(
    (b) => b.length > 0,
  )

  // Pestañas accesibles: flechas izquierda/derecha
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = ORDEN.indexOf(vista)
    const sig = (i + (e.key === 'ArrowRight' ? 1 : ORDEN.length - 1)) % ORDEN.length
    setVista(ORDEN[sig])
    tabs.current[sig]?.focus()
  }

  return (
    <div className="zona">
      <div className="bloque__cabeza zona__cabeza">
        <div className="zona__titulo">
          <div className="zona__pestanas" role="tablist" aria-label="Publicaciones" onKeyDown={onKeyDown}>
            {ORDEN.map((v, i) => (
              <button
                key={v}
                ref={(el) => {
                  tabs.current[i] = el
                }}
                type="button"
                role="tab"
                id={`tab-${v}`}
                aria-selected={vista === v}
                aria-controls="panel-listados"
                tabIndex={vista === v ? 0 : -1}
                className="zona__pestana"
                onClick={() => setVista(v)}
              >
                {VISTAS[v].label}
              </button>
            ))}
          </div>
          <p>
            <IconPin />
            {vista === 'zona' ? (
              <>
                {UBICACION.zona}
                <span className="solo-web"> · a menos de {UBICACION.radioKm} km</span>
              </>
            ) : (
              'Todo Colombia · lo más reciente'
            )}
          </p>
        </div>
        <Link to={verTodo} className="ver-mas" aria-label={`Ver todo: ${VISTAS[vista].label}`}>
          <span className="solo-web" aria-hidden>
            Ver todo
          </span>
          <IconArrowRight />
        </Link>
      </div>

      <div key={vista} id="panel-listados" role="tabpanel" aria-labelledby={`tab-${vista}`}>
        {bloques.map((bloque, i) => (
          <div key={i}>
            {i > 0 && <BannerPromo banner={BANNER_ANCHO[vista]} variante="ancho" />}
            <div className="zona__lista">
              {bloque.map((p) => (
                <ListingCard key={p.id} p={p} lugar={vista === 'zona' ? 'distancia' : 'ciudad'} />
              ))}
            </div>
          </div>
        ))}

        <div className="zona__final">
          <Link to={verTodo} className="btn btn--contorno">
            {vista === 'zona' ? 'Ver todo en tu zona' : 'Ver todas las publicaciones'}
            <IconArrowRight />
          </Link>
        </div>
      </div>
    </div>
  )
}
