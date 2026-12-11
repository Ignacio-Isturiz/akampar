import { describe, expect, it } from 'vitest'
import { sinBarraFinal } from './url'

describe('sinBarraFinal', () => {
  it('quita todas las barras del final y deja las demás', () => {
    expect(sinBarraFinal('https://akampar.com//')).toBe('https://akampar.com')
    expect(sinBarraFinal('https://akampar.com/a/b')).toBe('https://akampar.com/a/b')
    expect(sinBarraFinal('/')).toBe('')
    expect(sinBarraFinal('')).toBe('')
  })
})
