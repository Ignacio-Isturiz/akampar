import { describe, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import { avisarSiSuspendida, escucharSuspension, suspensionDe } from './suspension'

const suspendida = (cuerpo: unknown) => new ApiError(423, 'Suspendida', cuerpo)

describe('suspensionDe', () => {
  it('lee el motivo y el correo de soporte del cuerpo', () => {
    expect(suspensionDe(suspendida({ motivo: 'Spam', soporte: 'ayuda@akampar.com' }))).toEqual({
      motivo: 'Spam',
      soporte: 'ayuda@akampar.com',
    })
  })
  it('sin motivo ni soporte usa valores seguros', () => {
    expect(suspensionDe(suspendida({ motivo: '   ' }))).toEqual({ motivo: null, soporte: 'akampar@akampar.com' })
    expect(suspensionDe(suspendida(null))).toEqual({ motivo: null, soporte: 'akampar@akampar.com' })
  })
  it('no confunde otros errores con una suspensión', () => {
    expect(suspensionDe(new ApiError(401, 'No', {}))).toBeNull()
    expect(suspensionDe(new Error('sin red'))).toBeNull()
  })
})

describe('avisarSiSuspendida', () => {
  it('avisa a quien escucha solo si es una suspensión, y se puede dejar de escuchar', () => {
    const oyente = vi.fn()
    const dejar = escucharSuspension(oyente)
    expect(avisarSiSuspendida(new ApiError(500, 'x', null))).toBe(false)
    expect(oyente).not.toHaveBeenCalled()
    expect(avisarSiSuspendida(suspendida({ motivo: 'Armas' }))).toBe(true)
    expect(oyente).toHaveBeenCalledWith({ motivo: 'Armas', soporte: 'akampar@akampar.com' })
    dejar()
    avisarSiSuspendida(suspendida({}))
    expect(oyente).toHaveBeenCalledOnce()
  })
})
