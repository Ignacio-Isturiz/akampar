import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AvisoSancion } from './AvisoSancion'
import { cambiarSituacion, eliminarPublicacion, mensajeDeError, type Mia } from '../lib/publicaciones'
import { IconTrash } from './Icons'
import { ListingCard } from './ListingCard'

const ETIQUETA: Record<Mia['situacion'], string> = {
  revision: 'En revisión',
  activa: 'Publicada',
  pausada: 'En pausa',
  vendida: 'Vendida',
  oculta: 'Oculta por Akampar',
  rechazada: 'Rechazada',
}

/** Lo que el equipo bloqueó: se explica por qué y solo se puede eliminar. */
const SANCIONES = {
  oculta: {
    pregunta: '¿Por qué se ocultó?',
    titulo: 'Ocultamos esta publicación',
    texto: (titulo: string) => `El equipo de Akampar ocultó «${titulo}». Ya nadie la ve y no puedes editarla ni reactivarla.`,
  },
  rechazada: {
    pregunta: '¿Por qué se rechazó?',
    titulo: 'Rechazamos esta publicación',
    texto: (titulo: string) => `El equipo de Akampar rechazó «${titulo}». No se publicará y no se puede corregir ni reenviar.`,
  },
}
const sancionDe = (p: Mia) => (p.situacion === 'oculta' || p.situacion === 'rechazada' ? SANCIONES[p.situacion] : null)

/** Mis publicaciones con sus acciones: editar, pausar, reactivar, marcar vendida y eliminar. */
export function MisPublicaciones({ filas, alCambiar }: Readonly<{ filas: Mia[]; alCambiar: () => void }>) {
  const [ocupada, setOcupada] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [explicar, setExplicar] = useState<Mia | null>(null)
  const navigate = useNavigate()

  const ejecutar = async (id: string, accion: () => Promise<void>) => {
    setOcupada(id)
    setError('')
    try {
      await accion()
      setConfirmar(null)
      alCambiar()
    } catch (error_) {
      setError(mensajeDeError(error_))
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
      <ul className="perfil__lista perfil__lista--mias">
        {filas.map((p) => {
          const sancion = sancionDe(p)
          // Solo lo visible tiene página pública: al tocar lo demás se explica o se abre para editar.
          const alTocar = sancion ? () => setExplicar(p) : () => void navigate(`/publicacion/${p.id}/editar`)
          const sinPagina = sancion !== null || p.situacion === 'revision'
          return (
            <li key={p.id}>
              {sinPagina ? (
                <div
                  onClickCapture={(e) => {
                    e.preventDefault()
                    alTocar()
                  }}
                >
                  <ListingCard p={p} sinFavorito />
                </div>
              ) : (
                <ListingCard p={p} />
              )}
              <span className={`perfil__situacion perfil__situacion--${p.situacion}`}>{ETIQUETA[p.situacion]}</span>
              {p.situacion === 'revision' && <p className="perfil__nota">Nadie la ve hasta que la aprobemos.</p>}
              {/* Publicada antes de pedir el punto en el mapa: sin él no muestra su zona ni la distancia. */}
              {!p.zona && (p.situacion === 'activa' || p.situacion === 'pausada') && (
                <Link to={`/publicacion/${p.id}/editar/precio`} className="perfil__nota perfil__ubicar">
                  Completa la ubicación de tu artículo
                </Link>
              )}
              {sancion && (
                <button type="button" className="reportar-enlace perfil__por-que" onClick={() => setExplicar(p)}>
                  {sancion.pregunta}
                </button>
              )}
              {confirmar === p.id ? (
                <fieldset className="perfil__gestion" aria-label="Confirmar eliminación">
                  <button type="button" className="btn btn--fogata" disabled={ocupada === p.id} onClick={() => void ejecutar(p.id, () => eliminarPublicacion(p.id))}>
                    Sí, eliminar
                  </button>
                  <button type="button" className="btn btn--contorno" onClick={() => setConfirmar(null)}>
                    Cancelar
                  </button>
                </fieldset>
              ) : (
                <Gestion p={p} ocupada={ocupada === p.id} ejecutar={ejecutar} alEliminar={() => setConfirmar(p.id)} />
              )}
            </li>
          )
        })}
      </ul>
      {explicar && (
        <AvisoSancion
          titulo={sancionDe(explicar)!.titulo}
          texto={sancionDe(explicar)!.texto(explicar.titulo)}
          motivo={explicar.motivoOcultacion ?? null}
          alCerrar={() => setExplicar(null)}
        />
      )}
    </>
  )
}

type PropsGestion = {
  p: Mia
  ocupada: boolean
  ejecutar: (id: string, accion: () => Promise<void>) => Promise<void>
  alEliminar: () => void
}

/**
 * Fila de acciones. En revisión solo se puede editar (pausar o vender es para lo ya aprobado);
 * lo vendido o sancionado solo se puede eliminar. La basura nunca queda sola en su renglón.
 */
function Gestion({ p, ocupada, ejecutar, alEliminar }: Readonly<PropsGestion>) {
  const cambiar = (situacion: 'activa' | 'pausada' | 'vendida') => void ejecutar(p.id, () => cambiarSituacion(p.id, situacion))
  const editable = !sancionDe(p) && p.situacion !== 'vendida'
  const aprobada = editable && p.situacion !== 'revision'
  return (
    <div className="perfil__gestion">
      {editable && (
        <Link to={`/publicacion/${p.id}/editar`} className="btn" aria-label={`Editar «${p.titulo}»`}>
          Editar
        </Link>
      )}
      {aprobada && (
        <button type="button" className="btn btn--contorno" disabled={ocupada} onClick={() => cambiar(p.situacion === 'activa' ? 'pausada' : 'activa')}>
          {p.situacion === 'activa' ? 'Pausar' : 'Reactivar'}
        </button>
      )}
      <div className="perfil__cierre">
        {aprobada && (
          <button type="button" className="btn btn--contorno" disabled={ocupada} onClick={() => cambiar('vendida')}>
            Marcar vendida
          </button>
        )}
        <button type="button" className="btn btn--contorno perfil__eliminar" aria-label="Eliminar publicación" title="Eliminar publicación" disabled={ocupada} onClick={alEliminar}>
          <IconTrash />
        </button>
      </div>
    </div>
  )
}
