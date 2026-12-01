import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { IconArrowLeft, IconBell, IconCheck, IconHeart, IconMessage, IconShield, IconTag, IconTruck } from '../components/Icons'
import { GRUPOS, NOTIFICACIONES, type TipoNotificacion } from '../data/notificaciones'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useSesion } from '../lib/sesion'
import { IrAIngresar } from './cuenta/MiCuenta'

const ICONOS: Record<TipoNotificacion, typeof IconBell> = {
  mensaje: IconMessage,
  oferta: IconTag,
  favorito: IconHeart,
  venta: IconTruck,
  sistema: IconShield,
}

/** Notificaciones: mensajes, ofertas, favoritos y ventas, agrupadas por fecha. */
export function Notificaciones() {
  useDocumentTitle('Notificaciones · Akampar')
  const navigate = useNavigate()
  const { usuario } = useSesion()
  const [leidas, setLeidas] = useState<Set<string>>(() => new Set(NOTIFICACIONES.filter((n) => n.leida).map((n) => n.id)))

  if (!usuario) return <IrAIngresar />

  const sinLeer = NOTIFICACIONES.filter((n) => !leidas.has(n.id)).length
  const marcarTodas = () => setLeidas(new Set(NOTIFICACIONES.map((n) => n.id)))
  const abrir = (id: string, destino: string) => {
    setLeidas((s) => new Set(s).add(id))
    navigate(destino)
  }

  return (
    <section className="contenedor notificaciones" aria-labelledby="notif-titulo">
      <header className="notificaciones__cabeza">
        <Link to="/perfil" className="notificaciones__atras" aria-label="Volver al perfil">
          <IconArrowLeft />
        </Link>
        <div>
          <h1 id="notif-titulo">Notificaciones</h1>
          <p aria-live="polite">{sinLeer ? `${sinLeer} sin leer` : 'Estás al día'}</p>
        </div>
        {sinLeer > 0 && (
          <button type="button" className="notificaciones__todas" onClick={marcarTodas}>
            <IconCheck /> Marcar todas
          </button>
        )}
      </header>

      {NOTIFICACIONES.length ? (
        GRUPOS.map((g) => {
          const items = NOTIFICACIONES.filter((n) => n.grupo === g)
          if (!items.length) return null
          return (
            <div key={g} className="notificaciones__grupo">
              <h2>{g}</h2>
              <ul>
                {items.map((n) => {
                  const Icono = ICONOS[n.tipo]
                  const nueva = !leidas.has(n.id)
                  return (
                    <li key={n.id}>
                      <button type="button" className={nueva ? 'notif notif--nueva' : 'notif'} onClick={() => abrir(n.id, n.destino)}>
                        <span className={`notif__icono notif__icono--${n.tipo}`}>
                          <Icono />
                        </span>
                        <span className="notif__cuerpo">
                          <strong>{n.titulo}</strong>
                          <span>{n.texto}</span>
                        </span>
                        <time className="notif__cuando">{n.cuando}</time>
                        {nueva && <span className="notif__punto" role="img" aria-label="Sin leer" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })
      ) : (
        <div className="notificaciones__vacio">
          <span aria-hidden>
            <IconBell />
          </span>
          <h2>Sin notificaciones</h2>
          <p>Aquí verás mensajes, ofertas y novedades de tus favoritos.</p>
        </div>
      )}
    </section>
  )
}
