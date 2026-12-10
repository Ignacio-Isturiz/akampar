import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { Avatar } from '../components/Avatar'
import { EsqueletoPagina } from '../components/Esqueletos'
import { IconArrowLeft, IconFlag } from '../components/Icons'
import { Imagen } from '../components/Imagen'
import { ListingCard } from '../components/ListingCard'
import { Reportar } from '../components/Reportar'
import { Estrellas } from '../components/resenas/Estrellas'
import { ResenasDe } from '../components/resenas/ResenasDe'
import portada from '../assets/img/perfil-portada.webp'
import { nombreCiudad } from '../data/ciudades'
import { useCarga } from '../hooks/useCarga'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { ApiError } from '../lib/api'
import { perfilVendedor } from '../lib/publicaciones'
import { formatoEstrellas } from '../lib/resenas'
import { useSesion } from '../lib/sesion'
import { NoEncontrada } from './Pendiente'

const MES_ANO = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' })

/** Perfil público de quien vende: lo que ya se ve junto a sus publicaciones, y sus publicaciones activas. */
export function Vendedor() {
  const { id = '' } = useParams()
  const { usuario } = useSesion()
  const navigate = useNavigate()
  const { key } = useLocation()
  const { datos: v, cargando, fallo, error, reintentar } = useCarga(() => perfilVendedor(id), id)
  useDocumentTitle(v ? `${v.nombre} · Akampar` : 'Vendedor · Akampar')

  // El propio perfil público no aporta nada: se va al perfil con sus herramientas.
  if (usuario?.id === id) return <Navigate to="/perfil" replace />
  if (cargando) return <EsqueletoPagina />
  if (fallo && error instanceof ApiError && error.status === 404) return <NoEncontrada />
  if (fallo || !v) {
    return (
      <section className="contenedor listado-aviso" role="alert">
        <h1>No pudimos cargar este perfil</h1>
        <p>Revisa tu conexión e inténtalo de nuevo.</p>
        <button type="button" className="btn" onClick={reintentar}>
          Reintentar
        </button>
      </section>
    )
  }

  const total = v.publicaciones.length
  const { promedio = null, total: resenas = 0 } = v.reputacion ?? {}
  return (
    <div className="perfil">
      <div className="perfil__portada">
        <Imagen src={portada} alt="" width={1280} height={410} prioridad />
        <button type="button" className="perfil__atras" aria-label="Volver" onClick={() => (key === 'default' ? navigate('/') : navigate(-1))}>
          <IconArrowLeft />
        </button>
      </div>

      <div className="contenedor perfil__cuerpo">
        <aside className="perfil__tarjeta" aria-label={`Sobre ${v.nombre}`}>
          <span className="perfil__avatar">
            <Avatar nombre={v.nombre} foto={v.foto ?? undefined} />
          </span>
          <h1>{v.nombre}</h1>
          {v.ciudad && <p className="perfil__ciudad">{nombreCiudad(v.ciudad)}</p>}

          {promedio !== null && (
            <p className="perfil__nota">
              <Estrellas valor={promedio} />
              <b>{formatoEstrellas(promedio)}</b>
              <small>
                ({resenas} {resenas === 1 ? 'reseña' : 'reseñas'})
              </small>
            </p>
          )}

          <dl className="perfil__cifras perfil__cifras--dos">
            <div>
              <dt>Publicaciones</dt>
              <dd>{total}</dd>
            </div>
            <div>
              <dt>En Akampar desde</dt>
              <dd className="perfil__desde">{MES_ANO.format(new Date(v.desde))}</dd>
            </div>
          </dl>

          <div className="perfil__acciones">
            <Reportar objetivo={{ tipo: 'usuario', id: v.id }} className="reportar-enlace">
              <IconFlag />
              Reportar usuario
            </Reportar>
          </div>
        </aside>

        <section className="perfil__contenido" aria-labelledby="vendedor-publicaciones">
          <h2 id="vendedor-publicaciones" className="perfil__subtitulo">
            Publicaciones de {v.nombre.split(' ')[0]}
          </h2>
          {total > 0 ? (
            <div className="zona__lista favoritos__lista">
              {v.publicaciones.map((p) => (
                <ListingCard key={p.id} p={p} />
              ))}
            </div>
          ) : (
            <div className="listado-aviso">
              <h3>No tiene publicaciones activas</h3>
              <p>Cuando publique algo nuevo, lo verás aquí.</p>
              <Link to="/" className="btn btn--contorno">
                Explorar equipo
              </Link>
            </div>
          )}
          <ResenasDe usuarioId={v.id} total={resenas} />
        </section>
      </div>
    </div>
  )
}
