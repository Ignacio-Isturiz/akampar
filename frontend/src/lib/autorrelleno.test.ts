import { describe, expect, it } from 'vitest'
import { aplicarSugerencia } from './autorrelleno'
import type { Categoria } from './catalogo'

const categorias = [
  {
    id: '1',
    nombre: 'Ciclismo',
    slug: 'ciclismo',
    atributos: [],
    subcategorias: [{ id: '2', nombre: 'Bicicletas', slug: 'ciclismo-bicicletas', atributos: [] }],
  },
] as Categoria[]
const vacio = { titulo: '', descripcion: '', categoria: '', subcategoria: '' }
const sugerencia = { titulo: ' Bicicleta MTB ', descripcion: 'Roja con casco', categoria: 'ciclismo', subcategoria: 'ciclismo-bicicletas' }

describe('aplicarSugerencia', () => {
  it('rellena todo lo que está vacío', () => {
    const { cambios, mensaje } = aplicarSugerencia(vacio, sugerencia, categorias)
    expect(cambios).toEqual({ titulo: 'Bicicleta MTB', descripcion: 'Roja con casco', categoria: 'ciclismo', subcategoria: 'ciclismo-bicicletas' })
    expect(mensaje).toContain('Revisa')
  })

  it('no pisa lo que la persona ya escribió o eligió', () => {
    const { cambios, mensaje } = aplicarSugerencia({ titulo: 'Mi bici', descripcion: 'Mía', categoria: 'ciclismo', subcategoria: '' }, sugerencia, categorias)
    expect(cambios).toEqual({})
    expect(mensaje).toContain('no los cambiamos')
  })

  it('descarta categorías que no están en el catálogo y subcategorías ajenas', () => {
    expect(aplicarSugerencia(vacio, { ...sugerencia, categoria: 'armas' }, categorias).cambios.categoria).toBeUndefined()
    const sinSub = aplicarSugerencia(vacio, { ...sugerencia, subcategoria: 'otra' }, categorias).cambios
    expect(sinSub.categoria).toBe('ciclismo')
    expect(sinSub.subcategoria).toBe('')
    expect(aplicarSugerencia(vacio, { ...sugerencia, subcategoria: null }, categorias).cambios.subcategoria).toBe('')
  })

  it('avisa cuando no reconoce un artículo', () => {
    const { cambios, mensaje } = aplicarSugerencia(vacio, { titulo: '', descripcion: ' ', categoria: null, subcategoria: null }, categorias)
    expect(cambios).toEqual({})
    expect(mensaje).toContain('No reconocimos')
  })
})
