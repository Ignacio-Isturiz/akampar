import { describe, expect, it } from 'vitest'
import { colocar, destino } from './orden'

const filas = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
const ids = (lista: { id: string }[]) => lista.map((f) => f.id).join('')

describe('orden por arrastre', () => {
  it('coloca el elemento sin salirse de la lista', () => {
    expect(ids(colocar(filas, 'c', 0))).toBe('cab')
    expect(ids(colocar(filas, 'a', 1))).toBe('bac')
    expect(ids(colocar(filas, 'a', 99))).toBe('bca')
    expect(ids(colocar(filas, 'b', -3))).toBe('bac')
    expect(colocar(filas, 'z', 0)).toBe(filas)
    expect(ids(filas)).toBe('abc')
  })

  it('calcula el destino según los puntos medios', () => {
    expect(destino([100, 200], 50)).toBe(0)
    expect(destino([100, 200], 150)).toBe(1)
    expect(destino([100, 200], 900)).toBe(2)
  })
})
