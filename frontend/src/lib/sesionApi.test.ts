import { Capacitor } from '@capacitor/core'
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as sesion from './sesionApi'
import { escucharSuspension } from './suspension'

const guardado = new Map<string, string>()
vi.mock('capacitor-secure-storage-plugin', () => ({
  SecureStoragePlugin: { get: vi.fn(), set: vi.fn(), remove: vi.fn() },
}))

const usuario = { id: '1', nombre: 'Ana', correo: 'a@b.com', telefono: null, ciudad: null, proveedor: 'correo' }
const ok = (token = 'acceso', tokenRenovacion: string | null = null) =>
  Response.json({ usuario, token, tokenRenovacion })
const error = (status: number) => Response.json({ detail: 'no', codigo: 'x' }, { status })

let respuestas: Response[]
let peticiones: { url: string; init: RequestInit }[]

function comoApp(es: boolean) {
  vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(es)
}

beforeEach(() => {
  respuestas = []
  peticiones = []
  guardado.clear()
  vi.mocked(SecureStoragePlugin.get).mockImplementation(async ({ key }) => {
    const value = guardado.get(key)
    if (!value) throw new Error('no existe')
    return { value }
  })
  vi.mocked(SecureStoragePlugin.set).mockImplementation(async ({ key, value }) => {
    guardado.set(key, value)
    return { value: true }
  })
  vi.mocked(SecureStoragePlugin.remove).mockImplementation(async ({ key }) => {
    if (!guardado.delete(key)) throw new Error('no existe')
    return { value: true }
  })
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    peticiones.push({ url, init })
    return respuestas.shift() ?? Response.json({})
  })
  comoApp(false)
})
afterEach(async () => {
  vi.useRealTimers()
  await sesion.olvidarTokens()
})

describe('sesión en la web', () => {
  it('renueva con la cookie y la cabecera propia, una sola vez a la vez', async () => {
    respuestas = [ok()]
    const [a, b] = await Promise.all([sesion.renovarSesion(), sesion.renovarSesion()])
    expect(a).toEqual(b)
    expect(peticiones).toHaveLength(1)
    expect(new Headers(peticiones[0].init.headers).get('X-Akampar-Cliente')).toBe('web')
    expect(guardado.size).toBe(0)
  })

  it('avisa cuando la sesión terminó', async () => {
    const aviso = vi.fn()
    const dejar = sesion.escucharExpiracion(aviso)
    respuestas = [error(401)]
    await expect(sesion.apiConSesion('/api/v1/cuenta')).rejects.toMatchObject({ status: 401 })
    expect(aviso).toHaveBeenCalledOnce()
    dejar()
  })

  it('si la cerró una suspensión, avisa el motivo y la da por terminada', async () => {
    const expiro = vi.fn()
    const suspendida = vi.fn()
    const dejar = [sesion.escucharExpiracion(expiro), escucharSuspension(suspendida)]
    respuestas = [Response.json({ detail: 'Suspendida', codigo: 'cuenta_suspendida', motivo: 'Spam', soporte: 's@a.co' }, { status: 423 })]
    await expect(sesion.renovarSesion()).resolves.toBeNull()
    expect(suspendida).toHaveBeenCalledWith({ motivo: 'Spam', soporte: 's@a.co' })
    expect(expiro).toHaveBeenCalledOnce()
    dejar.forEach((d) => d())
  })

  it('reintenta si otra pestaña estaba renovando', async () => {
    vi.useFakeTimers()
    respuestas = [error(409), ok()]
    const promesa = sesion.renovarSesion()
    await vi.runAllTimersAsync()
    await expect(promesa).resolves.toMatchObject({ nombre: 'Ana' })
  })

  it('no cierra la sesión por un error del servidor', async () => {
    respuestas = [error(500)]
    await expect(sesion.renovarSesion()).rejects.toMatchObject({ status: 500 })
  })

  it('renueva el acceso vencido y repite la petición', async () => {
    await sesion.aplicarSesion({ usuario: { ...usuario, proveedor: 'correo' }, token: 'viejo', tokenRenovacion: null })
    respuestas = [error(401), ok('nuevo'), Response.json({ listo: true })]
    await expect(sesion.apiConSesion('/api/v1/cuenta')).resolves.toEqual({ listo: true })
    expect(new Headers(peticiones[2].init.headers).get('Authorization')).toBe('Bearer nuevo')
  })

  it('deja pasar otros errores', async () => {
    respuestas = [ok(), error(400)]
    await expect(sesion.apiConSesion('/api/v1/cuenta')).rejects.toMatchObject({ status: 400 })
  })
})

describe('sesión en la app', () => {
  beforeEach(() => comoApp(true))

  it('guarda el token en el almacenamiento seguro y lo envía al renovar', async () => {
    respuestas = [ok('a', 'r1'), ok('b', 'r2')]
    await sesion.aplicarSesion(await respuestas.shift()!.json())
    await sesion.renovarSesion()
    expect(JSON.parse(String(peticiones[0].init.body))).toEqual({ tokenRenovacion: 'r1' })
    expect(sesion.tipoCliente()).toBe('app')
  })

  it('sin token guardado da la sesión por terminada sin llamar al servidor', async () => {
    const aviso = vi.fn()
    const dejar = sesion.escucharExpiracion(aviso)
    await expect(sesion.renovarSesion()).resolves.toBeNull()
    expect(aviso).toHaveBeenCalledOnce()
    dejar()
    await sesion.cerrarSesion()
    expect(peticiones).toHaveLength(0)
  })

  it('al cerrar borra el token y avisa al servidor', async () => {
    guardado.set('akampar.renovacion', 'r1')
    await sesion.cerrarSesion()
    expect(guardado.size).toBe(0)
    expect(peticiones[0].url).toBe('/api/v1/auth/salir')
  })
})

describe('cierre durante una renovación', () => {
  it.each([[ok()], [error(401)]])('ignora la respuesta que llega tarde', async (tardia) => {
    const aviso = vi.fn()
    const dejar = sesion.escucharExpiracion(aviso)
    respuestas = [tardia]
    const renovacion = sesion.renovarSesion()
    await sesion.olvidarTokens()
    await expect(renovacion).resolves.toBeNull()
    expect(aviso).not.toHaveBeenCalled()
    dejar()
  })
})

describe('respuestas sin cuerpo', () => {
  it('acepta un 204 que anuncia JSON (borrar cuenta, cerrar sesión)', async () => {
    respuestas = [ok(), new Response(null, { status: 204, headers: { 'Content-Type': 'application/json' } })]
    await expect(sesion.apiConSesion('/api/v1/cuenta', { method: 'DELETE' })).resolves.toBeUndefined()
  })
})

describe('comprobar la sesión', () => {
  it('trae el perfil al día, avisa si el panel la cerró y tolera quedarse sin red', async () => {
    const aviso = vi.fn()
    const dejar = sesion.escucharExpiracion(aviso)
    respuestas = [ok(), Response.json({ ...usuario, foto: 'https://fotos/ana.webp' }), error(401), error(401)]
    await expect(sesion.comprobarSesion()).resolves.toEqual({ id: '1', nombre: 'Ana', correo: 'a@b.com', proveedor: 'correo', foto: 'https://fotos/ana.webp' })
    expect(aviso).not.toHaveBeenCalled()
    await expect(sesion.comprobarSesion()).resolves.toBeNull()
    expect(aviso).toHaveBeenCalledOnce()
    vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('sin red')))
    await expect(sesion.comprobarSesion()).resolves.toBeNull()
    expect(aviso).toHaveBeenCalledOnce()
    dejar()
  })
})
