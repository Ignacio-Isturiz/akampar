import { useCallback, useEffect, useState } from 'react'
import { Aviso, Dialogo } from '../components/Base'
import { Encabezado } from '../components/Encabezado'
import { IconoBandera } from '../components/Iconos'
import { Paginacion } from '../components/Paginacion'
import { mensajeDe } from '../lib/api'
import { cuando, detallePublicacion, SITUACIONES, totalPaginas, type Detalle, type Pagina } from '../lib/publicaciones'
import * as api from '../lib/reportes'

const FILTROS: [api.EstadoReporte, string][] = [
  ['pendientes', 'Pendientes'],
  ['resueltos', 'Resueltos'],
  ['todos', 'Todos'],
]

function useReportes(estado: api.EstadoReporte, pagina: number) {
  const [datos, setDatos] = useState<Pagina<api.Reporte> | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let vigente = true
    api.listarReportes(estado, pagina).then(
      (respuesta) => {
        if (!vigente) return
        setDatos(respuesta)
        setError('')
      },
      (e) => vigente && setError(mensajeDe(e)),
    )
    return () => {
      vigente = false
    }
  }, [estado, pagina, version])
  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  return { datos, error, recargar }
}

export function Reportes() {
  const [estado, setEstado] = useState<api.EstadoReporte>('pendientes')
  const [pagina, setPagina] = useState(1)
  const [elegido, setElegido] = useState<api.Reporte | null>(null)
  const { datos, error, recargar } = useReportes(estado, pagina)

  return (
    <>
      <Encabezado icono={<IconoBandera />} titulo="Reportes" nota={datos ? `${datos.total} con este filtro` : 'Cargando…'} />
      <div className="filtros">
        <fieldset className="fichas" aria-label="Estado del reporte">
          {FILTROS.map(([valor, nombre]) => (
            <button
              key={valor}
              type="button"
              className="ficha"
              aria-pressed={estado === valor}
              onClick={() => {
                setEstado(valor)
                setPagina(1)
              }}
            >
              {nombre}
            </button>
          ))}
        </fieldset>
      </div>
      <Aviso>{error}</Aviso>
      {datos && <Lista items={datos.items} onElegir={setElegido} />}
      {datos && <Paginacion pagina={pagina} total={totalPaginas(datos)} onCambio={setPagina} />}
      {elegido && <Resolver reporte={elegido} onCerrar={() => setElegido(null)} onCambio={recargar} />}
    </>
  )
}

