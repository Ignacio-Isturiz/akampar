import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAutorrelleno } from './useAutorrelleno'

const autorrellenar = vi.hoisted(() => vi.fn())
vi.mock('../lib/publicaciones', () => ({
  autorrellenar,
  mensajeDeAutorrelleno: () => 'No pudimos autorrellenar.',
}))

const categorias = [{ slug: 'ciclismo', nombre: 'Ciclismo', subcategorias: [], atributos: [] }]
const vacio = { titulo: '', descripcion: '', categoria: '', subcategoria: '' }
const foto = () => new File(['x'], 'a.jpg', { type: 'image/jpeg' })

function montar(principal: File | undefined, cambiar = vi.fn()) {
  return {
    cambiar,
    ...renderHook((p: { principal: File | undefined }) => useAutorrelleno({ principal: p.principal, borrador: vacio, categorias: categorias as never, cambiar }), {
      initialProps: { principal },
    }),
  }
}

describe('useAutorrelleno', () => {
  beforeEach(() => {
    localStorage.clear()
    autorrellenar.mockReset()
  })
  afterEach(() => localStorage.clear())

  it('sin permiso no envía nada', () => {
    montar(foto())
    expect(autorrellenar).not.toHaveBeenCalled()
  })

  it('con permiso analiza la foto, aplica y marca lo sugerido hasta que se edita', async () => {
    localStorage.setItem('akampar:permiso-ia', 'si')
    autorrellenar.mockResolvedValue({ titulo: 'Bici MTB', descripcion: 'Roja', categoria: 'ciclismo', subcategoria: null })
    const { result, cambiar } = montar(foto())
    await waitFor(() => expect(result.current.estado).toBe('listo'))
    expect(cambiar).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Bici MTB', categoria: 'ciclismo' }))
    expect([...result.current.sugeridos].sort()).toEqual(['categoria', 'descripcion', 'titulo'])
    act(() => result.current.editados({ titulo: 'Mi bici' }))
    expect(result.current.sugeridos.has('titulo')).toBe(false)
    expect(result.current.sugeridos.has('descripcion')).toBe(true)
  })

  it('decidir «sí» dispara el análisis y no repite con la misma foto', async () => {
    autorrellenar.mockResolvedValue({ titulo: 'Bici', descripcion: '', categoria: null, subcategoria: null })
    const { result } = montar(foto())
    act(() => result.current.decidir('si'))
    await waitFor(() => expect(result.current.estado).toBe('listo'))
    expect(autorrellenar).toHaveBeenCalledTimes(1)
  })

  it('muestra el error y permite reintentar', async () => {
    localStorage.setItem('akampar:permiso-ia', 'si')
    autorrellenar.mockRejectedValueOnce(new Error('x'))
    const { result } = montar(foto())
    await waitFor(() => expect(result.current.estado).toBe('error'))
    expect(result.current.mensaje).toContain('No pudimos')
    autorrellenar.mockResolvedValue({ titulo: 'Bici', descripcion: '', categoria: null, subcategoria: null })
    act(() => result.current.reintentar())
    await waitFor(() => expect(result.current.estado).toBe('listo'))
  })
})
