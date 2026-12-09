import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import type { Usuario } from '../lib/auth'
import type { PerfilPublico } from '../lib/publicaciones'
import { FavoritosContexto } from '../lib/favoritos'
import { SesionContexto } from '../lib/sesion'
import { Vendedor } from './Vendedor'

const { perfilVendedor } = vi.hoisted(() => ({ perfilVendedor: vi.fn() }))
vi.mock('../lib/publicaciones', async (original) => ({
  ...(await original<typeof import('../lib/publicaciones')>()),
  perfilVendedor,
}))

const perfil: PerfilPublico = {
  id: 'v1',
  nombre: 'Ana Pérez',
  ciudad: 'medellin',
  foto: null,
  desde: '2026-03-15T10:00:00Z',
  publicaciones: [
    {
      id: 'p1',
      titulo: 'Guantes de boxeo',
      precio: 90_000,
      estado: 'Buen estado',
      ciudad: 'medellin',
      foto: null,
      recorte: null,
      tono: 'verde',
      negociable: true,
      envio: false,
      creadaEn: '2026-12-01T00:00:00Z',
    },
  ],
}

function montar(usuario: Usuario | null = null) {
  return render(
    <SesionContexto.Provider value={{ usuario, abrir: vi.fn(), cerrar: vi.fn() }}>
      <FavoritosContexto.Provider value={{ ids: [], esFavorito: () => false, alternar: vi.fn() }}>
      <MemoryRouter initialEntries={['/vendedor/v1']}>
        <Routes>
          <Route path="/vendedor/:id" element={<Vendedor />} />
          <Route path="/" element={<p>Inicio</p>} />
          <Route path="/perfil" element={<p>Mi perfil</p>} />
          <Route path="/ingresar" element={<p>Pantalla de ingreso</p>} />
        </Routes>
      </MemoryRouter>
      </FavoritosContexto.Provider>
    </SesionContexto.Provider>,
  )
}

beforeEach(() => perfilVendedor.mockReset())
afterEach(cleanup)

describe('Perfil público del vendedor', () => {
  it('muestra quién es, desde cuándo está y sus publicaciones activas', async () => {
    perfilVendedor.mockResolvedValue(perfil)
    montar()
    expect(await screen.findByRole('heading', { level: 1, name: 'Ana Pérez' })).toBeTruthy()
    expect(screen.getByText('Medellín')).toBeTruthy()
    expect(screen.getByText(/marzo de 2026/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Publicaciones de Ana' })).toBeTruthy()
    expect(screen.getByText('Guantes de boxeo')).toBeTruthy()
    expect(perfilVendedor).toHaveBeenCalledWith('v1')
  })

  it('se puede reportar (sin sesión, primero pide ingresar)', async () => {
    perfilVendedor.mockResolvedValue(perfil)
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Reportar usuario' }))
    expect(screen.getByText('Pantalla de ingreso')).toBeTruthy()
  })

  it('al entrar directo, «Volver» lleva al inicio en vez de salir del sitio', async () => {
    perfilVendedor.mockResolvedValue(perfil)
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Volver' }))
    expect(screen.getByText('Inicio')).toBeTruthy()
  })

  it('sin publicaciones activas lo dice', async () => {
    perfilVendedor.mockResolvedValue({ ...perfil, ciudad: null, publicaciones: [] })
    montar()
    expect(await screen.findByText('No tiene publicaciones activas')).toBeTruthy()
  })

  it('el propio perfil lleva a «Mi perfil»', () => {
    perfilVendedor.mockResolvedValue(perfil)
    montar({ id: 'v1', nombre: 'Ana' } as Usuario)
    expect(screen.getByText('Mi perfil')).toBeTruthy()
  })

  it('distingue un perfil que no existe de un fallo de red, que deja reintentar', async () => {
    perfilVendedor.mockRejectedValueOnce(new ApiError(404, 'No', null))
    const { unmount } = montar()
    expect(await screen.findByText(/no existe|no encontramos/i)).toBeTruthy()
    unmount()

    perfilVendedor.mockRejectedValueOnce(new TypeError('sin red')).mockResolvedValueOnce(perfil)
    montar()
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Ana Pérez' })).toBeTruthy()
  })
})
