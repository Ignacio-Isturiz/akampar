import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Usuario } from '../lib/auth'
import { SesionContexto } from '../lib/sesion'
import { ReportarPublicacion } from './ReportarPublicacion'

const { reportarPublicacion, atras } = vi.hoisted(() => ({
  reportarPublicacion: vi.fn(),
  atras: { cerrar: null as (() => void) | null, quitar: vi.fn() },
}))
// «Atrás» de Android: se guarda lo que registró la hoja para pulsarlo desde la prueba.
vi.mock('../lib/botonAtras', () => ({
  cerrarConAtras: (cerrar: () => void) => {
    atras.cerrar = cerrar
    return atras.quitar
  },
}))
vi.mock('../lib/publicaciones', async (original) => ({
  ...(await original<typeof import('../lib/publicaciones')>()),
  reportarPublicacion,
}))

const usuario = { id: 'u1', nombre: 'Luis' } as Usuario

function montar(conSesion = true) {
  const raiz = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'root' }))
  return render(
    <SesionContexto.Provider value={{ usuario: conSesion ? usuario : null, abrir: vi.fn(), cerrar: vi.fn() }}>
      <MemoryRouter initialEntries={['/publicacion/p1']}>
        <Routes>
          <Route path="/publicacion/:id" element={<ReportarPublicacion id="p1" />} />
          <Route path="/ingresar" element={<p>Pantalla de ingreso</p>} />
        </Routes>
      </MemoryRouter>
    </SesionContexto.Provider>,
    { container: raiz },
  )
}
const raiz = () => document.getElementById('root') as HTMLElement

const bandera = () => screen.getByRole('button', { name: 'Reportar publicación' })

beforeEach(() => reportarPublicacion.mockReset())
afterEach(() => {
  cleanup()
  document.getElementById('root')?.remove()
})

describe('ReportarPublicacion', () => {
  it('la bandera abre los motivos; al elegir uno envía y confirma', async () => {
    reportarPublicacion.mockResolvedValue(undefined)
    montar()
    fireEvent.click(bandera())
    expect(screen.getByRole('dialog', { name: 'Reportar' })).toBeTruthy()
    expect(screen.getByText('¿Por qué quieres reportar esta publicación?')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Estafa o fraude/ }))
    expect(await screen.findByRole('heading', { name: 'Gracias por avisarnos' })).toBeTruthy()
    expect(reportarPublicacion).toHaveBeenCalledWith('p1', 'fraude')
    expect(screen.queryByText(/Bloquear/)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(bandera())
  })

  it('si falla muestra el error y deja elegir otra vez', async () => {
    reportarPublicacion.mockRejectedValueOnce(new Error('sin red'))
    montar()
    fireEvent.click(bandera())
    fireEvent.click(screen.getByRole('button', { name: /Spam/ }))
    expect(await screen.findByRole('alert')).toBeTruthy()
    await waitFor(() => expect(screen.getByRole('button', { name: /Spam/ }).hasAttribute('disabled')).toBe(false))
    expect(document.activeElement).toBe(screen.getByRole('dialog'))
  })

  it('aísla la página de atrás y Escape cierra aunque el foco se haya perdido', () => {
    montar()
    fireEvent.click(bandera())
    expect(raiz().inert).toBe(true)
    ;(document.activeElement as HTMLElement).blur()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(raiz().inert).toBe(false)
    expect(document.activeElement).toBe(bandera())
  })

  it('se cierra con la X, con Escape o tocando el fondo, y bloquea el desplazamiento mientras está abierta', () => {
    montar()
    fireEvent.click(bandera())
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.body.style.overflow).toBe('')

    fireEvent.click(bandera())
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(bandera())
    fireEvent.click(screen.getByRole('dialog').parentElement as HTMLElement)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('el botón «atrás» de Android cierra la hoja y al cerrar se quita del registro', () => {
    montar()
    fireEvent.click(bandera())
    expect(screen.getByRole('dialog')).toBeTruthy()
    atras.quitar.mockClear()
    act(() => atras.cerrar?.())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(atras.quitar).toHaveBeenCalledOnce()
  })

  it('sin sesión lleva a ingresar', () => {
    montar(false)
    fireEvent.click(bandera())
    expect(screen.getByText('Pantalla de ingreso')).toBeTruthy()
    expect(reportarPublicacion).not.toHaveBeenCalled()
  })
})
