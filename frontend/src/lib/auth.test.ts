import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import * as auth from './auth'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

/** Resuelve la espera simulada del servicio. */
async function resolver<T>(promesa: Promise<T>): Promise<T> {
  const resultado = promesa.then(
    (valor) => ({ valor }),
    (error: unknown) => ({ error }),
  )
  await vi.runAllTimersAsync()
  const r = await resultado
  if ('error' in r) throw r.error
  return r.valor
}

describe('servicio de cuentas simulado', () => {
  it('registra, verifica el correo y permite iniciar sesión con los mismos datos', async () => {
    await resolver(
      auth.registrar({
        nombre: ' Ana ',
        correo: 'Ana@Correo.com',
        telefono: '3001234567',
        ciudad: 'Bogotá',
        contrasena: 'Segura123',
        aceptaTerminos: '2026-01-01',
      }),
    )

    await expect(resolver(auth.verificarCorreo('ana@correo.com', auth.CODIGO_SIMULADO))).resolves.toMatchObject({
      nombre: 'Ana',
      ciudad: 'Bogotá',
    })
    await expect(resolver(auth.iniciarSesion('ana@correo.com', 'x'))).resolves.toMatchObject({ nombre: 'Ana' })
  })

  it('crea un nombre a partir del correo cuando no hubo registro', async () => {
    await expect(resolver(auth.iniciarSesion('luis.perez@correo.com', 'x'))).resolves.toMatchObject({
      nombre: 'Luis perez',
    })
    await expect(resolver(auth.verificarCorreo('eva@correo.com', auth.CODIGO_SIMULADO))).resolves.toMatchObject({
      nombre: 'Eva',
    })
  })

  it.each(['google', 'apple'] as const)('entra con %s', async (proveedor) => {
    await expect(resolver(auth.entrarConProveedor(proveedor))).resolves.toMatchObject({ proveedor })
  })

  it.each([
    ['credenciales incorrectas', () => auth.iniciarSesion('error@akampar.com', 'x'), 401],
    ['correo sin verificar', () => auth.iniciarSesion('sinverificar@akampar.com', 'x'), 403],
    ['correo en uso', () => auth.registrar({ correo: 'existe@akampar.com' } as auth.DatosRegistro), 409],
    ['código de correo errado', () => auth.verificarCorreo('a@b.com', '000000'), 400],
    ['código de recuperación errado', () => auth.verificarCodigoRecuperacion('a@b.com', '000000'), 400],
    ['contraseña actual errada', () => auth.cambiarContrasena('incorrecta', 'x'), 400],
    ['borrar cuenta con contraseña errada', () => auth.eliminarCuenta('incorrecta'), 400],
  ])('falla con %s', async (_caso, accion: () => Promise<unknown>, status) => {
    await expect(resolver(accion())).rejects.toMatchObject({ status })
  })

  it('completa las operaciones válidas', async () => {
    await expect(resolver(auth.reenviarCodigo('a@b.com', 'verificacion'))).resolves.toBeUndefined()
    await expect(resolver(auth.solicitarRecuperacion('a@b.com'))).resolves.toBeUndefined()
    await expect(resolver(auth.verificarCodigoRecuperacion('a@b.com', auth.CODIGO_SIMULADO))).resolves.toEqual(
      expect.any(String),
    )
    await expect(resolver(auth.restablecerContrasena('token', 'x'))).resolves.toBeUndefined()
    await expect(resolver(auth.cambiarContrasena('actual', 'x'))).resolves.toBeUndefined()
    await expect(resolver(auth.eliminarCuenta())).resolves.toBeUndefined()
  })

  it('traduce los errores a mensajes legibles', () => {
    expect(auth.mensajeDeError(new ApiError(400, 'detalle', null))).toBe('detalle')
    expect(auth.mensajeDeError(new TypeError('red'))).toContain('conectarnos')
    expect(auth.mensajeDeError(new Error('x'))).toContain('Algo salió mal')
  })

  it('extrae el código de error', () => {
    expect(auth.codigoDeError(new ApiError(403, 'x', { codigo: auth.CORREO_NO_VERIFICADO }))).toBe(
      auth.CORREO_NO_VERIFICADO,
    )
    expect(auth.codigoDeError(new ApiError(400, 'x', null))).toBeUndefined()
    expect(auth.codigoDeError(new Error('x'))).toBeUndefined()
  })
})
