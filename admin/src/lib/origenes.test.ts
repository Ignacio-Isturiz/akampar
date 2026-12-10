import { describe, expect, it } from 'vitest'
import { resumenOrigenes } from './usuarios'

describe('de dónde llega la gente', () => {
  it('muestra cada canal con su cantidad y porcentaje', () => {
    expect(resumenOrigenes([{ canal: 'amigo', total: 3 }, { canal: 'tiktok', total: 1 }])).toBe(
      'Un amigo 3 (75 %) · TikTok 1 (25 %)',
    )
  })

  it('sin respuestas queda vacío', () => {
    expect(resumenOrigenes([])).toBe('')
  })
})
