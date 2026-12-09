import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Usuario } from '../lib/auth'
import { SesionContexto } from '../lib/sesion'
import { Reportar, ReportarPublicacion } from './Reportar'

const { reportarPublicacion, reportarUsuario, atras } = vi.hoisted(() => ({
  reportarPublicacion: vi.fn(),
  reportarUsuario: vi.fn(),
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
  reportarUsuario,
}))

const usuario = { id: 'u1', nombre: 'Luis' } as Usuario

function montar(conSesion = true, elemento = <ReportarPublicacion id="p1" />) {
  const raiz = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'root' }))
  return render(
    <SesionContexto.Provider value={{ usuario: conSesion ? usuario : null, abrir: vi.fn(), cerrar: vi.fn() }}>
      <MemoryRouter initialEntries={['/publicacion/p1']}>
        <Routes>
          <Route path="/publicacion/:id" element={elemento} />
          <Route path="/ingresar" element={<p>Pantalla de ingreso</p>} />
        </Routes>
      </MemoryRouter>
    </SesionContexto.Provider>,
    { container: raiz },
  )
}
const raiz = () => document.getElementById('root') as HTMLElement
const bandera = () => screen.getByRole('button', { name: 'Reportar publicación' })
const elegir = (motivo: RegExp) => fireEvent.click(screen.getByRole('button', { name: motivo }))
const enviar = () => fireEvent.click(screen.getByRole('button', { name: 'Enviar reporte' }))
const caja = () => screen.getByRole('textbox', { name: /Cuéntanos qué pasó/ }) as HTMLTextAreaElement

beforeEach(() => {
  reportarPublicacion.mockReset()
  reportarUsuario.mockReset()
})
afterEach(() => {
  cleanup()
  document.getElementById('root')?.remove()
})

describe('Reportar una publicación', () => {
  it('la bandera abre los motivos; tras elegir uno se puede escribir (opcional) y enviar', async () => {
    reportarPublicacion.mockResolvedValue(undefined)
    montar()
    fireEvent.click(bandera())
    expect(screen.getByRole('dialog', { name: 'Reportar' })).toBeTruthy()
    expect(screen.getByText('¿Por qué quieres reportar esta publicación?')).toBeTruthy()

    elegir(/Estafa o fraude/)
    expect(screen.getByText('Estafa o fraude')).toBeTruthy()
    expect(caja().maxLength).toBe(300)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Volver a los motivos' }))
    fireEvent.change(caja(), { target: { value: 'Pide pago por adelantado' } })
    expect(screen.getByText('24/300')).toBeTruthy()
    enviar()

    expect(await screen.findByRole('heading', { name: 'Gracias por avisarnos' })).toBeTruthy()
    expect(reportarPublicacion).toHaveBeenCalledWith('p1', 'fraude', 'Pide pago por adelantado')
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(bandera())
  })

  it('sin texto envía solo el motivo, y «volver» deja cambiarlo', async () => {
    reportarPublicacion.mockResolvedValue(undefined)
    montar()
    fireEvent.click(bandera())
    elegir(/Spam/)
    fireEvent.click(screen.getByRole('button', { name: 'Volver a los motivos' }))
    elegir(/Otro motivo/)
    enviar()
    await screen.findByRole('heading', { name: 'Gracias por avisarnos' })
    expect(reportarPublicacion).toHaveBeenCalledWith('p1', 'otro', '')
  })

  it('en el paso del texto no se pierde lo escrito: tocar fuera no cierra y «atrás» vuelve a los motivos', () => {
    montar()
    fireEvent.click(bandera())
    elegir(/Spam/)
    fireEvent.change(caja(), { target: { value: 'Lo vi repetido' } })
    fireEvent.click(screen.getByRole('dialog').parentElement as HTMLElement)
    expect(caja().value).toBe('Lo vi repetido')
    act(() => atras.cerrar?.())
    expect(screen.getByText('¿Por qué quieres reportar esta publicación?')).toBeTruthy()
    // Ya en los motivos, un toque fuera tampoco descarta lo escrito
    fireEvent.click(screen.getByRole('dialog').parentElement as HTMLElement)
    elegir(/Spam/)
    expect(caja().value).toBe('Lo vi repetido')
  })

  it('en el paso del texto, sin nada escrito, tocar fuera sí cierra', () => {
    montar()
    fireEvent.click(bandera())
    elegir(/Spam/)
    fireEvent.click(screen.getByRole('dialog').parentElement as HTMLElement)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('si falla muestra el error, no pierde lo escrito y deja reintentar', async () => {
    reportarPublicacion.mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(undefined)
    montar()
    fireEvent.click(bandera())
    elegir(/Spam/)
    fireEvent.change(caja(), { target: { value: 'Lo mismo cinco veces' } })
    enviar()
    const alerta = await screen.findByRole('alert')
    await waitFor(() => expect(document.activeElement).toBe(alerta))
    expect(caja().value).toBe('Lo mismo cinco veces')
    enviar()
    expect(await screen.findByRole('heading', { name: 'Gracias por avisarnos' })).toBeTruthy()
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

  it('mientras envía no se cierra', async () => {
    let terminar = () => {}
    reportarPublicacion.mockReturnValue(new Promise<void>((r) => (terminar = r)))
    montar()
    fireEvent.click(bandera())
    elegir(/Spam/)
    enviar()
    expect(screen.getByRole('button', { name: 'Enviando…' })).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    // Tampoco retrocede a los motivos a mitad del envío
    expect(screen.getByRole('button', { name: 'Enviando…' })).toBeTruthy()
    await act(async () => terminar())
    expect(screen.getByRole('heading', { name: 'Gracias por avisarnos' })).toBeTruthy()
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

describe('Reportar un usuario', () => {
  it('usa los motivos de personas y envía al usuario con lo escrito', async () => {
    reportarUsuario.mockResolvedValue(undefined)
    montar(true, <Reportar objetivo={{ tipo: 'usuario', id: 'v9' }}>Reportar usuario</Reportar>)
    fireEvent.click(screen.getByRole('button', { name: 'Reportar usuario' }))
    expect(screen.getByText('¿Por qué quieres reportar a este usuario?')).toBeTruthy()
    elegir(/Acoso, insultos o amenazas/)
    fireEvent.change(caja(), { target: { value: 'Me escribe groserías' } })
    enviar()
    expect(await screen.findByText(/Revisaremos este perfil/)).toBeTruthy()
    expect(reportarUsuario).toHaveBeenCalledWith('v9', 'acoso', 'Me escribe groserías')
    expect(reportarPublicacion).not.toHaveBeenCalled()
  })
})
