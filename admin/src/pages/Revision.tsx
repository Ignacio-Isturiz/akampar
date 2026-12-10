import { useCallback, useEffect, useState } from 'react'
import { Aviso, Dialogo } from '../components/Base'
import { Encabezado } from '../components/Encabezado'
import { IconoCapas } from '../components/Iconos'
import { Paginacion } from '../components/Paginacion'
import { mensajeDe } from '../lib/api'
import { cuando, formatoPrecio, totalPaginas, type Pagina } from '../lib/publicaciones'
import * as api from '../lib/revision'

function usePendientes(pagina: number) {
  const [datos, setDatos] = useState<Pagina<api.Pendiente> | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let vigente = true
    api.listarPendientes(pagina).then(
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
  }, [pagina, version])
  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  return { datos, error, recargar }
}

type Decision = { publicacion: api.Pendiente; accion: 'aprobar' | 'rechazar' }

/** La cola de publicaciones por aprobar, con todo lo necesario para decidir sin abrir otra pantalla. */
export function Revision() {
  const [pagina, setPagina] = useState(1)
  const [decision, setDecision] = useState<Decision | null>(null)
  const { datos, error, recargar } = usePendientes(pagina)
  const cerrar = () => {
    setDecision(null)
    // También si falló: la cola puede haber cambiado mientras se miraba.
    recargar()
  }

  return (
    <>
      <Encabezado icono={<IconoCapas />} titulo="Revisión" nota={datos ? `${datos.total} por revisar` : 'Cargando…'} />
      <Aviso>{error}</Aviso>
      {datos && !datos.items.length && <p className="tarjeta vacio">No hay publicaciones por revisar.</p>}
      {datos?.items.map((p) => (
        <Tarjeta key={p.id} p={p} onDecidir={(accion) => setDecision({ publicacion: p, accion })} />
      ))}
      {datos && <Paginacion pagina={pagina} total={totalPaginas(datos)} onCambio={setPagina} />}
      {decision && <Confirmacion {...decision} onCerrar={cerrar} />}
    </>
  )
}

function Miniatura({ url, alt }: { url: string; alt: string }) {
  return (
    <li className="fotos-edicion__foto">
      <a href={url} target="_blank" rel="noopener noreferrer" title="Ver en tamaño completo">
        <img src={url} alt={alt} loading="lazy" />
      </a>
    </li>
  )
}

function Tarjeta({ p, onDecidir }: { p: api.Pendiente; onDecidir: (accion: Decision['accion']) => void }) {
  const datos: [string, string][] = [
    ['Vendedor', p.vendedor.nombre],
    ['Precio', formatoPrecio(p.precio)],
    ['Categoría', p.categoria],
    ['Condición', p.estado],
    ['Ciudad', p.ciudad],
    ...p.ficha,
  ]
  return (
    <article className="tarjeta revision" aria-label={p.titulo}>
      <header className="revision__cabeza">
        <h2>{p.titulo}</h2>
        <span className="marca">{p.esEdicion ? 'Cambios' : 'Nueva'}</span>
        <span className="nota">Enviada {cuando(p.enviadaEn)}</span>
      </header>
      <div className="reporte__publicacion">
        <ul className="fotos-edicion__lista" aria-label="Fotos de la publicación">
          {p.fotos.map((foto, n) => (
            <Miniatura key={foto} url={foto} alt={`Foto ${n + 1} de ${p.fotos.length}`} />
          ))}
        </ul>
        {p.recorte && (
          <>
            <p className="nota">Imagen de las tarjetas (inicio y búsqueda): revísala también.</p>
            <ul className="fotos-edicion__lista" aria-label="Imagen de las tarjetas">
              <Miniatura url={p.recorte} alt="Imagen de las tarjetas" />
            </ul>
          </>
        )}
        <p className="reporte__descripcion">{p.descripcion}</p>
      </div>
      <dl className="datos">
        {datos.map(([nombre, valor]) => (
          <div key={nombre}>
            <dt>{nombre}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="dialogo__acciones">
        <button type="button" className="btn btn--contorno" onClick={() => onDecidir('rechazar')}>
          Rechazar
        </button>
        <button type="button" className="btn" onClick={() => onDecidir('aprobar')}>
          Aprobar
        </button>
      </div>
    </article>
  )
}

function Confirmacion({ publicacion: p, accion, onCerrar }: Decision & { onCerrar: () => void }) {
  const [motivo, setMotivo] = useState('')
  const rechazo = accion === 'rechazar'
  const guardar = () => (rechazo ? api.rechazar(p, motivo) : api.aprobar(p))
  return (
    <Dialogo
      titulo={rechazo ? 'Rechazar publicación' : 'Aprobar publicación'}
      accion={rechazo ? 'Rechazar para siempre' : 'Aprobar'}
      peligro={rechazo}
      onCerrar={onCerrar}
      onGuardar={guardar}
    >
      <p>
        <strong>{p.titulo}</strong> de {p.vendedor.nombre}.
      </p>
      {rechazo ? (
        <label className="campo">
          Por qué se rechaza
          <span className="nota">
            Es definitivo: no podrá corregirla ni reenviarla. {p.vendedor.nombre} recibirá este motivo por correo y notificación.
          </span>
          <textarea required minLength={3} maxLength={300} rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </label>
      ) : (
        <p className="nota">Quedará visible y le avisaremos al vendedor.</p>
      )}
    </Dialogo>
  )
}
