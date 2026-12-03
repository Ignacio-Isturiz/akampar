import { useRef, useState, type KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { IconArrowLeft, IconCheck, IconChevronRight, IconStar, IconUser } from '../../components/Icons'
import { ListingCard } from '../../components/ListingCard'
import portada from '../../assets/img/perfil-portada.webp'
import { nombreCiudad } from '../../data/ciudades'
import { ESTADISTICAS, PUBLICADAS, RESENAS, VENDIDAS } from '../../data/perfil'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useSesion } from '../../lib/sesion'
import { MiCuenta } from '../cuenta/MiCuenta'
import { Imagen } from '../../components/Imagen'

type Pestana = 'publicaciones' | 'vendidos' | 'resenas'

const coma = (n: number) => String(n).replace('.', ',')

/** Mi perfil: portada, tarjeta con estadísticas y pestañas con mis publicaciones, ventas y reseñas. */
export function MiPerfil() {
  useDocumentTitle('Mi perfil · Akampar')
  const { usuario } = useSesion()
  const navigate = useNavigate()
  const [pestana, setPestana] = useState<Pestana>('publicaciones')
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  // Sin sesión: invitación a ingresar o crear cuenta.
  if (!usuario) return <MiCuenta />

  const e = ESTADISTICAS
  const ciudad = nombreCiudad(usuario.ciudad)
  const TABS: { id: Pestana; label: string; total: number }[] = [
    { id: 'publicaciones', label: 'Publicaciones', total: PUBLICADAS.length },
    { id: 'vendidos', label: 'Vendidos', total: e.ventas },
    { id: 'resenas', label: 'Reseñas', total: e.resenas },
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
        <button type="button" className="perfil__atras" aria-label="Volver" onClick={() => navigate(-1)}>
          <IconArrowLeft />
        </button>
      </div>

      <div className="contenedor perfil__cuerpo">
        <aside className="perfil__tarjeta" aria-label="Tu información">
          <span className="perfil__avatar">
            <IconUser />
            <IconCheck className="perfil__avatar-ok" aria-label="Cuenta verificada" />
          </span>
          <h1>{usuario.nombre}</h1>
          {ciudad && <p className="perfil__ciudad">{ciudad}</p>}

          <dl className="perfil__cifras">
            <div>
              <dt>{e.resenas} reseñas</dt>
              <dd>
                <IconStar /> {coma(e.calificacion)}
              </dd>
            </div>
            <div>
              <dt>Ventas</dt>
              <dd>{e.ventas}</dd>
            </div>
            <div>
              <dt>Compras</dt>
              <dd>{e.compras}</dd>
            </div>
          </dl>


          <div className="perfil__acciones">
            <Link to="/perfil/operaciones" className="btn">
              Operaciones
            </Link>
            <Link to="/perfil/ajustes" className="btn btn--contorno">
              Ajustes
            </Link>
          </div>
        </aside>

        <section className="perfil__contenido" aria-label="Actividad">
          <div className="perfil__pestanas" role="tablist" aria-label="Mi actividad" onKeyDown={onKeyDown}>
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
                <span className="perfil__pestana-total"> · {t.total}</span>
              </button>
            ))}
          </div>

          <div id="panel-perfil" role="tabpanel" aria-labelledby={`tab-${pestana}`} className="perfil__panel" key={pestana}>
            {pestana === 'publicaciones' && (
              <ul className="perfil__lista">
                {PUBLICADAS.map((p) => (
                  <li key={p.id}>
                    <ListingCard p={p} />
                  </li>
                ))}
              </ul>
            )}

            {pestana === 'vendidos' && (
              <>
                <ul className="perfil__lista perfil__lista--vendidos">
                  {VENDIDAS.map((p) => (
                    <li key={p.id}>
                      <ListingCard p={p} lugar="ciudad" />
                      <span className="perfil__vendido">Vendido</span>
                    </li>
                  ))}
                </ul>
                <Link to="/perfil/operaciones" className="perfil__ver-mas">
                  Ver todas mis operaciones <IconChevronRight />
                </Link>
              </>
            )}

            {pestana === 'resenas' && (
              <ul className="resenas">
                {RESENAS.map((r) => (
                  <li key={r.id} className="resena">
                    <div className="resena__cabeza">
                      <b>{r.autor}</b>
                      <span className="resena__estrellas" role="img" aria-label={`${r.calificacion} de 5 estrellas`}>
                        {Array.from({ length: 5 }, (_, i) => (
                          <IconStar key={i} className={i < r.calificacion ? 'activa' : ''} />
                        ))}
                      </span>
                    </div>
                    <p>{r.texto}</p>
                    <small>
                      {r.producto} · {r.fecha}
                    </small>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
