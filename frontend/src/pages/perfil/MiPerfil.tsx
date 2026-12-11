import { useRef, useState, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ActividadPropia } from '../../components/ActividadPropia'
import { Avatar } from '../../components/Avatar'
import { IconArrowLeft, IconCheck, IconChevronRight, IconStar } from '../../components/Icons'
import { ListingCard } from '../../components/ListingCard'
import { MisPublicaciones } from '../../components/MisPublicaciones'
import portada from '../../assets/img/perfil-portada.webp'
import { nombreCiudad } from '../../data/ciudades'
import { useCarga } from '../../hooks/useCarga'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { misPublicaciones } from '../../lib/publicaciones'
import { formatoEstrellas, miReputacion } from '../../lib/resenas'
import { useSesion } from '../../lib/sesion'
import { MiCuenta } from '../cuenta/MiCuenta'
import { Imagen } from '../../components/Imagen'

type Pestana = 'publicaciones' | 'vendidos' | 'actividad'

/** Mi perfil: portada, tarjeta con estadísticas y pestañas. De las reseñas solo se ve el promedio. */
export function MiPerfil() {
  useDocumentTitle('Mi perfil · Akampar')
  const { usuario } = useSesion()
  const navigate = useNavigate()
  const { key } = useLocation()
  const [pestana, setPestana] = useState<Pestana>('publicaciones')
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const { datos, cargando, fallo, reintentar } = useCarga(
    () => (usuario ? misPublicaciones() : Promise.resolve([])),
    `mias|${usuario?.id ?? ''}`,
  )

  const { datos: reputacion } = useCarga(
    () => (usuario ? miReputacion() : Promise.resolve(null)),
    `reputacion|${usuario?.id ?? ''}`,
  )

  // Sin sesión: invitación a ingresar o crear cuenta.
  if (!usuario) return <MiCuenta />

  const mias = datos ?? []
  const vendidas = mias.filter((p) => p.situacion === 'vendida')
  const publicadas = mias.filter((p) => p.situacion !== 'vendida')
  const ciudad = nombreCiudad(usuario.ciudad)
  const TABS: { id: Pestana; label: string; total?: number }[] = [
    { id: 'publicaciones', label: 'Publicaciones', total: publicadas.length },
    { id: 'vendidos', label: 'Vendidos', total: vendidas.length },
    { id: 'actividad', label: 'Actividad' },
  ]

  const onKeyDown = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return
    const i = TABS.findIndex((t) => t.id === pestana)
    const sig = (i + (ev.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length
    setPestana(TABS[sig].id)
    tabs.current[sig]?.focus()
  }

  return (
    <div className="perfil">
      <div className="perfil__portada">
        <Imagen src={portada} alt="" width={1280} height={410} prioridad />
        <button type="button" className="perfil__atras" aria-label="Volver" onClick={() => (key === 'default' ? navigate('/') : navigate(-1))}>
          <IconArrowLeft />
        </button>
      </div>

      <div className="contenedor perfil__cuerpo">
        <aside className="perfil__tarjeta" aria-label="Tu información">
          <span className="perfil__avatar">
            <Avatar nombre={usuario.nombre} foto={usuario.foto} />
            <IconCheck className="perfil__avatar-ok" aria-label="Cuenta verificada" />
          </span>
          <h1>{usuario.nombre}</h1>
          {ciudad && <p className="perfil__ciudad">{ciudad}</p>}

          <dl className="perfil__cifras">
            <div>
              <dt>Publicadas</dt>
              {/* Lo que está en revisión, rechazado u oculto aún no cuenta como publicado. */}
              <dd>{publicadas.filter((p) => p.situacion === 'activa' || p.situacion === 'pausada').length}</dd>
            </div>
            <div>
              <dt>Ventas</dt>
              <dd>{vendidas.length}</dd>
            </div>
            <div>
              <dt>Calificación</dt>
              <dd>
                {reputacion?.promedio != null ? (
                  <>
                    <IconStar />
                    {formatoEstrellas(reputacion.promedio)}
                  </>
                ) : (
                  '—'
                )}
              </dd>
            </div>
          </dl>

          <div className="perfil__acciones">
            <Link to="/perfil/editar" className="btn perfil__editar">
              Editar perfil
            </Link>
            <Link to="/perfil/operaciones" className="btn btn--contorno">
              Operaciones
            </Link>
            <Link to="/perfil/ajustes" className="btn btn--contorno">
              Ajustes
            </Link>
          </div>
        </aside>

        <section className="perfil__contenido" aria-label="Actividad">
          <div className="perfil__pestanas" role="tablist" tabIndex={-1} aria-label="Mi actividad" onKeyDown={onKeyDown}>
            {TABS.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabs.current[i] = el
                }}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={pestana === t.id}
                aria-controls="panel-perfil"
                tabIndex={pestana === t.id ? 0 : -1}
                className="perfil__pestana"
                onClick={() => setPestana(t.id)}
              >
                {t.label}
                {t.total !== undefined && <span className="perfil__pestana-total"> · {t.total}</span>}
              </button>
            ))}
          </div>

          <div id="panel-perfil" role="tabpanel" aria-labelledby={`tab-${pestana}`} className="perfil__panel" key={pestana}>
            {pestana === 'publicaciones' && (
              <>
                {cargando && <p><output>Cargando tus publicaciones…</output></p>}
                {fallo && (
                  <div className="listado-aviso" role="alert">
                    <p>No pudimos cargar tus publicaciones.</p>
                    <button type="button" className="btn btn--contorno" onClick={reintentar}>
                      Reintentar
                    </button>
                  </div>
                )}
                {datos && publicadas.length === 0 && (
                  <div className="listado-aviso">
                    <h3>Aún no has publicado nada</h3>
                    <p>Sube las fotos de tu equipo y empieza a vender.</p>
                    <Link to="/publicar" className="btn">
                      Vender un artículo
                    </Link>
                  </div>
                )}
                {publicadas.length > 0 && <MisPublicaciones filas={publicadas} alCambiar={reintentar} />}
              </>
            )}

            {pestana === 'vendidos' && (
              <>
                {datos && vendidas.length === 0 && <p className="perfil__vacio">Aquí aparecerá lo que marques como vendido.</p>}
                <ul className="perfil__lista perfil__lista--vendidos">
                  {vendidas.map((p) => (
                    <li key={p.id}>
                      <ListingCard p={p} />
                      <span className="perfil__vendido">Vendido</span>
                    </li>
                  ))}
                </ul>
                <Link to="/perfil/operaciones" className="perfil__ver-mas">
                  Ver todas mis operaciones <IconChevronRight />
                </Link>
              </>
            )}

            {pestana === 'actividad' && <ActividadPropia />}
          </div>
        </section>
      </div>
    </div>
  )
}