function Lista({ items, onElegir }: Readonly<{ items: api.Reporte[]; onElegir: (r: api.Reporte) => void }>) {
  if (!items.length) return <p className="tarjeta vacio">No hay reportes con ese filtro.</p>
  return (
    <ul className="tarjeta filas">
      {items.map((r) => (
        <li key={r.id}>
          <button type="button" className="fila fila--usuario" onClick={() => onElegir(r)}>
            <span className="fila__principal">
              <strong>{api.objetoDe(r)}</strong>
              <span className="nota">
                {api.MOTIVOS[r.motivo]}
                {r.publicacion ? ` · de ${r.vendedor.nombre}` : ''}
                {r.detalle ? ' · con comentario' : ''}
              </span>
            </span>
            <span className="nota fila__fecha">{cuando(r.creadoEn)}</span>
            <span className={r.resolucion ? 'marca' : 'marca marca--alerta'}>
              {r.resolucion ? api.RESOLUCIONES[r.resolucion] : 'Pendiente'}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Fotos y descripción de la publicación reportada, para decidir sin salir del reporte. */
function usePublicacion(id: string | undefined) {
  const [estado, setEstado] = useState<{ id?: string; detalle?: Detalle; fallo?: boolean }>({})
  useEffect(() => {
    if (!id) return
    let vigente = true
    detallePublicacion(id).then(
      (detalle) => vigente && setEstado({ id, detalle }),
      () => vigente && setEstado({ id, fallo: true }),
    )
    return () => {
      vigente = false
    }
  }, [id])
  return estado.id === id ? estado : {}
}

function Publicacion({ id }: Readonly<{ id: string }>) {
  const { detalle, fallo } = usePublicacion(id)
  if (fallo) return <p className="nota">No pudimos cargar las fotos de la publicación.</p>
  if (!detalle) return <p className="nota">Cargando fotos…</p>
  return (
    <div className="reporte__publicacion">
      <ul className="fotos-edicion__lista" aria-label="Fotos de la publicación">
        {detalle.fotos.map((foto, n) => (
          <li key={foto.id} className="fotos-edicion__foto">
            <a href={foto.url} target="_blank" rel="noopener noreferrer" title="Ver en tamaño completo">
              <img src={foto.url} alt={`Foto ${n + 1} de ${detalle.fotos.length}`} loading="lazy" />
            </a>
          </li>
        ))}
      </ul>
      <p className="reporte__descripcion">{detalle.descripcion}</p>
    </div>
  )
}

/** El chat de donde salió el reporte. Se pide solo al tocar el botón: cada lectura queda anotada. */
function Chat({ id }: Readonly<{ id: string }>) {
  const [mensajes, setMensajes] = useState<api.MensajeReportado[] | null>(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  const abrir = () => {
    setCargando(true)
    setError('')
    api
      .verConversacion(id)
      .then(setMensajes, (e) => setError(mensajeDe(e)))
      .finally(() => setCargando(false))
  }
  if (!mensajes) {
    return (
      <div>
        <button type="button" className="btn btn--contorno" disabled={cargando} onClick={abrir}>
          {cargando ? 'Abriendo…' : 'Ver conversación'}
        </button>
        <p className="nota">Es un chat privado: queda registrado que lo leíste.</p>
        <Aviso>{error}</Aviso>
      </div>
    )
  }
  return (
    <ol className="reporte__chat" aria-label="Conversación reportada">
      {mensajes.map((m, i) => (
        <li key={`${m.creadoEn}-${i}`}>
          <span className="nota">
            {m.autor ?? 'Akampar'} · {cuando(m.creadoEn)}
          </span>
          {m.texto}
        </li>
      ))}
    </ol>
  )
}

const TITULOS: Record<api.Reporte['tipo'], string> = {
  publicacion: 'Reporte de publicación',
  usuario: 'Reporte de usuario',
  resena: 'Reporte de reseña',
}

/** Las filas que describen lo reportado. */
function objeto(r: api.Reporte): string[][] {
  if (r.publicacion) {
    return [
      ['Publicación', `${r.publicacion.titulo} (${SITUACIONES[r.publicacion.situacion]})`],
      ['Vendedor', r.vendedor.nombre],
    ]
  }
  if (!r.resena) return [['Usuario reportado', r.vendedor.nombre]]
  return [
    ['Comentario', `${r.resena.texto ?? 'Sin comentario'}${r.resena.oculta ? ' (oculto)' : ''}`],
    ['Estrellas', `${r.resena.estrellas} de 5`],
    ['La escribió', r.vendedor.nombre],
    ['Sobre', r.resena.calificado],
  ]
}

type ResolverProps = { reporte: api.Reporte; onCerrar: () => void; onCambio: () => void }

function Resolver({ reporte: r, onCerrar, onCambio }: Readonly<ResolverProps>) {
  const acciones = api.ACCIONES[r.tipo]
  const [accion, setAccion] = useState<api.Accion>(acciones[1][0])
  const [motivo, setMotivo] = useState('')
  const resuelto = Boolean(r.resolucion)
  const guardar = async () => {
    if (resuelto) return
    await api.resolverReporte(r.id, accion, motivo)
    onCambio()
  }
  const datos = [
    ['Motivo', api.MOTIVOS[r.motivo]],
    ['Lo que escribió', r.detalle || 'Sin detalle'],
    ...objeto(r),
    ['Reportó', r.reportante?.nombre ?? 'Cuenta eliminada'],
    ['Fecha', cuando(r.creadoEn)],
  ]
  if (r.resolucion && r.resueltoEn) datos.push(['Resolución', `${api.RESOLUCIONES[r.resolucion]} · ${cuando(r.resueltoEn)}`])
  return (
    <Dialogo
      titulo={TITULOS[r.tipo]}
      accion={resuelto ? 'Listo' : 'Resolver'}
      peligro={!resuelto && accion !== 'descartar'}
      onCerrar={onCerrar}
      onGuardar={guardar}
    >
      <dl className="datos">
        {datos.map(([nombre, valor]) => (
          <div key={nombre}>
            <dt>{nombre}</dt>
            <dd className="datos__texto">{valor}</dd>
          </div>
        ))}
      </dl>
      {r.publicacion && <Publicacion id={r.publicacion.id} />}
      {r.conConversacion && <Chat id={r.id} />}
      {!resuelto && (
        <fieldset className="campo fotos-edicion">
          <legend>¿Qué hacemos?</legend>
          {acciones.map(([valor, nombre, nota]) => (
            <label key={valor} className="casilla">
              <input type="radio" name="accion" checked={accion === valor} onChange={() => setAccion(valor)} />
              <span>
                {nombre}
                <span className="nota"> · {nota}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {!resuelto && accion !== 'descartar' && (
        <label className="campo">
          {accion === 'suspender' ? 'Motivo de la suspensión' : 'Por qué se oculta'}
          <span className="nota">{r.vendedor.nombre} lo verá en la app y le llegará por correo.</span>
          <textarea required minLength={3} maxLength={300} rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </label>
      )}
    </Dialogo>
  )
}
