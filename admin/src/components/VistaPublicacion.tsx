import { useState } from 'react'
import { formatoPrecio } from '../lib/publicaciones'
import * as api from '../lib/revision'
import { Dialogo } from './Base'

function Miniatura({ url, alt }: Readonly<{ url: string; alt: string }>) {
  return (
    <li className="fotos-edicion__foto">
      <a href={url} target="_blank" rel="noopener noreferrer" title="Ver en tamaño completo">
        <img src={url} alt={alt} loading="lazy" />
      </a>
    </li>
  )
}

/** Fotos, descripción y datos de una publicación, como los necesita quien decide. */
export function VistaPublicacion({ p }: Readonly<{ p: api.Pendiente }>) {
  const datos: [string, string][] = [
    ['Vendedor', p.vendedor.nombre],
    ['Precio', formatoPrecio(p.precio)],
    ['Categoría', p.categoria],
    ['Condición', p.estado],
    ['Ciudad', p.ciudad],
    ...p.ficha,
  ]
  return (
    <>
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
    </>
  )
}

export type Accion = 'aprobar' | 'rechazar'

export function Confirmacion({ publicacion: p, accion, onCerrar }: Readonly<{ publicacion: api.Pendiente; accion: Accion; onCerrar: () => void }>) {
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
          Por qué se rechaza{' '}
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

export function BotonesDecision({ onDecidir, ocupado }: Readonly<{ onDecidir: (accion: Accion) => void; ocupado?: boolean }>) {
  return (
    <div className="dialogo__acciones">
      <button type="button" className="btn btn--contorno" disabled={ocupado} onClick={() => onDecidir('rechazar')}>
        Rechazar
      </button>
      <button type="button" className="btn" disabled={ocupado} onClick={() => onDecidir('aprobar')}>
        Aprobar
      </button>
    </div>
  )
}
