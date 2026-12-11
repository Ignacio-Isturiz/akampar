/** Las tres cifras del encabezado: cada una abre la lista de lo que cuenta. */
import { useState } from 'react'
import * as api from '../lib/catalogo'
import { Consulta } from './Base'
import { IconoCuadros, IconoMas, IconoPausa, IconoRamas } from './Iconos'

const CIFRAS = [
  { grupo: 'categorias', nombre: 'Categorías', icono: <IconoCuadros />, vacio: 'Aún no hay categorías.' },
  { grupo: 'subcategorias', nombre: 'Subcategorías', icono: <IconoRamas />, vacio: 'Aún no hay subcategorías.' },
  { grupo: 'inactivas', nombre: 'Inactivas', icono: <IconoPausa />, vacio: 'Todo está activo.' },
] as const

type Props = { arbol: api.Categoria[]; onNueva: () => void; onAbrir: (r: api.Renglon) => void }

export function Cifras({ arbol, onNueva, onAbrir }: Readonly<Props>) {
  const [abierta, setAbierta] = useState<(typeof CIFRAS)[number] | null>(null)
  const total = api.resumen(arbol)
  return (
    <div className="cifras">
      <ul className="cifras__lista">
        {CIFRAS.map((c) => (
          <li key={c.grupo}>
            <button type="button" className="tarjeta cifra" aria-haspopup="dialog" onClick={() => setAbierta(c)}>
              <span className="cifra__icono">{c.icono}</span>
              <strong className="cifra__valor">{total[c.grupo]}</strong>
              <span className="cifra__nombre">{c.nombre}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="cifras__nueva" aria-label="Nueva categoría" title="Nueva categoría" onClick={onNueva}>
        <IconoMas />
      </button>
      {abierta && (
        <Consulta titulo={abierta.nombre} onCerrar={() => setAbierta(null)}>
          <Renglones
            renglones={api.listado(arbol, abierta.grupo)}
            vacio={abierta.vacio}
            onAbrir={(r) => {
              setAbierta(null)
              onAbrir(r)
            }}
          />
        </Consulta>
      )}
    </div>
  )
}

type RenglonesProps = { renglones: api.Renglon[]; vacio: string; onAbrir: (r: api.Renglon) => void }

function Renglones({ renglones, vacio, onAbrir }: Readonly<RenglonesProps>) {
  if (!renglones.length) return <p className="vacio">{vacio}</p>
  return (
    <>
      <p className="nota">Toca una para verla y cambiarla.</p>
      <ul className="renglones">
        {renglones.map((r) => (
          <li key={r.id}>
            <button type="button" className="renglon" onClick={() => onAbrir(r)}>
              <span>
                <strong>{r.nombre}</strong>
                <span className="nota">{r.detalle}</span>
              </span>
              <span className={r.activa ? 'marca' : 'marca marca--alerta'}>{r.activa ? 'Activa' : 'Inactiva'}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
