import { useCallback, useEffect, useState } from 'react'
import { Aviso, Dialogo } from '../components/Base'
import { Encabezado } from '../components/Encabezado'
import { IconoBandera } from '../components/Iconos'
import { Paginacion } from '../components/Paginacion'
import { mensajeDe } from '../lib/api'
import { cuando, totalPaginas, type Pagina } from '../lib/publicaciones'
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
        <div className="fichas" role="group" aria-label="Estado del reporte">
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
        </div>
      </div>
      <Aviso>{error}</Aviso>
      {datos && <Lista items={datos.items} onElegir={setElegido} />}
      {datos && <Paginacion pagina={pagina} total={totalPaginas(datos)} onCambio={setPagina} />}
      {elegido && <Resolver reporte={elegido} onCerrar={() => setElegido(null)} onCambio={recargar} />}
    </>
  )
}

function Lista({ items, onElegir }: { items: api.Reporte[]; onElegir: (r: api.Reporte) => void }) {
  if (!items.length) return <p className="tarjeta vacio">No hay reportes con ese filtro.</p>
  return (
    <ul className="tarjeta filas">
      {items.map((r) => (
        <li key={r.id}>
          <button type="button" className="fila fila--usuario" onClick={() => onElegir(r)}>
            <span className="fila__principal">
              <strong>{r.publicacion.titulo}</strong>
              <span className="nota">
                {api.MOTIVOS[r.motivo]} · de {r.vendedor.nombre}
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

const ACCIONES: [api.Accion, string, string][] = [
  ['descartar', 'Descartar', 'El reporte no procede. La publicación sigue igual.'],
  ['ocultar', 'Ocultar publicación', 'Nadie la ve; se resuelven todos sus reportes pendientes.'],
  ['suspender', 'Ocultar y suspender al vendedor', 'Además, se cierra su cuenta y sus sesiones.'],
]

type ResolverProps = { reporte: api.Reporte; onCerrar: () => void; onCambio: () => void }

function Resolver({ reporte: r, onCerrar, onCambio }: ResolverProps) {
  const [accion, setAccion] = useState<api.Accion>('ocultar')
  const [motivo, setMotivo] = useState('')
  const resuelto = Boolean(r.resolucion)
  const guardar = async () => {
    if (resuelto) return
    await api.resolverReporte(r.id, accion, accion === 'suspender' ? motivo.trim() : undefined)
    onCambio()
  }
  const datos = [
    ['Motivo', api.MOTIVOS[r.motivo]],
    ['Detalle', r.detalle || 'Sin detalle'],
    ['Publicación', `${r.publicacion.titulo} (${r.publicacion.situacion})`],
    ['Vendedor', r.vendedor.nombre],
    ['Reportó', r.reportante?.nombre ?? 'Cuenta eliminada'],
    ['Fecha', cuando(r.creadoEn)],
  ]
  if (r.resolucion && r.resueltoEn) datos.push(['Resolución', `${api.RESOLUCIONES[r.resolucion]} · ${cuando(r.resueltoEn)}`])
  return (
    <Dialogo
      titulo="Reporte"
      accion={resuelto ? 'Listo' : 'Resolver'}
      peligro={!resuelto && accion !== 'descartar'}
      onCerrar={onCerrar}
      onGuardar={guardar}
    >
      <dl className="datos">
        {datos.map(([nombre, valor]) => (
          <div key={nombre}>
            <dt>{nombre}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      {!resuelto && (
        <fieldset className="campo fotos-edicion">
          <legend>¿Qué hacemos?</legend>
          {ACCIONES.map(([valor, nombre, nota]) => (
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
      {!resuelto && accion === 'suspender' && (
        <label className="campo">
          Motivo de la suspensión
          <textarea required minLength={3} maxLength={300} rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </label>
      )}
    </Dialogo>
  )
}
