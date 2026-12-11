import { Estado } from '../components/Estado'
import { Falla } from '../components/Falla'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ActivarAvisos } from '../components/ActivarAvisos'
import { EsqueletoPagina } from '../components/Esqueletos'
import { IconArrowLeft, IconBell, IconCheck, IconClose, IconInfo, IconShield, IconTag, IconUser } from '../components/Icons'
import { useCarga } from '../hooks/useCarga'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { mantenerAlDia } from '../lib/actualizacion'
import { alLlegarAviso, cuandoFue, eliminarAviso, GRUPOS, grupoDe, listarAvisos, marcarLeidas, type Aviso, type PaginaAvisos, type TipoAviso } from '../lib/avisos'
import { useSesion } from '../lib/sesion'
import { IrAIngresar } from './cuenta/MiCuenta'

const ICONOS: Record<TipoAviso, typeof IconBell> = {
  aprobada: IconCheck,
  rechazada: IconInfo,
  moderacion: IconShield,
  reporte: IconTag,
  cuenta: IconUser,
  oferta: IconTag,
}

/** Notificaciones: revisión de publicaciones, avisos del equipo y de la cuenta, agrupadas por fecha. */
export function Notificaciones() {
  useDocumentTitle('Notificaciones · Akampar')
  const navigate = useNavigate()
  const { usuario } = useSesion()
  const { datos, cargando, fallo, reintentar } = useCarga(
    () => (usuario ? listarAvisos() : Promise.resolve({ items: [], total: 0, sinLeer: 0 })),
    `avisos|${usuario?.id ?? ''}`,
  )
  // Marcadas en esta visita: se pintan como leídas sin volver a pedir la lista.
  const [leidas, setLeidas] = useState<Set<string>>(new Set())

  // Borradas en esta visita: salen de la lista al tocar la X, sin esperar al servidor.
  const [borradas, setBorradas] = useState<Set<string>>(new Set())
  const [error, setError] = useState('')

  // Lo que llega después se refresca por detrás: la lista no vuelve al esqueleto ni pierde el scroll.
  const [frescos, setFrescos] = useState<PaginaAvisos | null>(null)
  const refrescar = useCallback(() => void listarAvisos().then(setFrescos, () => {}), [])

  useEffect(() => {
    const dejar = [mantenerAlDia(refrescar), alLlegarAviso(refrescar)]
    return () => dejar.forEach((soltar) => soltar())
  }, [refrescar])

  if (!usuario) return <IrAIngresar />
  if (cargando) return <EsqueletoPagina />

  const pagina = frescos ?? datos
  const sinCargar = fallo && !pagina
  const recibidos = pagina?.items ?? []
  const avisos = recibidos.filter((n) => !borradas.has(n.id))
  const esNueva = (n: Aviso) => !n.leida && !leidas.has(n.id)
  // El total del servidor incluye las que no caben en la lista.
  const yaNoCuentan = recibidos.filter((n) => !n.leida && (leidas.has(n.id) || borradas.has(n.id))).length
  const sinLeer = Math.max(0, (pagina?.sinLeer ?? 0) - yaNoCuentan)

  /** Sin `ids` marca todas, también las que no caben en la lista. */
  const marcar = (ids?: string[]) => {
    setLeidas((s) => new Set([...s, ...(ids ?? avisos.map((n) => n.id))]))
    // Sin conexión se verá como nueva la próxima vez: no hace falta interrumpir.
    marcarLeidas(ids).then(refrescar, () => {})
  }
  const eliminar = (id: string) => {
    setError('')
    setBorradas((s) => new Set([...s, id]))
    eliminarAviso(id).then(refrescar, () => {
      // No se borró: vuelve a la lista y se dice, para que no reaparezca por sorpresa después.
      setBorradas((s) => new Set([...s].filter((otra) => otra !== id)))
      setError('No pudimos eliminar la notificación. Inténtalo de nuevo.')
    })
  }
  const abrir = (n: Aviso) => {
    if (esNueva(n)) marcar([n.id])
    if (n.destino) void navigate(n.destino)
  }

  return (
    <section className="contenedor notificaciones" aria-labelledby="notif-titulo">
      <header className="notificaciones__cabeza">
        <Link to="/perfil" className="notificaciones__atras" aria-label="Volver al perfil">
          <IconArrowLeft />
        </Link>
        <div>
          <h1 id="notif-titulo">Notificaciones</h1>
          {!sinCargar && <p aria-live="polite">{sinLeer ? `${sinLeer} sin leer` : 'Estás al día'}</p>}
        </div>
        {sinLeer > 0 && (
          <button type="button" className="notificaciones__todas" onClick={() => marcar()}>
            <IconCheck /> Marcar todas
          </button>
        )}
      </header>

      <ActivarAvisos />

      {error && (
        <p className="notificaciones__error" role="alert">
          {error}
        </p>
      )}

      {sinCargar && (
        <Falla titulo="No pudimos cargar tus notificaciones" onReintentar={reintentar} />
      )}
      {!sinCargar && avisos.length === 0 && (
        <Estado foto="dormida" titulo="Sin notificaciones" texto="Aquí verás lo que pase con tus publicaciones y tu cuenta.">
          <Link to="/buscar" className="btn">
            Explorar la tienda
          </Link>
        </Estado>
      )}
      {GRUPOS.map((g) => {
        const items = avisos.filter((n) => grupoDe(n.creadaEn) === g)
        if (!items.length) return null
        return (
          <div key={g} className="notificaciones__grupo">
            <h2>{g}</h2>
            <ul>
              {items.map((n) => {
                const Icono = ICONOS[n.tipo] ?? IconBell
                const nueva = esNueva(n)
                return (
                  <li key={n.id} className="notif-fila">
                    <button type="button" className={nueva ? 'notif notif--nueva' : 'notif'} onClick={() => abrir(n)}>
                      <span className={`notif__icono notif__icono--${n.tipo}`}>
                        <Icono />
                      </span>
                      <span className="notif__cuerpo">
                        <strong>{n.titulo}</strong>
                        <span>{n.texto}</span>
                      </span>
                      <time className="notif__cuando" dateTime={n.creadaEn}>
                        {cuandoFue(n.creadaEn)}
                      </time>
                      {nueva && <span className="notif__punto">
                          <span className="sr-only">Sin leer</span>
                        </span>}
                    </button>
                    <button type="button" className="notif__eliminar" aria-label={`Eliminar notificación: ${n.titulo}`} onClick={() => eliminar(n.id)}>
                      <IconClose />
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </section>
  )
}
