import { useEffect, useState } from 'react'
import { mensajeDe } from '../lib/api'
import { cargarCatalogo, type Categoria } from '../lib/catalogo'
import * as api from '../lib/publicaciones'
import { Aviso, Consulta, Dialogo } from './Base'

type Props = { id: string; onCerrar: () => void; onCambio: () => void }

/** Carga la publicación completa y el catálogo; mientras tanto muestra «Cargando…». */
function useDatos(id: string) {
  const [detalle, setDetalle] = useState<api.Detalle | null>(null)
  const [catalogo, setCatalogo] = useState<Categoria[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let vigente = true
    Promise.all([api.detallePublicacion(id), cargarCatalogo()]).then(
      ([d, c]) => {
        if (!vigente) return
        setDetalle(d)
        setCatalogo(c.filter((categoria) => categoria.activa))
      },
      (e) => vigente && setError(mensajeDe(e)),
    )
    return () => {
      vigente = false
    }
  }, [id])
  return { detalle, catalogo, error }
}

export function EdicionPublicacion({ id, onCerrar, onCambio }: Readonly<Props>) {
  const { detalle, catalogo, error } = useDatos(id)
  if (!detalle) {
    return (
      <Consulta titulo="Editar publicación" onCerrar={onCerrar}>
        <Aviso>{error}</Aviso>
        {!error && <p className="nota">Cargando…</p>}
      </Consulta>
    )
  }
  return <Formulario detalle={detalle} catalogo={catalogo} onCerrar={onCerrar} onCambio={onCambio} />
}

type FormularioProps = { detalle: api.Detalle; catalogo: Categoria[]; onCerrar: () => void; onCambio: () => void }

function Formulario({ detalle, catalogo, onCerrar, onCambio }: Readonly<FormularioProps>) {
  const [titulo, setTitulo] = useState(detalle.titulo)
  const [descripcion, setDescripcion] = useState(detalle.descripcion)
  const [estado, setEstado] = useState<api.Estado>(detalle.estado)
  const [precio, setPrecio] = useState(String(detalle.precio))
  const [categoria, setCategoria] = useState(detalle.categoria.slug)
  const [subcategoria, setSubcategoria] = useState(detalle.subcategoria?.slug ?? '')
  const [quitar, setQuitar] = useState<string[]>([])
  const hijas = catalogo.find((c) => c.slug === categoria)?.subcategorias.filter((s) => s.activa) ?? []

  const guardar = async () => {
    const cambios = api.diferencias(detalle, {
      titulo: titulo.trim(),
      descripcion: descripcion.trim(),
      estado,
      precio: Number(precio),
      categoria,
      subcategoria: subcategoria || null,
      quitarFotos: quitar,
    })
    if (Object.keys(cambios).length) await api.editarPublicacion(detalle.id, cambios)
    onCambio()
  }
  const alternar = (fotoId: string) =>
    setQuitar((actual) => (actual.includes(fotoId) ? actual.filter((f) => f !== fotoId) : [...actual, fotoId]))

  return (
    <Dialogo titulo="Editar publicación" accion="Guardar cambios" onCerrar={onCerrar} onGuardar={guardar}>
      <p className="nota">
        De {detalle.vendedor.nombre}. Los cambios quedan registrados con tu nombre.
      </p>
      <label className="campo">
        Título{' '}
        <input required minLength={5} maxLength={70} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      </label>
      <label className="campo">
        Descripción{' '}
        <textarea
          required
          minLength={10}
          maxLength={600}
          rows={4}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
        />
      </label>
      <label className="campo">
        Estado del artículo{' '}
        <select value={estado} onChange={(e) => setEstado(e.target.value as api.Estado)}>
          {api.ESTADOS.map((e) => (
            <option key={e}>{e}</option>
          ))}
        </select>
      </label>
      <label className="campo">
        Precio (COP){' '}
        <input
          required
          type="number"
          inputMode="numeric"
          min={1}
          max={999999999}
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
        />
      </label>
      <label className="campo">
        Categoría{' '}
        <select
          value={categoria}
          onChange={(e) => {
            setCategoria(e.target.value)
            setSubcategoria('')
          }}
        >
          {!catalogo.some((c) => c.slug === categoria) && <option value={categoria}>{detalle.categoria.nombre}</option>}
          {catalogo.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.nombre}
            </option>
          ))}
        </select>
      </label>
      {hijas.length > 0 && (
        <label className="campo">
          Subcategoría{' '}
          <select required value={subcategoria} onChange={(e) => setSubcategoria(e.target.value)}>
            <option value="" disabled>
              Elige una
            </option>
            {hijas.map((s) => (
              <option key={s.id} value={s.slug}>
                {s.nombre}
              </option>
            ))}
          </select>
        </label>
      )}
      <fieldset className="campo fotos-edicion">
        <legend>Fotos (marca las que quieres quitar)</legend>
        <div className="fotos-edicion__lista">
          {detalle.fotos.map((f, n) => (
            <label key={f.id} className="fotos-edicion__foto">
              <img src={f.url} alt={`Foto ${n + 1}`} loading="lazy" />
              <span className="casilla">
                <input
                  type="checkbox"
                  checked={quitar.includes(f.id)}
                  disabled={!quitar.includes(f.id) && quitar.length === detalle.fotos.length - 1}
                  onChange={() => alternar(f.id)}
                />{' '}
                Quitar
              </span>
            </label>
          ))}
        </div>
        <span className="nota">Debe quedar al menos una foto. Las fotos quitadas se borran para siempre.</span>
      </fieldset>
    </Dialogo>
  )
}
