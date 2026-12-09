import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import * as auth from './auth'
import { olvidarTokens } from './sesionApi'

const usuario = { id: '1', nombre: 'Ana', correo: 'ana@correo.com', telefono: null, ciudad: 'Bogotá', proveedor: 'correo' }
const sesion = { usuario, token: 'acceso', tokenRenovacion: null }

let peticiones: { url: string; init: RequestInit }[]
let cuerpo: unknown

beforeEach(() => {
  peticiones = []
  cuerpo = sesion
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    peticiones.push({ url, init })
    return Response.json(cuerpo)
  })
})
afterEach(() => olvidarTokens())

const ultima = () => {
  const { url, init } = peticiones.at(-1)!
  return { url, metodo: init.method, datos: JSON.parse(String(init.body)) }
}

describe('servicio de cuentas', () => {
  it('inicia sesión y quita los datos vacíos del perfil', async () => {
    await expect(auth.iniciarSesion(' ana@correo.com ', 'Segura123')).resolves.toMatchObject({
      nombre: 'Ana',
      telefono: undefined,
    })
    expect(ultima()).toEqual({
      url: '/api/v1/auth/login',
      metodo: 'POST',
      datos: { correo: 'ana@correo.com', contrasena: 'Segura123', cliente: 'web' },
    })
  })

  it('registra, reenvía y confirma el código', async () => {
    cuerpo = { registroId: 'r1' }
    await expect(auth.registrar({} as auth.DatosRegistro)).resolves.toBe('r1')
    await auth.reenviarCodigoRegistro('ana@correo.com', 'r1')
    expect(ultima().datos).toEqual({ correo: 'ana@correo.com', registroId: 'r1' })
    cuerpo = sesion
    await auth.verificarCorreo('r1', '123456')
    expect(ultima().datos).toEqual({ registroId: 'r1', codigo: '123456', cliente: 'web' })
  })

  it('recupera la contraseña en tres pasos', async () => {
    await auth.solicitarRecuperacion('ana@correo.com')
    cuerpo = { token: 't' }
    await expect(auth.verificarCodigoRecuperacion('ana@correo.com', '123456')).resolves.toBe('t')
    await auth.restablecerContrasena('t', 'Nueva1234')
    expect(ultima().url).toBe('/api/v1/auth/recuperar/nueva')
  })

  it('cambia la contraseña y elimina la cuenta con la sesión', async () => {
    await auth.iniciarSesion('ana@correo.com', 'x')
    await auth.cambiarContrasena('Actual123', 'Nueva1234')
    expect(new Headers(peticiones.at(-1)!.init.headers).get('Authorization')).toBe('Bearer acceso')
    await auth.eliminarCuenta('Nueva1234')
    expect(ultima()).toMatchObject({ url: '/api/v1/cuenta', metodo: 'DELETE' })
  })

  it('al ingresar con una cuenta suspendida avisa el motivo y deja pasar el error', async () => {
    const { escucharSuspension } = await import('./suspension')
    const aviso = vi.fn()
    const dejar = escucharSuspension(aviso)
    vi.stubGlobal('fetch', async () =>
      Response.json({ detail: 'Tu cuenta está suspendida.', codigo: 'cuenta_suspendida', motivo: 'Armas' }, { status: 423 }),
    )
    await expect(auth.iniciarSesion('ana@correo.com', 'x')).rejects.toMatchObject({ status: 423 })
    expect(aviso).toHaveBeenCalledWith({ motivo: 'Armas', soporte: 'akampar@akampar.com' })
    dejar()
  })

  it('no ofrece todavía Google ni Apple', async () => {
    expect(auth.SOCIAL_DISPONIBLE).toBe(false)
    await expect(auth.entrarConProveedor('google')).rejects.toMatchObject({ status: 503 })
  })

  it('traduce los errores a mensajes legibles', () => {
    expect(auth.mensajeDeError(new ApiError(400, 'detalle', null))).toBe('detalle')
    expect(auth.mensajeDeError(new ApiError(503, 'sin cupo', { codigo: 'limite_correos' }))).toBe('sin cupo')
    expect(auth.mensajeDeError(new ApiError(500, 'Internal Server Error', 'texto'))).toContain('Algo salió mal')
    expect(auth.mensajeDeError(new TypeError('red'))).toContain('conectarnos')
    expect(auth.mensajeDeError(new Error('x'))).toContain('Algo salió mal')
  })

  it('lee los datos del error', () => {
    expect(auth.datoDeError(new ApiError(403, 'x', { registroId: 'r' }), 'registroId')).toBe('r')
    expect(auth.datoDeError(new ApiError(400, 'x', { codigo: null }), 'codigo')).toBeUndefined()
    expect(auth.datoDeError(new ApiError(400, 'x', null), 'codigo')).toBeUndefined()
    expect(auth.datoDeError(new Error('x'), 'codigo')).toBeUndefined()
  })
})
