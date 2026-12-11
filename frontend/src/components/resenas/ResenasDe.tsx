import { Animado } from '../Animado'
import { Link, useLocation } from 'react-router'
import { useCarga } from '../../hooks/useCarga'
import { mesDe, resenasDe } from '../../lib/resenas'
import { useSesion } from '../../lib/sesion'
import { destinoSeguro } from '../../lib/validacion'
import { IconFlag } from '../Icons'
import { Reportar } from '../Reportar'
import { Estrellas } from './Estrellas'

/** Las reseñas de otra persona, sin autor. Se leen con sesión; las propias no se leen nunca. */
export function ResenasDe({ usuarioId, total }: Readonly<{ usuarioId: string; total: number }>) {
  const { usuario } = useSesion()
  const { pathname } = useLocation()
  return (
    <section className="resenas" aria-labelledby="resenas-titulo">
      <h2 id="resenas-titulo" className="perfil__subtitulo">
        Reseñas
      </h2>
      {total === 0 && <p className="perfil__vacio">Todavía no tiene reseñas.</p>}
      {total > 0 && !usuario && (
        <p className="perfil__vacio">
          <Link to={`/ingresar?volver=${encodeURIComponent(destinoSeguro(pathname))}`}>Inicia sesión</Link> para leer
          las reseñas.
        </p>
      )}
      {total > 0 && usuario && <Lista usuarioId={usuarioId} />}
    </section>
  )
}

function Lista({ usuarioId }: Readonly<{ usuarioId: string }>) {
  const { datos, fallo, reintentar } = useCarga(() => resenasDe(usuarioId), `resenas|${usuarioId}`)
  if (fallo) {
    return (
      <div className="listado-aviso" role="alert">
        <p>No pudimos cargar las reseñas.</p>
        <button type="button" className="btn btn--contorno" onClick={reintentar}>
          Reintentar
        </button>
      </div>
    )
  }
  if (!datos) return <p><output><Animado>Cargando las reseñas…</Animado></output></p>
  return (
    <ul className="resenas__lista">
      {datos.map((r) => (
        <li key={r.id}>
          <p className="resenas__arriba">
            <Estrellas valor={r.estrellas} />
            <small>{mesDe(r.mes)}</small>
          </p>
          {r.texto && (
            <>
              <p>{r.texto}</p>
              <Reportar objetivo={{ tipo: 'resena', id: r.id }} className="reportar-enlace">
                <IconFlag />
                Reportar comentario
              </Reportar>
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
