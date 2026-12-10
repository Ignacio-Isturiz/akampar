import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  alCambiarChats,
  bloquear,
  chatsSinLeer,
  codigoDeQr,
  codigoEntrega,
  confirmarEntrega,
  contenidoQr,
  contraofertar,
  diaDe,
  enviarMensaje,
  errorDeMonto,
  horaDe,
  iniciarChat,
  listarChats,
  reportarChat,
  responderOferta,
  rotuloOferta,
  textoEstado,
  tiempoRestante,
  verChat,
  type Oferta,
} from './chat'

const { apiConSesion } = vi.hoisted(() => ({ apiConSesion: vi.fn() }))
vi.mock('./sesionApi', () => ({ apiConSesion }))

const ultima = () => apiConSesion.mock.lastCall as [string, RequestInit?]
const cuerpo = () => JSON.parse(ultima()[1]!.body as string)

const oferta = (cambios: Partial<Oferta> = {}): Oferta => ({
  id: 'o1',
  monto: 80_000,
  precioPublicado: 100_000,
  mia: false,
  estado: 'pendiente',
  venceEn: '2026-12-10T12:00:00Z',
  ...cambios,
})
const AHORA = Date.parse('2026-12-09T12:00:00Z')

beforeEach(() => {
  apiConSesion.mockReset()
  apiConSesion.mockResolvedValue(undefined)
})

describe('lectura', () => {
  it('pide la lista, el contador y el código de entrega', async () => {
    apiConSesion.mockResolvedValueOnce([]).mockResolvedValueOnce({ total: 3 })
    expect(await listarChats()).toEqual([])
    expect(await chatsSinLeer()).toBe(3)
    await codigoEntrega('c 1')
    expect(ultima()[0]).toBe('/api/v1/conversaciones/c%201/entrega')
  })

  it('abrir un chat avisa para refrescar el punto de mensajes, y de nuevo solo si llega algo', async () => {
    const oyente = vi.fn()
    const dejar = alCambiarChats(oyente)
    const chat = { id: 'c1', mensajes: [{ id: 1 }] }
    apiConSesion.mockResolvedValue(chat)
    expect(await verChat('c1')).toEqual(chat)
    await verChat('c1')
    expect(oyente).toHaveBeenCalledOnce()
    apiConSesion.mockResolvedValue({ id: 'c1', mensajes: [{ id: 1 }, { id: 2 }] })
    await verChat('c1')
    expect(oyente).toHaveBeenCalledTimes(2)
    dejar()
  })
})

describe('acciones', () => {
  it('empieza un chat y devuelve su id', async () => {
    apiConSesion.mockResolvedValue({ id: 'c9' })
    expect(await iniciarChat({ publicacionId: 'p1', monto: 5 })).toBe('c9')
    expect(ultima()[0]).toBe('/api/v1/conversaciones')
    expect(cuerpo()).toEqual({ publicacionId: 'p1', monto: 5 })
  })

  it('envía mensajes, contraofertas, respuestas y el código', async () => {
    await enviarMensaje('c1', 'hola')
    expect([ultima()[0], cuerpo()]).toEqual(['/api/v1/conversaciones/c1/mensajes', { texto: 'hola' }])
    await contraofertar('c1', 90)
    expect([ultima()[0], cuerpo()]).toEqual(['/api/v1/conversaciones/c1/ofertas', { monto: 90 }])
    await responderOferta('c1', 'o1', 'aceptar')
    expect(ultima()).toEqual(['/api/v1/conversaciones/c1/ofertas/o1/aceptar', { method: 'POST', body: undefined }])
    await confirmarEntrega('c1', '123456')
    expect(cuerpo()).toEqual({ codigo: '123456' })
  })

  it('reporta el chat y bloquea o desbloquea', async () => {
    await reportarChat('c1', 'acoso', '  ')
    expect(cuerpo()).toEqual({ motivo: 'acoso', detalle: null })
    await bloquear('u2', true)
    expect(ultima()).toEqual(['/api/v1/cuenta/bloqueos/u2', { method: 'PUT', body: undefined }])
    await bloquear('u2', false)
    expect(ultima()[1]!.method).toBe('DELETE')
  })
})

describe('código QR de entrega', () => {
  it('solo reconoce los QR de Akampar con 6 números', () => {
    expect(codigoDeQr(contenidoQr('004211'))).toBe('004211')
    expect(codigoDeQr('https://otro.sitio')).toBeNull()
    expect(codigoDeQr('akampar-entrega:12')).toBeNull()
  })
})

describe('textos', () => {
  it('cuenta el tiempo que queda', () => {
    expect(tiempoRestante('2026-12-10T11:05:00Z', AHORA)).toBe('23 h 5 min')
    expect(tiempoRestante('2026-12-09T12:48:00Z', AHORA)).toBe('48 min')
    expect(tiempoRestante('2026-12-09T12:00:30Z', AHORA)).toBe('menos de 1 min')
  })

  it('describe la oferta según su estado y de quién es', () => {
    expect(textoEstado(oferta(), AHORA)).toBe('Responde · quedan 24 h 0 min')
    expect(textoEstado(oferta({ mia: true }), AHORA)).toBe('Esperando respuesta · quedan 24 h 0 min')
    expect(textoEstado(oferta({ estado: 'rechazada' }), AHORA)).toBe('Rechazada')
    expect(rotuloOferta(oferta(), 'Ana María')).toBe('Oferta de Ana')
    expect(rotuloOferta(oferta({ mia: true }), 'Ana')).toBe('Tu oferta')
  })

  it('valida el monto', () => {
    expect(errorDeMonto(0, 100)).toBe('Escribe cuánto quieres ofrecer')
    expect(errorDeMonto(101, 100)).toMatch(/No puede superar/)
    expect(errorDeMonto(100, 100)).toBe('')
  })

  it('separa el hilo por días', () => {
    const ahora = new Date(2026, 11, 9, 15)
    expect(diaDe(new Date(2026, 11, 9, 1).toISOString(), ahora)).toBe('Hoy')
    expect(diaDe(new Date(2026, 11, 8, 23).toISOString(), ahora)).toBe('Ayer')
    expect(diaDe(new Date(2026, 11, 1).toISOString(), ahora)).toBe('1 de diciembre')
    expect(horaDe(new Date(2026, 11, 9, 15, 7).toISOString())).toMatch(/3:07/)
  })
})
