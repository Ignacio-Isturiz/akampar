/** Piezas de la pantalla de categorías: lista, ficha, subcategorías y atributos. */
import { useState } from 'react'
import { useArrastre, type Arrastre } from '../hooks/useArrastre'
import * as api from '../lib/catalogo'
import { contar } from '../lib/textos'
import { formatoFecha } from '../lib/usuarios'
import { IconoBasura, IconoLapiz, IconoLupa, IconoMas, IconoPuntos } from './Iconos'

export type Edicion =
  | { que: 'categoria'; actual?: api.Subcategoria; padre: api.Categoria | null }
  | { que: 'atributo'; actual?: api.Atributo; categoria: api.Subcategoria }
  | { que: 'eliminar'; categoria: api.Subcategoria; padre: api.Categoria | null }
  | { que: 'eliminarAtributo'; atributo: api.Atributo; categoria: api.Subcategoria }

type Acciones = {
  onEditar: (e: Edicion) => void
  /** Guarda un cambio y repinta; los errores se muestran arriba. */
  aplicar: (pedido: Promise<api.Categoria[]>) => Promise<void>
}

type AsaProps = { nombre: string; apagada?: boolean } & ReturnType<Arrastre<{ id: string }>['asa']>

function Asa({ nombre, apagada, ...eventos }: AsaProps) {
  return (
    <button
      type="button"
      className="asa"
      disabled={apagada}
      aria-label={`Mover ${nombre}. Arrastra, o usa las flechas arriba y abajo.`}
      {...eventos}
    >
      <IconoPuntos />
    </button>
  )
}

type BotonesProps = { nombre: string; onEditar: () => void; onEliminar: () => void }

function Botones({ nombre, onEditar, onEliminar }: Readonly<BotonesProps>) {
  return (
    <span className="botones">
      <button type="button" className="redondo" aria-label={`Editar ${nombre}`} title="Editar" onClick={onEditar}>
        <IconoLapiz />
      </button>
      <button
        type="button"
        className="redondo redondo--peligro"
        aria-label={`Eliminar ${nombre}`}
        title="Eliminar"
        onClick={onEliminar}
      >
        <IconoBasura />
      </button>
    </span>
  )
}

/** La etiqueta es el interruptor: un toque activa o desactiva. */
function Estado({ categoria, aplicar }: Readonly<{ categoria: api.Subcategoria; aplicar: Acciones['aplicar'] }>) {
  const [ocupado, setOcupado] = useState(false)
  const alternar = async () => {
    setOcupado(true)
    await aplicar(api.editarCategoria(categoria, { activa: !categoria.activa }))
    setOcupado(false)
  }
  const texto = categoria.activa ? 'Activa' : 'Inactiva'
  return (
    <button
      type="button"
      className={categoria.activa ? 'estado estado--activa' : 'estado'}
      aria-label={`${categoria.nombre}: ${texto}. Tocar para ${categoria.activa ? 'desactivar' : 'activar'}`}
      disabled={ocupado}
      onClick={() => void alternar()}
    >
      <span className="estado__punto" aria-hidden />
      {texto}
    </button>
  )
}

const claseFila = (base: string, arrastrada: boolean) => (arrastrada ? `${base} arrastrada` : base)

type IndiceProps = {
  arbol: api.Categoria[]
  elegida?: string
  onElegir: (id: string) => void
  aplicar: Acciones['aplicar']
}

export function Indice({ arbol, elegida, onElegir, aplicar }: Readonly<IndiceProps>) {
  const [texto, setTexto] = useState('')
  const orden = useArrastre(arbol, (c, posicion) => aplicar(api.editarCategoria(c, { orden: posicion })))
  const resultados = api.filtrar(orden.visibles, texto)
  // Con una búsqueda a medias no se ven todas: reordenar confundiría.
  const buscando = texto.trim() !== ''
  return (
    <section className="tarjeta indice" aria-label="Lista de categorías">
      <label className="buscador">
        <IconoLupa />
        <span className="sr-only">Buscar categoría o subcategoría</span>
        <input type="search" placeholder="Buscar" maxLength={60} value={texto} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <ul className="indice__lista">
        {resultados.map(({ categoria: c, coincidencias }) => (
          <li key={c.id} ref={orden.nodo(c.id)} className={claseFila('indice__fila', orden.arrastrada === c.id)}>
            <button type="button" className="indice__nombre" aria-current={c.id === elegida} onClick={() => onElegir(c.id)}>
              <strong>{c.nombre}</strong>
              <span className="nota">{coincidencias.join(', ') || contar(c.subcategorias.length, 'subcategoría')}</span>
              {!c.activa && <span className="marca marca--alerta">Inactiva</span>}
            </button>
            <Asa nombre={c.nombre} apagada={buscando} {...orden.asa(c)} />
          </li>
        ))}
      </ul>
      {!resultados.length && <p className="vacio">{buscando ? 'Nada coincide.' : 'Aún no hay categorías.'}</p>}
    </section>
  )
}

const PESTANAS = { subcategorias: 'Subcategorías', atributos: 'Atributos' } as const
type Pestana = keyof typeof PESTANAS

type FichaProps = Acciones & { categoria: api.Categoria; abierta?: string }

