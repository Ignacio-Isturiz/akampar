import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import type { Conversacion as Chat, Oferta } from '../lib/chat'
import { Conversacion } from './chat/Conversacion'

const api = vi.hoisted(() => ({
  verChat: vi.fn(),
  enviarMensaje: vi.fn(),
  contraofertar: vi.fn(),
  responderOferta: vi.fn(),
  bloquear: vi.fn(),
  codigoEntrega: vi.fn(),
  confirmarEntrega: vi.fn(),
  escanearEnApp: vi.fn(),
  escanerNativo: vi.fn(),
  leerEnWeb: vi.fn(),
}))
vi.mock('../lib/chat', async (original) => ({ ...(await original<typeof import('../lib/chat')>()), ...api }))
vi.mock('../lib/escaner', () => ({
  escanearEnApp: api.escanearEnApp,
  escanerNativo: api.escanerNativo,
  leerEnWeb: api.leerEnWeb,
}))
vi.mock('../lib/sesion', () => ({ useSesion: () => ({ usuario: { id: 'yo' } }) }))
vi.mock('../lib/botonAtras', () => ({ cerrarConAtras: () => () => {} }))

const enUnDia = () => new Date(Date.now() + 86_400_000).toISOString()

const oferta = (cambios: Partial<Oferta> = {}): Oferta => ({
  id: 'o1',
  monto: 80_000,
  precioPublicado: 100_000,
  mia: false,
  estado: 'pendiente',
  venceEn: enUnDia(),
  ...cambios,
})

function chat(cambios: Partial<Chat> = {}, conOferta?: Oferta): Chat {
  const base = { mio: false, creadoEn: new Date().toISOString(), oferta: null }
  return {
    id: 'c1',
    soy: 'vendedor',
    con: { id: 'u2', nombre: 'Ana Ruiz', foto: null },
    producto: { id: 'p1', titulo: 'Carpa', precio: 100_000, foto: null, situacion: 'disponible', aceptaOfertas: true },
    mensajes: [
      { ...base, id: 1, tipo: 'texto', texto: 'Hola' },
      ...(conOferta ? [{ ...base, id: 2, tipo: 'oferta' as const, texto: '', oferta: conOferta }] : []),
    ],
    acuerdo: null,
    bloqueada: false,
    puedeEscribir: true,
    puedeOfertar: false,
    ...cambios,
  }
}

async function montar(datos: Chat) {
  api.verChat.mockResolvedValue(datos)
  const raiz = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'root' }))
  render(
    <MemoryRouter initialEntries={['/chat/c1']}>
      <Routes>
        <Route path="/chat/:id" element={<Conversacion id="c1" />} />
      </Routes>
    </MemoryRouter>,
    { container: raiz },
  )
  await screen.findByRole('log')
}

const pulsar = (nombre: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole('button', { name: nombre })))

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset().mockResolvedValue(undefined)
  api.escanerNativo.mockReturnValue(false)
})
afterEach(() => {
  cleanup()
  document.getElementById('root')?.remove()
})

