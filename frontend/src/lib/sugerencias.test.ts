import { describe, expect, it } from 'vitest'
import { destinoDeBusqueda, mover, opcionesDe, partesResaltadas } from './sugerencias'

describe('opciones del buscador', () => {
  it('sin sugerencias no ofrece nada', () => {
    expect(opcionesDe(null)).toEqual([])
  })

  it('ordena corrección, búsquedas, categorías y artículos, cada una con su destino', () => {
    const opciones = opcionesDe({
      correccion: 'bicicleta',
      busquedas: ['bicicleta de ruta'],
      categorias: [
        { categoria: 'ciclismo', subcategoria: 'ciclismo-bicicletas', ruta: 'Ciclismo › Bicicletas' },
        { categoria: 'running', subcategoria: null, ruta: 'Running' },
      ],
      publicaciones: [{ id: 'p/1', titulo: 'Trek Marlin', precio: 2000000, foto: null }],
    })
    expect(opciones.map((o) => [o.tipo, o.destino])).toEqual([
      ['correccion', '/buscar?q=bicicleta'],
      ['busqueda', '/buscar?q=bicicleta%20de%20ruta'],
      ['categoria', '/buscar?categoria=ciclismo&subcategoria=ciclismo-bicicletas'],
      ['categoria', '/buscar?categoria=running'],
      ['publicacion', '/publicacion/p%2F1'],
    ])
    expect(new Set(opciones.map((o) => o.id)).size).toBe(opciones.length)
  })

  it('buscar sin texto abre Buscar con todo', () => {
    expect(destinoDeBusqueda('   ')).toBe('/buscar')
  })
})

describe('resaltado', () => {
  it('separa lo escrito de lo que completa, sin importar mayúsculas', () => {
    expect(partesResaltadas('bicicleta trek', 'Bici')).toEqual(['bici', 'cleta trek'])
  })
  it('si no empieza igual, todo es nuevo', () => {
    expect(partesResaltadas('bicicleta', 'casco')).toEqual(['', 'bicicleta'])
  })
})

describe('flechas', () => {
  it('recorre las opciones y vuelve al campo al pasarse', () => {
    expect(mover(-1, 3, 1)).toBe(0)
    expect(mover(2, 3, 1)).toBe(-1)
    expect(mover(-1, 3, -1)).toBe(2)
    expect(mover(0, 3, -1)).toBe(-1)
    expect(mover(-1, 0, 1)).toBe(-1)
  })
})
