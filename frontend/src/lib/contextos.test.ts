import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { borrarFavoritosLocales, useFavoritos } from './favoritos'
import { URL_PRIVACIDAD, URL_TERMINOS } from './legal'
import { useSesion } from './sesion'

describe('contextos', () => {
  it.each([useFavoritos, useSesion])('%o exige su proveedor', (hook) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => hook())).toThrow(/Provider/)
  })

  it('borra los favoritos del usuario eliminado', () => {
    localStorage.setItem('akampar:favoritos:u1', '["a"]')
    borrarFavoritosLocales('u1')
    expect(localStorage.getItem('akampar:favoritos:u1')).toBeNull()
  })

  it('no falla si el almacenamiento no está disponible', () => {
    vi.stubGlobal('localStorage', undefined)
    expect(() => borrarFavoritosLocales('u1')).not.toThrow()
  })

  it('enlaza las páginas legales', () => {
    expect(URL_TERMINOS).toMatch(/\/terminos$/)
    expect(URL_PRIVACIDAD).toMatch(/\/privacidad$/)
  })
})
