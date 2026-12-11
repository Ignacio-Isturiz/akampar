import { Animado } from './Animado'
import { useState } from 'react'
import { useCarga } from '../hooks/useCarga'
import { ACCIONES, miActividad } from '../lib/publicaciones'

const fecha = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

/** Historial de lo que la persona hizo con sus publicaciones. */
export function ActividadPropia() {
  const [pagina, setPagina] = useState(1)
  const { datos, cargando, fallo, reintentar } = useCarga(() => miActividad(pagina), `actividad|${pagina}`)

  if (cargando) return <p><output><Animado>Cargando tu actividad…</Animado></output></p>
  if (fallo || !datos) {
    return (
      <div className="listado-aviso" role="alert">
        <p>No pudimos cargar tu actividad.</p>
        <button type="button" className="btn btn--contorno" onClick={reintentar}>
          Reintentar
        </button>
      </div>
    )
  }
  if (datos.total === 0) return <p className="perfil__vacio">Aquí aparecerá lo que hagas con tus publicaciones.</p>

  const paginas = Math.ceil(datos.total / datos.porPagina)
  return (
    <>
      <ul className="actividad">
        {datos.items.map((i) => (
          <li key={i.id}>
            <span>
              {ACCIONES[i.accion] ?? i.accion} «{i.titulo}»
            </span>
            <time dateTime={i.creadaEn}>{fecha.format(new Date(i.creadaEn))}</time>
          </li>
        ))}
      </ul>
      {paginas > 1 && (
        <div className="actividad__paginas">
          <button type="button" className="btn btn--contorno" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>
            Anterior
          </button>
          <span>
            {pagina} de {paginas}
          </span>
          <button type="button" className="btn btn--contorno" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>
            Siguiente
          </button>
        </div>
      )}
    </>
  )
}
