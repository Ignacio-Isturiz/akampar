import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as avisos from '../lib/avisos'
import { SesionContexto, type Sesion } from '../lib/sesion'
import { Notificaciones } from './Notificaciones'

afterEach(cleanup)

const ana = { id: 'u1', nombre: 'Ana' } as NonNullable<Sesion['usuario']>
const aviso: avisos.Aviso = {
  id: 'n1',
  tipo: 'rechazada',
  titulo: 'Rechazamos tu publicación',
  texto: 'Motivo: faltan fotos.',
  destino: '/perfil',
  creadaEn: new Date().toISOString(),
  leida: false,
}

async function montar() {
  render(
    <SesionContexto.Provider value={{ usuario: ana, abrir: vi.fn(), cerrar: vi.fn() }}>
      <MemoryRouter>
        <Notificaciones />
      </MemoryRouter>
    </SesionContexto.Provider>,
  )
  await act(async () => {})
}

describe('Notificaciones', () => {
  it('cuenta también las que no caben en la lista y «Marcar todas» las marca de verdad', async () => {
    const listar = vi.spyOn(avisos, 'listarAvisos').mockResolvedValue({ items: [aviso], total: 60, sinLeer: 60 })
    const marcar = vi.spyOn(avisos, 'marcarLeidas').mockResolvedValue()
    await montar()
    expect(screen.getByText('60 sin leer')).toBeTruthy()

    listar.mockResolvedValue({ items: [{ ...aviso, leida: true }], total: 60, sinLeer: 0 })
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Marcar todas' })))
    expect(marcar).toHaveBeenCalledWith(undefined)
    expect(screen.getByText('Estás al día')).toBeTruthy()
    expect(screen.queryByRole('img', { name: 'Sin leer' })).toBeNull()
  })

  it('al volver a la app refresca la lista sin ocultarla', async () => {
    const listar = vi.spyOn(avisos, 'listarAvisos').mockResolvedValue({ items: [aviso], total: 1, sinLeer: 1 })
    await montar()
    listar.mockResolvedValue({ items: [aviso, { ...aviso, id: 'n2', titulo: 'Aprobamos tu publicación' }], total: 2, sinLeer: 2 })
    await act(async () => void window.dispatchEvent(new Event('focus')))
    expect(screen.getByText('Aprobamos tu publicación')).toBeTruthy()
    expect(screen.getByText('2 sin leer')).toBeTruthy()
  })

  it('la X elimina la notificación sin abrirla y baja el contador', async () => {
    const listar = vi.spyOn(avisos, 'listarAvisos').mockResolvedValue({ items: [aviso], total: 1, sinLeer: 1 })
    const marcar = vi.spyOn(avisos, 'marcarLeidas').mockClear().mockResolvedValue()
    const eliminar = vi.spyOn(avisos, 'eliminarAviso').mockResolvedValue()
    await montar()
    listar.mockResolvedValue({ items: [], total: 0, sinLeer: 0 })
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: `Eliminar notificación: ${aviso.titulo}` })))
    expect(eliminar).toHaveBeenCalledWith('n1')
    expect(marcar).not.toHaveBeenCalled()
    expect(screen.queryByText(aviso.titulo)).toBeNull()
    expect(screen.getByText('Estás al día')).toBeTruthy()
  })

  it('si no se puede eliminar, la notificación vuelve y lo dice', async () => {
    vi.spyOn(avisos, 'listarAvisos').mockResolvedValue({ items: [aviso], total: 1, sinLeer: 1 })
    vi.spyOn(avisos, 'eliminarAviso').mockRejectedValue(new Error('sin red'))
    await montar()
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: `Eliminar notificación: ${aviso.titulo}` })))
    expect(screen.getByText(aviso.titulo)).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('No pudimos eliminar')
  })

  it('si no carga, lo dice sin afirmar que está al día', async () => {
    vi.spyOn(avisos, 'listarAvisos').mockRejectedValue(new Error('sin red'))
    await montar()
    expect(screen.getByRole('alert').textContent).toContain('No pudimos cargar')
    expect(screen.queryByText('Estás al día')).toBeNull()
    expect(screen.queryByText('Sin notificaciones')).toBeNull()
  })
})
