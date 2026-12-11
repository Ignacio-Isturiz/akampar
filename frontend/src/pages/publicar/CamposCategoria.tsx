import { useState } from 'react'
import { useValoresUsados } from '../../hooks/useValoresUsados'
import { elegida, erroresSeleccion, type Atributo, type Categoria } from '../../lib/catalogo'
import { MensajeError } from './MensajeError'
import type { Borrador } from './PublicarLayout'

type Props = {
  categorias: Categoria[]
  borrador: Borrador
  cambiar: (parcial: Partial<Borrador>) => void
  /** Los errores solo se muestran tras intentar avanzar. */
  intentado: boolean
  /** La categoría la propuso la IA y la persona aún no la ha tocado. */
  categoriaSugerida?: boolean
}

type Opcion = { slug: string; nombre: string }

type FichasProps = {
  titulo: string
  nombre: string
  opciones: Opcion[]
  valor: string
  error?: string
  onElegir: (slug: string) => void
  sugerida?: boolean
}

/** Opciones en fichas: solo el nombre, para que cualquier categoría del panel se vea bien. */
function Fichas({ titulo, nombre, opciones, valor, error, onElegir, sugerida }: Readonly<FichasProps>) {
  const idError = `pub-${nombre}-e`
  return (
    <fieldset className="publicar__campo">
      <legend>
        {titulo}
        {sugerida && <span className="publicar__ia-tag">Sugerido por IA</span>}
      </legend>
      <div className="publicar__chips" role="radiogroup" aria-label={titulo} aria-describedby={idError}>
        {opciones.map((o) => (
          <label key={o.slug} className={`publicar__chip${valor === o.slug ? ' activo' : ''}`}>
            <input type="radio" name={nombre} value={o.slug} checked={valor === o.slug} onChange={() => onElegir(o.slug)} />
            {o.nombre}
          </label>
        ))}
      </div>
      <MensajeError id={idError} texto={error} />
    </fieldset>
  )
}

type CampoProps = { atributo: Atributo; valor: string; error?: string; onCambio: (v: string) => void }

function CampoAtributo({ atributo: a, valor, error, onCambio }: Readonly<CampoProps>) {
  const id = `pub-atr-${a.id}`
  const [enFoco, setEnFoco] = useState(false)
  // Los datos de texto que sirven de filtro (la marca) se completan con lo que ya usan otros vendedores.
  const sugeridos = useValoresUsados(a.id, valor, enFoco && a.tipo === 'texto' && Boolean(a.filtrable))
  const comunes = { id, value: valor, 'aria-invalid': Boolean(error), 'aria-describedby': `${id}-e` }
  const opciones = a.tipo === 'si_no' ? ['Sí', 'No'] : a.opciones
  return (
    <div className="publicar__campo">
      <label htmlFor={id}>
        {a.nombre}
        {!a.obligatorio && <small> (opcional)</small>}
      </label>
      {a.tipo === 'lista' || a.tipo === 'si_no' ? (
        <select {...comunes} onChange={(e) => onCambio(e.target.value)}>
          <option value="">Elige una opción</option>
          {opciones.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : (
        <input
          {...comunes}
          type="text"
          inputMode={a.tipo === 'numero' ? 'decimal' : 'text'}
          maxLength={a.tipo === 'numero' ? 12 : 40}
          autoComplete="off"
          list={sugeridos.length ? `${id}-usados` : undefined}
          onFocus={() => setEnFoco(true)}
          onBlur={() => setEnFoco(false)}
          onChange={(e) => onCambio(e.target.value)}
        />
      )}
      {sugeridos.length > 0 && (
        <datalist id={`${id}-usados`}>
          {sugeridos.map((v) => (
            <option key={v} value={v} />
          ))}
        </datalist>
      )}
      <MensajeError id={`${id}-e`} texto={error} />
    </div>
  )
}

/** Categoría, subcategoría y los datos que pide cada una, tal como están en el panel. */
export function CamposCategoria({ categorias, borrador: b, cambiar, intentado, categoriaSugerida }: Readonly<Props>) {
  const { principal, atributos } = elegida(categorias, b)
  const errores = intentado ? erroresSeleccion(categorias, b) : { categoria: undefined, subcategoria: undefined, atributos: {} }
  const porId: Record<string, string> = errores.atributos
  return (
    <>
      <Fichas
        titulo="Categoría"
        sugerida={categoriaSugerida}
        nombre="categoria"
        opciones={categorias}
        valor={b.categoria}
        error={errores.categoria}
        onElegir={(categoria) => cambiar({ categoria, subcategoria: '' })}
      />
      {principal && principal.subcategorias.length > 0 && (
        <Fichas
          titulo="Subcategoría"
          nombre="subcategoria"
          opciones={principal.subcategorias}
          valor={b.subcategoria}
          error={errores.subcategoria}
          onElegir={(subcategoria) => cambiar({ subcategoria })}
        />
      )}
      {atributos.length > 0 && (
        <div className="publicar__atributos">
          {atributos.map((a) => (
            <CampoAtributo
              key={a.id}
              atributo={a}
              valor={b.atributos[a.id] ?? ''}
              error={porId[a.id]}
              onCambio={(v) => cambiar({ atributos: { ...b.atributos, [a.id]: v } })}
            />
          ))}
        </div>
      )}
    </>
  )
}
