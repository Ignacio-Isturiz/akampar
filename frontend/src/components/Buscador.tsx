import { useId, useState, type SubmitEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { formatoPrecio } from '../data/mock'
import { useSugerencias } from '../hooks/useSugerencias'
import { destinoDeBusqueda, mover, opcionesDe, partesResaltadas, type OpcionSugerida } from '../lib/sugerencias'
import { IconSearch, IconTag } from './Icons'

type Props = {
  /** Clase del formulario: cada lugar (cabecera, portada, Buscar) tiene su estilo. */
  className: string
  /** Texto con el que arranca (el de la búsqueda actual). */
  inicial?: string
  placeholder: string
  etiqueta: string
  id?: string
  claseIcono?: string
  /** Lo que va a la derecha del campo: el botón «Buscar» o la ciudad. */
  children?: ReactNode
}

function Opcion({ o, escrito }: Readonly<{ o: OpcionSugerida; escrito: string }>) {
  if (o.tipo === 'publicacion') {
    return (
      <>
        <span className="sugerencias__foto">{o.foto ? <img src={o.foto} alt="" width={40} height={40} loading="lazy" decoding="async" /> : <IconTag />}</span>
        <span className="sugerencias__texto">
          {o.texto}
          <small>{formatoPrecio(o.precio)}</small>
        </span>
      </>
    )
  }
  if (o.tipo === 'categoria') {
    return (
      <>
        <IconTag className="sugerencias__icono" />
        <span className="sugerencias__texto">
          <small>Ver todo en</small> {o.texto}
        </span>
      </>
    )
  }
  if (o.tipo === 'correccion') {
    return (
      <>
        <IconSearch className="sugerencias__icono" />
        <span className="sugerencias__texto">
          ¿Quisiste decir <b>{o.texto}</b>?
        </span>
      </>
    )
  }
  const [ya, nuevo] = partesResaltadas(o.texto, escrito)
  return (
    <>
      <IconSearch className="sugerencias__icono" />
      <span className="sugerencias__texto">
        {ya}
        <b>{nuevo}</b>
      </span>
    </>
  )
}

const TITULOS: Record<OpcionSugerida['tipo'], string> = {
  correccion: 'Corrección',
  busqueda: 'Búsquedas',
  categoria: 'Categorías',
  publicacion: 'Artículos',
}

/** Opciones seguidas del mismo tipo, con su posición en la lista completa (la que recorren las flechas). */
function grupos(opciones: OpcionSugerida[]) {
  const lista: { tipo: OpcionSugerida['tipo']; items: { o: OpcionSugerida; i: number }[] }[] = []
  opciones.forEach((o, i) => {
    const ultimo = lista.at(-1)
    if (ultimo?.tipo === o.tipo) ultimo.items.push({ o, i })
    else lista.push({ tipo: o.tipo, items: [{ o, i }] })
  })
  return lista
}

/**
 * Buscador con sugerencias en vivo (combobox accesible). Funciona con dedo, ratón y teclado:
 * flechas para recorrer, Enter para elegir y Escape para cerrar. Lo sugerido sale de lo publicado.
 */
export function Buscador({ className, inicial = '', placeholder, etiqueta, id, claseIcono, children }: Readonly<Props>) {
  const navigate = useNavigate()
  const lista = useId()
  const [q, setQ] = useState(inicial)
  const [abierto, setAbierto] = useState(false)
  const [activa, setActiva] = useState(-1)
  const { sugerencias } = useSugerencias(q, abierto)
  const opciones = opcionesDe(sugerencias)
  const visible = abierto && opciones.length > 0
  const elegida = visible && activa >= 0 ? opciones[activa] : undefined

  const ir = (destino: string) => {
    setAbierto(false)
    setActiva(-1)
    // El campo muestra lo que se va a ver (vacío si se eligió una categoría o un artículo).
    setQ(new URLSearchParams(destino.split('?')[1]).get('q') ?? '')
    // Cierra el teclado del teléfono, también al elegir una sugerencia con el dedo.
    ;(document.activeElement as HTMLElement | null)?.blur()
    void navigate(destino)
  }

  const enviar = (e: SubmitEvent) => {
    e.preventDefault()
    ir(elegida ? elegida.destino : destinoDeBusqueda(q))
  }

  const teclear = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setAbierto(true)
      setActiva((a) => mover(a, opciones.length, e.key === 'ArrowDown' ? 1 : -1))
    } else if (e.key === 'Escape') {
      setAbierto(false)
      setActiva(-1)
    }
  }

  return (
    <form
      role="search"
      className={`${className} buscador-sugerente`}
      onSubmit={enviar}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setAbierto(false)}
    >
      <IconSearch className={claseIcono} />
      {id && (
        <label htmlFor={id} className="sr-only">
          {etiqueta}
        </label>
      )}
      <input
        id={id}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={80}
        placeholder={placeholder}
        value={q}
        role="combobox"
        aria-label={id ? undefined : etiqueta}
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={lista}
        aria-activedescendant={elegida?.id}
        onChange={(e) => {
          setQ(e.target.value)
          setAbierto(true)
          setActiva(-1)
        }}
        onFocus={() => setAbierto(true)}
        onKeyDown={teclear}
      />
      {children}
      <div id={lista} role="listbox" aria-label="Sugerencias" className="sugerencias-busqueda" hidden={!visible}>
        {grupos(opciones).map((g) => (
          <div key={g.tipo} role="group" aria-label={TITULOS[g.tipo]} className="sugerencias__grupo">
            {(g.tipo === 'categoria' || g.tipo === 'publicacion') && (
              <div className="sugerencias__titulo" aria-hidden>
                {TITULOS[g.tipo]}
              </div>
            )}
            {g.items.map(({ o, i }) => (
              <div
                key={o.id}
                id={o.id}
                role="option"
                tabIndex={-1}
                aria-selected={i === activa}
                className={`sugerencias__opcion sugerencias__opcion--${o.tipo}`}
                // Antes del blur del campo: si no, la lista se cierra antes de recibir el toque.
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => ir(o.destino)}
                onKeyDown={(e) => e.key === 'Enter' && ir(o.destino)}
              >
                <Opcion o={o} escrito={q} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </form>
  )
}
