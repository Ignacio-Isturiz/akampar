import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FavoritosContexto } from '../lib/favoritos'
import { AccionesComprador, AccionesPropietario } from './AccionesDetalle'

const { cambiarSituacion, eliminarPublicacion, compartir } = vi.hoisted(() => ({
  cambiarSituacion: vi.fn(),
  eliminarPublicacion: vi.fn(),
  compartir: vi.fn(),
}))
vi.mock('../lib/publicaciones', async (original) => ({
  ...(await original<typeof import('../lib/publicaciones')>()),
  cambiarSituacion,
  eliminarPublicacion,
}))
vi.mock('../lib/compartir', () => ({ compartir, enlacePublicacion: (id: string) => `https://app/publicacion/${id}` }))

const alternar = vi.fn()

function montar(elemento: React.ReactNode, guardado = false) {
  return render(
    <FavoritosContexto.Provider value={{ ids: [], esFavorito: () => guardado, alternar }}>
      <MemoryRouter initialEntries={['/publicacion/p1']}>
        <Routes>
          <Route path="/publicacion/:id" element={elemento} />
          <Route path="/perfil" element={<p>Mis publicaciones</p>} />
          <Route path="/ingresar" element={<p>Pantalla de ingreso</p>} />
        </Routes>
      </MemoryRouter>
    </FavoritosContexto.Provider>,
  )
}

beforeEach(() => {
  for (const f of [cambiarSituacion, eliminarPublicacion, compartir, alternar]) f.mockReset()
})
afterEach(cleanup)

describe('AccionesComprador', () => {
  it('lleva al chat y a la oferta', () => {
    montar(<AccionesComprador id="p1" titulo="Mouse" negociable reservada={false} />)
    expect(screen.getByRole('link', { name: 'Contactar vendedor' }).getAttribute('href')).toBe('/chat/nuevo/p1')
    expect(screen.getByRole('link', { name: 'Hacer una oferta' }).getAttribute('href')).toBe('/publicacion/p1/oferta')
  })

  it('sin ofertas si está reservada o el precio es fijo', () => {
    montar(<AccionesComprador id="p1" titulo="Mouse" negociable reservada />)
    expect(screen.queryByRole('link', { name: 'Hacer una oferta' })).toBeNull()
    expect(screen.getByText(/Reservado: hay un acuerdo en curso/)).toBeTruthy()
    cleanup()
    montar(<AccionesComprador id="p1" titulo="Mouse" negociable={false} reservada={false} />)
    expect(screen.queryByRole('link', { name: 'Hacer una oferta' })).toBeNull()
  })

  it('guarda en favoritos y, sin sesión, manda a ingresar', () => {
    alternar.mockReturnValue(false)
    montar(<AccionesComprador id="p1" titulo="Mouse" negociable reservada={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(alternar).toHaveBeenCalledWith('p1')
    expect(screen.getByText('Pantalla de ingreso')).toBeTruthy()
  })

  it('muestra «Guardado» si ya está en favoritos', () => {
    montar(<AccionesComprador id="p1" titulo="Mouse" negociable reservada={false} />, true)
    expect(screen.getByRole('button', { name: 'Guardado' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('comparte el enlace público y avisa cuando lo copia', async () => {
    compartir.mockResolvedValue('copiado')
    montar(<AccionesComprador id="p1" titulo="Mouse" negociable reservada={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
    expect(await screen.findByText('Enlace copiado')).toBeTruthy()
    expect(compartir).toHaveBeenCalledWith('Mouse', 'https://app/publicacion/p1')
    // Se borra a los 3 s para que, al copiar otra vez, se vuelva a anunciar.
    await waitFor(() => expect(screen.queryByText('Enlace copiado')).toBeNull(), { timeout: 4000 })
  })

  it('no avisa nada si se compartió con la hoja nativa', async () => {
    compartir.mockResolvedValue('compartido')
    montar(<AccionesComprador id="p1" titulo="Mouse" negociable reservada={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Compartir' }))
    await waitFor(() => expect(compartir).toHaveBeenCalled())
    expect(screen.getByRole('status').textContent).toBe('')
  })
})

describe('AccionesPropietario', () => {
  it('edita en el flujo de publicar', () => {
    montar(<AccionesPropietario id="p1" />)
    expect(screen.getByRole('link', { name: 'Editar publicación' }).getAttribute('href')).toBe('/publicacion/p1/editar')
  })

  it('marcar como vendido pide confirmación y vuelve a mis publicaciones', async () => {
    cambiarSituacion.mockResolvedValue(undefined)
    montar(<AccionesPropietario id="p1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como vendido' }))
    expect(cambiarSituacion).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Sí, se vendió' }))
    expect(await screen.findByText('Mis publicaciones')).toBeTruthy()
    expect(cambiarSituacion).toHaveBeenCalledWith('p1', 'vendida')
  })

  it('cancelar la confirmación vuelve a los botones', () => {
    montar(<AccionesPropietario id="p1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como vendido' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('link', { name: 'Editar publicación' })).toBeTruthy()
  })

  it('pausar la saca del detalle', async () => {
    cambiarSituacion.mockResolvedValue(undefined)
    montar(<AccionesPropietario id="p1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }))
    expect(await screen.findByText('Mis publicaciones')).toBeTruthy()
    expect(cambiarSituacion).toHaveBeenCalledWith('p1', 'pausada')
  })

  it('«Más» abre el menú; eliminar pide confirmación', async () => {
    eliminarPublicacion.mockResolvedValue(undefined)
    montar(<AccionesPropietario id="p1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Más' }))
    expect(screen.getByRole('link', { name: 'Ver mis publicaciones' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar publicación' }))
    expect(screen.queryByRole('link', { name: 'Ver mis publicaciones' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Sí, eliminar' }))
    expect(await screen.findByText('Mis publicaciones')).toBeTruthy()
    expect(eliminarPublicacion).toHaveBeenCalledWith('p1')
  })

  it('el menú se cierra con Escape o tocando fuera', () => {
    montar(<AccionesPropietario id="p1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Más' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Más' }))
    expect(screen.queryByRole('link', { name: 'Ver mis publicaciones' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Más' }))
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('link', { name: 'Ver mis publicaciones' })).toBeNull()
  })

  it('si falla muestra el error y se queda', async () => {
    cambiarSituacion.mockRejectedValue(new Error('sin red'))
    montar(<AccionesPropietario id="p1" />)
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.queryByText('Mis publicaciones')).toBeNull()
  })
})
