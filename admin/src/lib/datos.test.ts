import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from './api'
import * as catalogo from './catalogo'
import * as usuarios from './usuarios'

let conSesion: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  conSesion = vi.spyOn(api, 'conSesion').mockResolvedValue(undefined)
})

const ultima = () => {
  const [ruta, init] = conSesion.mock.lastCall as [string, RequestInit?]
  return { ruta, method: init?.method ?? 'GET', cuerpo: init?.body ? JSON.parse(String(init.body)) : undefined }
}

describe('usuarios', () => {
  it('codifica la búsqueda y las rutas', async () => {
    await usuarios.listarUsuarios('ana & co', 'activos', 2)
    expect(ultima().ruta).toBe('/usuarios?q=ana+%26+co&estado=activos&pagina=2')
    await usuarios.suspender('a/b', 'abuso')
    expect(ultima()).toEqual({ ruta: '/usuarios/a%2Fb/suspension', method: 'POST', cuerpo: { motivo: 'abuso' } })
    await usuarios.reactivar('1')
    expect(ultima().method).toBe('DELETE')
  })

  it('filtra por rol y lo cambia', async () => {
    await usuarios.listarUsuarios('', 'todos', 1, 'admin')
    expect(ultima().ruta).toBe('/usuarios?q=&estado=todos&pagina=1&rol=admin')
    await usuarios.crearSoporte('Sara', 'sara@correo.com')
    expect(ultima()).toEqual({ ruta: '/usuarios/equipo', method: 'POST', cuerpo: { nombre: 'Sara', correo: 'sara@correo.com' } })
    await usuarios.cambiarRol('a/b', 'admin')
    expect(ultima()).toEqual({ ruta: '/usuarios/a%2Fb/rol', method: 'PUT', cuerpo: { rol: 'admin' } })
  })

  it('elimina una cuenta', async () => {
    await usuarios.eliminarUsuario('a/b')
    expect(ultima()).toEqual({ ruta: '/usuarios/a%2Fb', method: 'DELETE', cuerpo: undefined })
  })

  it('calcula páginas y fechas', () => {
    const pagina = { items: [], total: 41, pagina: 1, porPagina: 20 }
    expect(usuarios.totalPaginas(pagina)).toBe(3)
    expect(usuarios.totalPaginas({ ...pagina, total: 0 })).toBe(1)
    expect(usuarios.formatoFecha('2026-12-03T12:00:00Z')).toContain('2026')
  })
})

describe('catálogo', () => {
  const categoria = { id: 'c1', nombre: 'Camping', slug: 'camping', orden: 1, activa: true, creadaEn: '', atributos: [] }
  const atributo = {
    id: 'a1',
    clave: 'marca',
    nombre: 'Marca',
    tipo: 'texto' as const,
    opciones: [],
    obligatorio: false,
    filtrable: true,
    orden: 1,
    activo: true,
  }

  it('envía cada cambio a su ruta', async () => {
    await catalogo.cargarCatalogo()
    expect(ultima().ruta).toBe('/catalogo/categorias')
    await catalogo.crearCategoria('Pádel', null)
    expect(ultima().cuerpo).toEqual({ nombre: 'Pádel', padreId: null })
    await catalogo.editarCategoria(categoria, { activa: false })
    expect(ultima()).toEqual({
      ruta: '/catalogo/categorias/c1',
      method: 'PUT',
      cuerpo: { nombre: 'Camping', orden: 1, activa: false },
    })
    await catalogo.crearAtributo('c1', catalogo.datosDe(atributo))
    expect(ultima().ruta).toBe('/catalogo/categorias/c1/atributos')
    expect(ultima().cuerpo).not.toHaveProperty('clave')
    expect(ultima().cuerpo).toMatchObject({ filtrable: true })
    // Un atributo guardado antes del filtro llega sin el campo y se envía como «no».
    const { filtrable: _sinCampo, ...antiguo } = atributo
    expect(catalogo.datosDe(antiguo as typeof atributo).filtrable).toBe(false)
    await catalogo.editarAtributo('a1', catalogo.datosDe(atributo))
    expect(ultima().ruta).toBe('/catalogo/atributos/a1')
  })

  it('elimina y calcula lo que se pierde', async () => {
    await catalogo.eliminarCategoria('a/b')
    expect(ultima()).toEqual({ ruta: '/catalogo/categorias/a%2Fb', method: 'DELETE', cuerpo: undefined })
    const hija = { ...categoria, atributos: [atributo] }
    expect(catalogo.arrastre(hija)).toEqual({ subcategorias: 0, atributos: 1 })
    expect(catalogo.arrastre({ ...hija, subcategorias: [hija, hija] })).toEqual({ subcategorias: 2, atributos: 3 })
  })

  it('elimina atributos, resume y busca sin tildes', async () => {
    await catalogo.eliminarAtributo('a/1')
    expect(ultima()).toEqual({ ruta: '/catalogo/atributos/a%2F1', method: 'DELETE', cuerpo: undefined })
    const tabla = { ...categoria, id: 'c2', nombre: 'Tablas', activa: false }
    const arbol = [
      { ...categoria, subcategorias: [tabla] },
      { ...categoria, id: 'c3', nombre: 'Fútbol', activa: false, subcategorias: [] },
    ]
    expect(catalogo.resumen(arbol)).toEqual({ categorias: 2, subcategorias: 1, inactivas: 2 })
    expect(catalogo.filtrar(arbol, '')).toHaveLength(2)
    expect(catalogo.filtrar(arbol, ' FUTBOL ').map((r) => r.categoria.id)).toEqual(['c3'])
    expect(catalogo.filtrar(arbol, 'tabl')[0].coincidencias).toEqual(['Tablas'])
    expect(catalogo.filtrar(arbol, 'golf')).toEqual([])
  })

  it('separa opciones', () => {
    expect(catalogo.separarOpciones(' S, M ,,\nL ')).toEqual(['S', 'M', 'L'])
  })
})

describe('detalle de las cifras', () => {
  const fila = (id: string, activa: boolean) => ({ id, nombre: id, slug: id, orden: 1, activa, creadaEn: '', atributos: [] })
  const arbol = [{ ...fila('Camping', true), subcategorias: [fila('Carpas', false)] }, { ...fila('Pesca', false), subcategorias: [] }]

  it('lista cada grupo y dice dónde abrirlo', () => {
    expect(catalogo.listado(arbol, 'categorias').map((r) => r.detalle)).toEqual(['Categoría · 1 subcategoría', 'Categoría · 0 subcategorías'])
    expect(catalogo.listado(arbol, 'subcategorias')).toMatchObject([
      { detalle: 'Subcategoría de Camping · 0 atributos', categoriaId: 'Camping', subcategoriaId: 'Carpas' },
    ])
    expect(catalogo.listado(arbol, 'inactivas').map((r) => r.nombre)).toEqual(['Pesca', 'Carpas'])
  })
})
