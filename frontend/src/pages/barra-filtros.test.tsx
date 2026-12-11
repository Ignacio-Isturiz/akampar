import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CATEGORIAS_EJEMPLO, FILTROS_VACIOS } from '../data/busqueda'
import { BarraFiltros } from './Buscar'

afterEach(cleanup)

function montar(filtros = FILTROS_VACIOS) {
  const acciones = { cambiar: vi.fn(), onOrden: vi.fn(), onTodos: vi.fn() }
  render(<BarraFiltros filtros={filtros} facetas={null} categorias={CATEGORIAS_EJEMPLO} activos={0} cantidad={2} q="" orden="recientes" {...acciones} />)
  return acciones
}
const tocar = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('BarraFiltros', () => {
  it('ordenar y elegir categoría aplican y cierran con un toque', () => {
    const { onOrden, cambiar } = montar()
    tocar('Ordenar')
    tocar('Menor precio')
    expect(onOrden).toHaveBeenCalledWith('menor')
    expect(screen.queryByRole('dialog')).toBeNull()

    tocar('Categoría')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ciclismo' }))
    expect(cambiar).toHaveBeenCalledWith({ categoria: 'ciclismo', subcategoria: '', atributos: {} })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('un filtro de varias opciones se queda abierto hasta «Ver resultados»', () => {
    const { cambiar } = montar()
    tocar('Estado')
    tocar('Usado')
    expect(cambiar).toHaveBeenCalledWith({ estados: ['Usado'] })
    tocar('Ver 2 resultados')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('muestra lo puesto en la ficha y alterna ofertas sin abrir nada', () => {
    const { cambiar, onTodos } = montar({ ...FILTROS_VACIOS, categoria: 'ciclismo', estados: ['Usado'] })
    expect(screen.getByRole('button', { name: 'Ciclismo' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Estado · 1' })).toBeTruthy()
    tocar('Acepta ofertas')
    expect(cambiar).toHaveBeenCalledWith({ ofertas: true })
    tocar('Todos los filtros')
    expect(onTodos).toHaveBeenCalled()
  })
})
