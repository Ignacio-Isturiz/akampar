import { useId, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { mensajeDeError, reportarPublicacion, type MotivoReporte } from '../lib/publicaciones'
import { useSesion } from '../lib/sesion'
import { destinoSeguro } from '../lib/validacion'

const MOTIVOS: { valor: MotivoReporte; texto: string }[] = [
  { valor: 'prohibido', texto: 'Artículo prohibido (armas, drogas, falsificaciones)' },
  { valor: 'fraude', texto: 'Parece una estafa' },
  { valor: 'enganoso', texto: 'Fotos o descripción engañosas' },
  { valor: 'otro', texto: 'Otro motivo' },
]

/** «Reportar publicación»: exigido por Apple y Google en todo contenido de usuarios. Pide sesión. */
export function ReportarPublicacion({ id }: { id: string }) {
  const { usuario } = useSesion()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [abierto, setAbierto] = useState(false)
  const [motivo, setMotivo] = useState<MotivoReporte>('prohibido')
  const [detalle, setDetalle] = useState('')
  const [estado, setEstado] = useState<'libre' | 'enviando' | 'enviado'>('libre')
  const [error, setError] = useState('')
  const idMotivo = useId()

  const abrir = () => {
    if (!usuario) return void navigate(`/ingresar?volver=${encodeURIComponent(destinoSeguro(pathname + search))}`)
    setAbierto(true)
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setEstado('enviando')
    setError('')
    try {
      await reportarPublicacion(id, motivo, detalle)
      setEstado('enviado')
    } catch (fallo) {
      setError(mensajeDeError(fallo))
      setEstado('libre')
    }
  }

  if (estado === 'enviado') {
    return (
      <p className="reportar__gracias" role="status">
        Gracias por avisarnos. Revisaremos esta publicación.
      </p>
    )
  }

  if (!abierto) {
    return (
      <button type="button" className="reportar__abrir" onClick={abrir}>
        Reportar publicación
      </button>
    )
  }

  return (
    <form className="reportar" onSubmit={(e) => void enviar(e)}>
      <label htmlFor={idMotivo}>¿Qué pasa con esta publicación?</label>
      <select id={idMotivo} value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoReporte)}>
        {MOTIVOS.map((m) => (
          <option key={m.valor} value={m.valor}>
            {m.texto}
          </option>
        ))}
      </select>
      <label htmlFor={`${idMotivo}-d`}>Cuéntanos más (opcional)</label>
      <textarea id={`${idMotivo}-d`} rows={3} maxLength={300} value={detalle} onChange={(e) => setDetalle(e.target.value)} />
      {error && (
        <p className="publicar__error" role="alert">
          {error}
        </p>
      )}
      <div className="reportar__acciones">
        <button type="button" className="btn btn--contorno" onClick={() => setAbierto(false)}>
          Cancelar
        </button>
        <button type="submit" className="btn" disabled={estado === 'enviando'}>
          {estado === 'enviando' ? 'Enviando…' : 'Enviar reporte'}
        </button>
      </div>
    </form>
  )
}
