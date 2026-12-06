import { afterEach, describe, expect, it, vi } from 'vitest'
import { guardarPermisoIA, leerPermisoIA } from './permisoIA'

describe('permiso de IA', () => {
  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('empieza sin decidir', () => {
    expect(leerPermisoIA()).toBeNull()
  })

  it('recuerda la decisión', () => {
    guardarPermisoIA('si')
    expect(leerPermisoIA()).toBe('si')
    guardarPermisoIA('no')
    expect(leerPermisoIA()).toBe('no')
  })

  it('ignora valores raros', () => {
    localStorage.setItem('akampar:permiso-ia', 'tal vez')
    expect(leerPermisoIA()).toBeNull()
  })

  it('sin almacenamiento no falla', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado')
    })
    expect(leerPermisoIA()).toBeNull()
    expect(() => guardarPermisoIA('si')).not.toThrow()
  })
})
