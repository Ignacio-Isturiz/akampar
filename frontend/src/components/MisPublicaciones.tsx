import { useState } from 'react'
import { Link } from 'react-router'
import { cambiarSituacion, eliminarPublicacion, mensajeDeError, type Mia } from '../lib/publicaciones'
import { ListingCard } from './ListingCard'

const ETIQUETA: Record<Mia['situacion'], string> = {
  activa: 'Publicada',
  pausada: 'En pausa',
  vendida: 'Vendida',
  oculta: 'Oculta por Akampar',
}

/** Mis publicaciones con sus acciones: editar, pausar, reactivar, marcar vendida y eliminar. */
export function MisPublicaciones({ filas, alCambiar }: { filas: Mia[]; alCambiar: () => void }) {
  const [ocupada, setOcupada] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState<string | null>(null)
  const [error, setError] = useState('')

  const ejecutar = async (id: string, accion: () => Promise<void>) => {
    setOcupada(id)
    setError('')
    try {
      await accion()
      setConfirmar(null)
      alCambiar()
    } catch (fallo) {
      setError(mensajeDeError(fallo))
    } finally {
      setOcupada(null)
    }
  }

  return (
    <>
      {error && (
        <p className="publicar__error" role="alert">
          {error}
        </p>
      )}
      <ul className="perfil__lista">
        {filas.map((p) => (
          <li key={p.id}>
            <ListingCard p={p} />
            <span className={`perfil__situacion perfil__situacion--${p.situacion}`}>{ETIQUETA[p.situacion]}</span>
            {p.situacion !== 'oculta' && p.situacion !== 'vendida' && (
              <div className="perfil__gestion">
                <Link to={`/publicacion/${p.id}/editar`} className="btn" aria-label={`Editar «${p.titulo}»`}>
                  Editar
                </Link>
                <button
                  type="button"
                  className="btn btn--contorno"
                  disabled={ocupada === p.id}
                  onClick={() => void ejecutar(p.id, () => cambiarSituacion(p.id, p.situacion === 'activa' ? 'pausada' : 'activa'))}
                >
                  {p.situacion === 'activa' ? 'Pausar' : 'Reactivar'}
                </button>
                <button type="button" className="btn btn--contorno" disabled={ocupada === p.id} onClick={() => void ejecutar(p.id, () => cambiarSituacion(p.id, 'vendida'))}>
                  Marcar vendida
                </button>
              </div>
            )}
            {confirmar === p.id ? (
              <div className="perfil__gestion" role="group" aria-label="Confirmar eliminación">
                <button type="button" className="btn btn--fogata" disabled={ocupada === p.id} onClick={() => void ejecutar(p.id, () => eliminarPublicacion(p.id))}>
                  Sí, eliminar
                </button>
                <button type="button" className="btn btn--contorno" onClick={() => setConfirmar(null)}>
                  Cancelar
                </button>
              </div>
            ) : (
              <button type="button" className="perfil__eliminar" onClick={() => setConfirmar(p.id)}>
                Eliminar publicación
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
