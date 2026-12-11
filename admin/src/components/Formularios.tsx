import { useState } from 'react'
import * as api from '../lib/catalogo'
import { contar } from '../lib/textos'
import { Dialogo } from './Base'

type Comunes = { onGuardar: (p: Promise<api.Categoria[]>) => Promise<void>; onCerrar: () => void }

type NombreProps = { valor: string; ejemplo: string; ayuda: string; onCambio: (v: string) => void }

function CampoNombre({ valor, ejemplo, ayuda, onCambio }: Readonly<NombreProps>) {
  return (
    <label className="campo">
      Nombre{' '}
      <input
        required
        minLength={2}
        maxLength={60}
        placeholder={`Ej.: ${ejemplo}`}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
      />
      <span className="nota">{ayuda}</span>
    </label>
  )
}

const ayudaCategoria = (padre: api.Categoria | null) =>
  padre
    ? { ejemplo: 'Carpas', ayuda: `Un tipo de producto dentro de ${padre.nombre}. En Camping serían Carpas o Linternas.` }
    : { ejemplo: 'Camping', ayuda: 'Un deporte o actividad. Por ejemplo: Camping, Ciclismo o Fútbol.' }

type CategoriaProps = Comunes & { actual?: api.Subcategoria; padre: api.Categoria | null }

export function DialogoCategoria({ actual, padre, onGuardar, onCerrar }: CategoriaProps) {
  const [nombre, setNombre] = useState(actual?.nombre ?? '')
  const tipo = padre ? `subcategoría de ${padre.nombre}` : 'categoría'
  const guardar = () =>
    onGuardar(actual ? api.editarCategoria(actual, { nombre }) : api.crearCategoria(nombre, padre?.id ?? null))
  return (
    <Dialogo titulo={`${actual ? 'Editar' : 'Nueva'} ${tipo}`} accion="Guardar" onCerrar={onCerrar} onGuardar={guardar}>
      <CampoNombre valor={nombre} onCambio={setNombre} {...ayudaCategoria(padre)} />
    </Dialogo>
  )
}

type AtributoProps = Comunes & { actual?: api.Atributo; categoria: api.Subcategoria }

const VACIO: api.DatosAtributo = { nombre: '', tipo: 'texto', opciones: [], obligatorio: false, filtrable: false, activo: true }

function Casilla({ texto, marcada, onCambio }: Readonly<{ texto: string; marcada: boolean; onCambio: (v: boolean) => void }>) {
  return (
    <label className="casilla">
      <input type="checkbox" checked={marcada} onChange={(e) => onCambio(e.target.checked)} />
      {texto}
    </label>
  )
}

export function DialogoAtributo({ actual, categoria, onGuardar, onCerrar }: AtributoProps) {
  const [datos, setDatos] = useState<api.DatosAtributo>(() => (actual ? api.datosDe(actual) : VACIO))
  const [opciones, setOpciones] = useState(datos.opciones.join(', '))
  const cambiar = (cambio: Partial<api.DatosAtributo>) => setDatos((d) => ({ ...d, ...cambio }))
  const guardar = () => {
    const completos = { ...datos, opciones: datos.tipo === 'lista' ? api.separarOpciones(opciones) : [] }
    return onGuardar(actual ? api.editarAtributo(actual.id, completos) : api.crearAtributo(categoria.id, completos))
  }
  return (
    <Dialogo
      titulo={`${actual ? 'Editar' : 'Nuevo'} atributo de ${categoria.nombre}`}
      accion="Guardar"
      onCerrar={onCerrar}
      onGuardar={guardar}
    >
      <CampoNombre
        valor={datos.nombre}
        onCambio={(nombre) => cambiar({ nombre })}
        ejemplo="Marca"
        ayuda="El dato que se le pedirá al vendedor. Por ejemplo: Marca, Talla, Material o Color."
      />
      <label className="campo">
        Tipo{' '}
        <select value={datos.tipo} onChange={(e) => cambiar({ tipo: e.target.value as api.Tipo })}>
          {Object.entries(api.TIPOS).map(([valor, nombre]) => (
            <option key={valor} value={valor}>
              {nombre}
            </option>
          ))}
        </select>
        <span className="nota">{api.EJEMPLO_TIPO[datos.tipo]}</span>
      </label>
      {datos.tipo === 'lista' && (
        <label className="campo">
          Opciones{' '}
          <textarea
            required
            rows={3}
            placeholder="Ej.: S, M, L, XL"
            value={opciones}
            onChange={(e) => setOpciones(e.target.value)}
          />
          <span className="nota">Sepáralas con comas. Mínimo dos.</span>
        </label>
      )}
      <Casilla texto="Obligatorio al publicar" marcada={datos.obligatorio} onCambio={(obligatorio) => cambiar({ obligatorio })} />
      <Casilla texto="Usar como filtro en Buscar" marcada={datos.filtrable} onCambio={(filtrable) => cambiar({ filtrable })} />
      {datos.filtrable && (
        <span className="nota">
          Quien busque en {categoria.nombre} podrá filtrar por este dato y verá cuántas publicaciones tiene cada valor.
          Úsalo en datos que se repiten, como Marca o Talla.
        </span>
      )}
      <Casilla texto="Activo" marcada={datos.activo} onCambio={(activo) => cambiar({ activo })} />
    </Dialogo>
  )
}

type EliminarProps = Comunes & { categoria: api.Subcategoria; padre: api.Categoria | null }

export function DialogoEliminar({ categoria, padre, onGuardar, onCerrar }: EliminarProps) {
  const { subcategorias, atributos } = api.arrastre(categoria)
  const perdidas = [subcategorias && contar(subcategorias, 'subcategoría'), atributos && contar(atributos, 'atributo')]
    .filter(Boolean)
    .join(' y ')
  return (
    <Dialogo
      titulo={`Eliminar ${padre ? 'subcategoría' : 'categoría'}`}
      accion="Eliminar"
      peligro
      onCerrar={onCerrar}
      onGuardar={() => onGuardar(api.eliminarCategoria(categoria.id))}
    >
      <p>
        Vas a eliminar <strong>{categoria.nombre}</strong>
        {perdidas && ` junto con ${perdidas}`}.
      </p>
      <p className="nota">No se puede deshacer. Si solo quieres dejar de ofrecerla, usa «Desactivar».</p>
    </Dialogo>
  )
}

type EliminarAtributoProps = Comunes & { atributo: api.Atributo; categoria: api.Subcategoria }

export function DialogoEliminarAtributo({ atributo, categoria, onGuardar, onCerrar }: EliminarAtributoProps) {
  return (
    <Dialogo
      titulo="Eliminar atributo"
      accion="Eliminar"
      peligro
      onCerrar={onCerrar}
      onGuardar={() => onGuardar(api.eliminarAtributo(atributo.id))}
    >
      <p>
        Vas a eliminar <strong>{atributo.nombre}</strong> de {categoria.nombre}.
      </p>
      <p className="nota">No se puede deshacer. Si solo quieres dejar de pedirlo, edítalo y quita «Activo».</p>
    </Dialogo>
  )
}
