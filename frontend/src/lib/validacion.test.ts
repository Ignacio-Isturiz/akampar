import { describe, expect, it } from 'vitest'
import {
  destinoSeguro,
  formatearTelefono,
  ocultarCorreo,
  soloDigitosTelefono,
  validarCodigo,
  validarConfirmacion,
  validarContrasenaNueva,
  validarCorreo,
  validarNombre,
  validarTelefono,
} from './validacion'

describe('validaciones de los formularios', () => {
  it.each([
    [validarCorreo, 'ana@correo.com'],
    [validarNombre, 'Ana María'],
    [validarTelefono, '300 123 4567'],
    [validarContrasenaNueva, 'Segura123*'],
    [validarCodigo, '123456'],
  ])('%o acepta «%s»', (validar, valor) => {
    expect(validar(valor)).toBeUndefined()
  })

  it.each([
    [validarCorreo, ''],
    [validarCorreo, 'ana@correo'],
    [validarNombre, ''],
    [validarNombre, 'A'],
    [validarNombre, 'a'.repeat(61)],
    [validarNombre, 'Ana123'],
    [validarTelefono, ''],
    [validarTelefono, '300'],
    [validarTelefono, '1234567890'],
    [validarContrasenaNueva, ''],
    [validarContrasenaNueva, 'corta'],
    [validarContrasenaNueva, 'sinmayuscula1*'],
    [validarContrasenaNueva, 'SinEspecial123'],
    [validarContrasenaNueva, 'Con espacio123'],
    [validarCodigo, ''],
    [validarCodigo, '12a456'],
  ])('%o rechaza «%s»', (validar, valor) => {
    expect(validar(valor)).toEqual(expect.any(String))
  })

  it('comprueba que las contraseñas coincidan', () => {
    expect(validarConfirmacion('Segura123', '')).toBeDefined()
    expect(validarConfirmacion('Segura123', 'otra')).toBeDefined()
    expect(validarConfirmacion('Segura123', 'Segura123')).toBeUndefined()
  })

  it('normaliza y formatea el teléfono', () => {
    expect(soloDigitosTelefono('+57 300-123-4567')).toBe('3001234567')
    expect(formatearTelefono('3001234567')).toBe('300 123 4567')
  })

  it('oculta el correo', () => {
    expect(ocultarCorreo('juan@correo.com')).toBe('ju•••@correo.com')
    expect(ocultarCorreo('sin-arroba')).toBe('sin-arroba')
  })
})

describe('destinoSeguro (evita redirecciones abiertas)', () => {
  it('conserva las rutas internas', () => {
    expect(destinoSeguro('/favoritos')).toBe('/favoritos')
  })

  it.each([null, undefined, '', 'https://malo.example', '//malo.example', '/\\malo.example'])('rechaza %s', (v) => {
    expect(destinoSeguro(v, '/inicio')).toBe('/inicio')
  })
})
