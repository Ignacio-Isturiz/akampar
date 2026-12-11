/** Filtro básico de catálogo prohibido (Apple 1.2 / Google UGC). La moderación real va en el backend. */
const TERMINOS = [
  'armas? de fuego',
  'pistolas?',
  'revolver',
  'revólver',
  'rifles?',
  'municion(?:es)?',
  'munición',
  'marihuana',
  'cocaina',
  'cocaína',
  'drogas?',
  'falsificad[oa]s?',
  'replicas? de marca',
  'réplicas? de marca',
]

export const PROHIBIDO = new RegExp(String.raw`\b(${TERMINOS.join('|')})\b`, 'i')
