import { useEffect, useRef, useState } from 'react'
import { Aviso } from '../components/Base'
import { Ficha, Indice, type Edicion } from '../components/Catalogo'
import { DialogoAtributo, DialogoCategoria, DialogoEliminar, DialogoEliminarAtributo } from '../components/Formularios'
import { Encabezado } from '../components/Encabezado'
import { IconoCapas } from '../components/Iconos'
import { Cifras } from '../components/Resumen'
import { mensajeDe } from '../lib/api'
import * as api from '../lib/catalogo'

const PANTALLA_ANGOSTA = '(max-width: 899px)'

function useCatalogo() {
  const [arbol, setArbol] = useState<api.Categoria[] | null>(null)
  const [error, setError] = useState('')
  const [elegida, setElegida] = useState('')

  useEffect(() => {
    api.cargarCatalogo().then(
      (cargado) => {
        setArbol(cargado)
        // Se fija la elegida: al reordenar, la ficha no debe saltar a la que quede primera.
        setElegida((actual) => actual || (cargado[0]?.id ?? ''))
      },
      (e) => setError(mensajeDe(e)),
    )
  }, [])

  const guardar = async (pedido: Promise<api.Categoria[]>) => {
    const nuevo = await pedido
    // Una categoría recién creada queda seleccionada para seguir con sus subcategorías.
    const creada = arbol && nuevo.find((c) => !arbol.some((previa) => previa.id === c.id))
    if (creada) setElegida(creada.id)
    setArbol(nuevo)
  }
  const aplicar = async (pedido: Promise<api.Categoria[]>) => {
    setError('')
    try {
      await guardar(pedido)
    } catch (e) {
      setError(mensajeDe(e))
    }
  }
  const categoria = arbol?.find((c) => c.id === elegida) ?? arbol?.[0]
  return { arbol, error, categoria, setElegida, guardar, aplicar }
}

export function Categorias() {
  const { arbol, error, categoria, setElegida, guardar, aplicar } = useCatalogo()
  const [edicion, setEdicion] = useState<Edicion | null>(null)
  const detalle = useRef<HTMLDivElement>(null)
  // Subcategoría que debe llegar abierta cuando se entra desde una cifra.
  const [abierta, setAbierta] = useState('')
  const elegir = (id: string, subcategoria = '') => {
    setElegida(id)
    setAbierta(subcategoria)
    // En el celular la ficha queda debajo de la lista: se lleva la vista hasta ella.
    if (window.matchMedia(PANTALLA_ANGOSTA).matches) requestAnimationFrame(() => detalle.current?.scrollIntoView())
  }

  return (
    <>
      <Encabezado icono={<IconoCapas />} titulo="Categorías" />

      <Aviso>{error}</Aviso>
      {!arbol && !error && <p className="nota">Cargando…</p>}
      {arbol && (
        <>
          <Cifras
            arbol={arbol}
            onNueva={() => setEdicion({ que: 'categoria', padre: null })}
            onAbrir={(r) => elegir(r.categoriaId, r.subcategoriaId)}
          />
          <div className="catalogo">
            <Indice arbol={arbol} elegida={categoria?.id} onElegir={(id) => elegir(id)} aplicar={aplicar} />
            <div ref={detalle} className="catalogo__detalle">
              {categoria && (
                <Ficha
                  key={`${categoria.id}:${abierta}`}
                  categoria={categoria}
                  abierta={abierta}
                  onEditar={setEdicion}
                  aplicar={aplicar}
                />
              )}
            </div>
          </div>
        </>
      )}

      {edicion && <Ventana edicion={edicion} onGuardar={guardar} onCerrar={() => setEdicion(null)} />}
    </>
  )
}

type VentanaProps = { edicion: Edicion; onGuardar: (p: Promise<api.Categoria[]>) => Promise<void>; onCerrar: () => void }

function Ventana({ edicion, ...comunes }: Readonly<VentanaProps>) {
  switch (edicion.que) {
    case 'categoria':
      return <DialogoCategoria actual={edicion.actual} padre={edicion.padre} {...comunes} />
    case 'atributo':
      return <DialogoAtributo actual={edicion.actual} categoria={edicion.categoria} {...comunes} />
    case 'eliminar':
      return <DialogoEliminar categoria={edicion.categoria} padre={edicion.padre} {...comunes} />
    case 'eliminarAtributo':
      return <DialogoEliminarAtributo atributo={edicion.atributo} categoria={edicion.categoria} {...comunes} />
  }
}