export function Ficha({ categoria, abierta, onEditar, aplicar }: FichaProps) {
  const [pestana, setPestana] = useState<Pestana>('subcategorias')
  const totales = { subcategorias: categoria.subcategorias.length, atributos: categoria.atributos.length }
  return (
    <section className="tarjeta ficha-categoria" aria-label={categoria.nombre}>
      <header className="ficha-categoria__cabeza">
        <div className="ficha-categoria__titulo">
          <h2>{categoria.nombre}</h2>
          <div className="ficha-categoria__datos">
            <Estado categoria={categoria} aplicar={aplicar} />
            <span className="nota">Creada el {formatoFecha(categoria.creadaEn)}</span>
          </div>
        </div>
        <Botones
          nombre={categoria.nombre}
          onEditar={() => onEditar({ que: 'categoria', actual: categoria, padre: null })}
          onEliminar={() => onEditar({ que: 'eliminar', categoria, padre: null })}
        />
      </header>

      <div className="pestanas" role="tablist" aria-label="Contenido de la categoría">
        {(Object.keys(PESTANAS) as Pestana[]).map((p) => (
          <button key={p} type="button" role="tab" aria-selected={pestana === p} onClick={() => setPestana(p)}>
            {PESTANAS[p]} <span>{totales[p]}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" className="pestana" aria-label={PESTANAS[pestana]}>
        {pestana === 'subcategorias' ? (
          <Subcategorias categoria={categoria} inicial={abierta} onEditar={onEditar} aplicar={aplicar} />
        ) : (
          <>
            <p className="nota">Generales de {categoria.nombre}: los heredan todas sus subcategorías.</p>
            <Atributos categoria={categoria} onEditar={onEditar} aplicar={aplicar} />
          </>
        )}
      </div>
    </section>
  )
}

function Agregar({ texto, onClick }: Readonly<{ texto: string; onClick: () => void }>) {
  return (
    <button type="button" className="agregar" onClick={onClick}>
      <IconoMas /> {texto}
    </button>
  )
}

function Subcategorias({ categoria, inicial = '', onEditar, aplicar }: Acciones & { categoria: api.Categoria; inicial?: string }) {
  const orden = useArrastre(categoria.subcategorias, (s, posicion) => aplicar(api.editarCategoria(s, { orden: posicion })))
  const [abierta, setAbierta] = useState(inicial)
  return (
    <>
      {categoria.subcategorias.length ? (
        <p className="nota">Toca una subcategoría para ver y cambiar sus atributos.</p>
      ) : (
        <p className="vacio">Aún no tiene subcategorías.</p>
      )}
      <ul className="tarjetas">
        {orden.visibles.map((s) => (
          <li key={s.id} ref={orden.nodo(s.id)} className={claseFila('item', orden.arrastrada === s.id)}>
            <div className="item__fila">
              <Asa nombre={s.nombre} {...orden.asa(s)} />
              <button
                type="button"
                className="item__texto"
                aria-expanded={abierta === s.id}
                onClick={() => setAbierta(abierta === s.id ? '' : s.id)}
              >
                <strong>{s.nombre}</strong>
                <span className="nota">{s.atributos.map((a) => a.nombre).join(', ') || 'Sin atributos propios'}</span>
              </button>
              <span className="item__acciones">
                <Estado categoria={s} aplicar={aplicar} />
                <Botones
                  nombre={s.nombre}
                  onEditar={() => onEditar({ que: 'categoria', actual: s, padre: categoria })}
                  onEliminar={() => onEditar({ que: 'eliminar', categoria: s, padre: categoria })}
                />
              </span>
            </div>
            {abierta === s.id && (
              <div className="item__detalle">
                <Atributos categoria={s} onEditar={onEditar} aplicar={aplicar} />
              </div>
            )}
          </li>
        ))}
      </ul>
      <Agregar texto="Nueva subcategoría" onClick={() => onEditar({ que: 'categoria', padre: categoria })} />
    </>
  )
}

const describir = (a: api.Atributo) =>
  [api.TIPOS[a.tipo], a.opciones.join(', '), a.obligatorio && 'Obligatorio', a.filtrable && 'Filtro en Buscar', !a.activo && 'Inactivo']
    .filter(Boolean)
    .join(' · ')

function Atributos({ categoria, onEditar, aplicar }: Acciones & { categoria: api.Subcategoria }) {
  const orden = useArrastre(categoria.atributos, (a, posicion) =>
    aplicar(api.editarAtributo(a.id, { ...api.datosDe(a), orden: posicion })),
  )
  return (
    <>
      <ul className="tarjetas" aria-label={`Atributos de ${categoria.nombre}`}>
        {orden.visibles.map((a) => (
          <li key={a.id} ref={orden.nodo(a.id)} className={claseFila('item', orden.arrastrada === a.id)}>
            <div className="item__fila">
              <Asa nombre={a.nombre} {...orden.asa(a)} />
              <span className="item__texto">
                <strong>{a.nombre}</strong>
                <span className="nota">{describir(a)}</span>
              </span>
              <span className="item__acciones">
                <Botones
                  nombre={a.nombre}
                  onEditar={() => onEditar({ que: 'atributo', actual: a, categoria })}
                  onEliminar={() => onEditar({ que: 'eliminarAtributo', atributo: a, categoria })}
                />
              </span>
            </div>
          </li>
        ))}
      </ul>
      {!categoria.atributos.length && <p className="vacio">Sin atributos todavía.</p>}
      <Agregar texto="Nuevo atributo" onClick={() => onEditar({ que: 'atributo', categoria })} />
    </>
  )
}
