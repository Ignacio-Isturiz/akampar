import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Categoria } from './catalogo'

const marca = { id: 'm', nombre: 'Marca', tipo: 'texto' as const, opciones: [], obligatorio: false }
const talla = { id: 't', nombre: 'Talla', tipo: 'lista' as const, opciones: ['S', 'M'], obligatorio: true }
const rin = { id: 'r', nombre: 'Rin', tipo: 'numero' as const, opciones: [], obligatorio: false }
const arbol: Categoria[] = [
  {
    id: '1',
    nombre: 'Ciclismo',
    slug: 'ciclismo',
    atributos: [marca],
    subcategorias: [{ id: '2', nombre: 'Bicicletas', slug: 'ciclismo-bicicletas', atributos: [talla, rin] }],
  },
  { id: '3', nombre: 'Fútbol', slug: 'futbol', atributos: [], subcategorias: [] },
]
const completa = { categoria: 'ciclismo', subcategoria: 'ciclismo-bicicletas', atributos: { t: 'M', r: '27,5' } }

/** El módulo guarda estado: cada prueba lo carga de nuevo. */
async function cargar() {
  vi.resetModules()
  return import('./catalogo')
}

beforeEach(() => localStorage.clear())

describe('catálogo del panel', () => {
  it('pide, guarda la copia y avisa solo si algo cambió', async () => {
    const pedir = vi.fn(async () => Response.json(arbol))
    vi.stubGlobal('fetch', pedir)
    const catalogo = await cargar()
    expect(catalogo.estadoCatalogo()).toEqual({ categorias: null, fallo: false })
    const aviso = vi.fn()
    const dejar = catalogo.suscribirCatalogo(aviso)
    await Promise.all([catalogo.refrescarCatalogo(), catalogo.refrescarCatalogo()])
    expect(pedir).toHaveBeenCalledTimes(1)
    await catalogo.refrescarCatalogo()
    expect(aviso).toHaveBeenCalledTimes(1)
    dejar()
    expect((await cargar()).estadoCatalogo().categorias).toEqual(arbol)
  })

  it('sin conexión o con una respuesta rara conserva la copia', async () => {
    localStorage.setItem('akampar:catalogo', JSON.stringify(arbol))
    vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('sin red')))
    const catalogo = await cargar()
    await catalogo.refrescarCatalogo()
    expect(catalogo.estadoCatalogo()).toEqual({ categorias: arbol, fallo: true })
    vi.stubGlobal('fetch', async () => new Response('<html>'))
    await catalogo.refrescarCatalogo()
    expect(catalogo.estadoCatalogo().categorias).toEqual(arbol)
  })

  it('ignora una copia dañada', async () => {
    localStorage.setItem('akampar:catalogo', '{mal')
    expect((await cargar()).estadoCatalogo().categorias).toBeNull()
  })
})

describe('selección al vender', () => {
  it('exige categoría, subcategoría y los datos obligatorios', async () => {
    const c = await cargar()
    const nada = { categoria: '', subcategoria: '', atributos: {} }
    expect(c.erroresSeleccion(arbol, nada).categoria).toBe('Elige una categoría')
    const sinSub = c.erroresSeleccion(arbol, { ...nada, categoria: 'ciclismo' })
    expect(sinSub.subcategoria).toBe('Elige una subcategoría')
    const mal = c.erroresSeleccion(arbol, { ...completa, atributos: { t: 'XXL', r: 'grande' } })
    expect(mal.atributos).toEqual({ t: 'Completa «Talla»', r: 'Escribe solo un número' })
    expect(c.seleccionValida(arbol, completa)).toBe(true)
    expect(c.seleccionValida(arbol, { ...nada, categoria: 'futbol' })).toBe(true)
  })

  it('marca lo prohibido en su campo y olvida lo que ya no se pide', async () => {
    const c = await cargar()
    const con = { ...completa, atributos: { t: 'M', m: 'pistola', oculto: 'drogas' } }
    expect(c.erroresSeleccion(arbol, con).atributos).toEqual({ m: 'Este contenido no está permitido en Akampar' })
    expect(c.seleccionValida(arbol, { ...con, atributos: { t: 'M', oculto: 'drogas' } })).toBe(true)
  })

  it('hereda los atributos y arma la ficha con lo lleno', async () => {
    const c = await cargar()
    expect(c.elegida(arbol, completa).atributos.map((a) => a.id)).toEqual(['m', 't', 'r'])
    expect(c.ficha(arbol, { ...completa, atributos: { ...completa.atributos, m: ' GW ' } })).toEqual([
      ['Marca', 'GW'],
      ['Talla', 'M'],
      ['Rin', '27,5'],
    ])
    expect(c.ficha(arbol, { ...completa, atributos: {} })).toEqual([])
  })
})