describe('Conversación', () => {
  it('una oferta recibida se acepta o se rechaza', async () => {
    await montar(chat({}, oferta()))
    expect(screen.getByText('Oferta de Ana')).toBeTruthy()
    await pulsar('Aceptar')
    expect(api.responderOferta).toHaveBeenCalledWith('c1', 'o1', 'aceptar')
    await pulsar('Rechazar')
    expect(api.responderOferta).toHaveBeenLastCalledWith('c1', 'o1', 'rechazar')
  })

  it('contraofertar valida el valor y muestra el error del servidor', async () => {
    await montar(chat({}, oferta()))
    await pulsar('Contraofertar')
    const campo = screen.getByLabelText('Tu valor')
    const enviar = () => pulsar('Enviar contraoferta')
    await enviar()
    expect(screen.getByRole('alert').textContent).toBe('Escribe cuánto quieres ofrecer')
    fireEvent.change(campo, { target: { value: '90000' } })
    api.contraofertar.mockRejectedValueOnce(new ApiError(409, 'x', { codigo: 'no_disponible', detail: 'Ya no está.' }))
    await enviar()
    expect(screen.getByRole('alert')).toBeTruthy()
    await enviar()
    expect(api.contraofertar).toHaveBeenLastCalledWith('c1', 90_000)
    expect(screen.queryByLabelText('Tu valor')).toBeNull()
  })

  it('la oferta propia se puede retirar y no se puede aceptar', async () => {
    await montar(chat({ soy: 'comprador' }, oferta({ mia: true })))
    expect(screen.queryByRole('button', { name: 'Aceptar' })).toBeNull()
    await pulsar('Retirar oferta')
    expect(api.responderOferta).toHaveBeenCalledWith('c1', 'o1', 'retirar')
  })

  it('envía un mensaje; si falla conserva lo escrito', async () => {
    api.enviarMensaje.mockRejectedValueOnce(new Error('sin red'))
    await montar(chat())
    const campo = screen.getByLabelText<HTMLInputElement>('Escribe un mensaje')
    fireEvent.change(campo, { target: { value: 'Buenas' } })
    await pulsar('Enviar mensaje')
    expect(campo.value).toBe('Buenas')
    expect(screen.getByRole('alert')).toBeTruthy()
    await pulsar('Enviar mensaje')
    expect(api.enviarMensaje).toHaveBeenLastCalledWith('c1', 'Buenas')
    expect(campo.value).toBe('')
  })

  it('quien vende muestra el QR y el número', async () => {
    api.codigoEntrega.mockResolvedValue({ codigo: '123456', venceEn: enUnDia() })
    await montar(chat({ acuerdo: oferta({ estado: 'aceptada' }) }))
    await pulsar('Entregar: mostrar código')
    expect(await screen.findByRole('img', { name: 'Código QR de la entrega' })).toBeTruthy()
    expect(screen.getByText('1 2 3 4 5 6')).toBeTruthy()
  })

  const comprando = () => chat({ soy: 'comprador', acuerdo: oferta({ estado: 'aceptada' }) })

  it('en la app confirma escaneando, rechaza un QR ajeno y cerrar el escáner no es un error', async () => {
    api.escanerNativo.mockReturnValue(true)
    api.escanearEnApp
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce('https://otra.cosa')
      .mockResolvedValueOnce('akampar-entrega:654321')
    await montar(comprando())
    await pulsar('Recibir: escanear código')
    expect(screen.queryByRole('alert')).toBeNull()
    await pulsar('Recibir: escanear código')
    expect(screen.getByRole('alert').textContent).toMatch(/no es un código de entrega/)
    expect(api.confirmarEntrega).not.toHaveBeenCalled()
    await pulsar('Recibir: escanear código')
    expect(api.confirmarEntrega).toHaveBeenCalledWith('c1', '654321')
  })

  it('en la web abre la cámara en una hoja y la apaga al cancelar o al leer', async () => {
    const apagar = vi.fn()
    api.leerEnWeb.mockReturnValue(apagar)
    await montar(comprando())
    await pulsar('Recibir: escanear código')
    await pulsar('Cancelar')
    expect(apagar).toHaveBeenCalledOnce()
    await pulsar('Recibir: escanear código')
    const alLeer = api.leerEnWeb.mock.lastCall![1] as (texto: string) => void
    await act(async () => alLeer('akampar-entrega:111222'))
    expect(api.confirmarEntrega).toHaveBeenCalledWith('c1', '111222')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sin cámara deja escribir el código', async () => {
    api.leerEnWeb.mockReturnValue(() => {})
    await montar(comprando())
    await pulsar('Recibir: escanear código')
    const alFallar = api.leerEnWeb.mock.lastCall![2] as () => void
    await act(async () => alFallar())
    fireEvent.change(screen.getByLabelText('Código de 6 números'), { target: { value: '12a3456' } })
    await pulsar('Confirmar')
    expect(api.confirmarEntrega).toHaveBeenCalledWith('c1', '123456')
  })

  it('cancelar el acuerdo pide confirmación', async () => {
    await montar(chat({ acuerdo: oferta({ estado: 'aceptada' }) }))
    await pulsar('Cancelar acuerdo')
    expect(api.responderOferta).not.toHaveBeenCalled()
    await pulsar('Sí, cancelar')
    expect(api.responderOferta).toHaveBeenCalledWith('c1', 'o1', 'cancelar')
  })

  it('permite bloquear y, estando bloqueado, desbloquear', async () => {
    await montar(chat())
    await pulsar('Más opciones')
    expect(screen.getByRole('button', { name: 'Reportar usuario' })).toBeTruthy()
    await pulsar('Bloquear usuario')
    expect(api.bloquear).toHaveBeenCalledWith('u2', true)
    cleanup()
    document.getElementById('root')?.remove()
    await montar(chat({ bloqueada: true, puedeEscribir: false }))
    expect(screen.queryByLabelText('Escribe un mensaje')).toBeNull()
    await pulsar('Desbloquear')
    expect(api.bloquear).toHaveBeenLastCalledWith('u2', false)
  })
})
