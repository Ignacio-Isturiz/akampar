/**
 * Ciudades sugeridas en el registro (autocompletar). Si la del usuario no está, puede
 * escribirla y confirmarla. Sirven para mostrar equipo «cerca de ti» sin pedir el
 * permiso de ubicación del teléfono. Cuando el backend tenga un catálogo de municipios
 * (DANE), esta lista se reemplaza por una búsqueda.
 */
export const CIUDADES = [
  { id: 'bogota', nombre: 'Bogotá', departamento: 'Bogotá D.C.' },
  { id: 'medellin', nombre: 'Medellín', departamento: 'Antioquia' },
  { id: 'cali', nombre: 'Cali', departamento: 'Valle del Cauca' },
  { id: 'barranquilla', nombre: 'Barranquilla', departamento: 'Atlántico' },
  { id: 'cartagena', nombre: 'Cartagena', departamento: 'Bolívar' },
  { id: 'bucaramanga', nombre: 'Bucaramanga', departamento: 'Santander' },
  { id: 'cucuta', nombre: 'Cúcuta', departamento: 'Norte de Santander' },
  { id: 'pereira', nombre: 'Pereira', departamento: 'Risaralda' },
  { id: 'manizales', nombre: 'Manizales', departamento: 'Caldas' },
  { id: 'armenia', nombre: 'Armenia', departamento: 'Quindío' },
  { id: 'ibague', nombre: 'Ibagué', departamento: 'Tolima' },
  { id: 'santa-marta', nombre: 'Santa Marta', departamento: 'Magdalena' },
  { id: 'villavicencio', nombre: 'Villavicencio', departamento: 'Meta' },
  { id: 'pasto', nombre: 'Pasto', departamento: 'Nariño' },
  { id: 'neiva', nombre: 'Neiva', departamento: 'Huila' },
  { id: 'tunja', nombre: 'Tunja', departamento: 'Boyacá' },
  { id: 'popayan', nombre: 'Popayán', departamento: 'Cauca' },
  { id: 'monteria', nombre: 'Montería', departamento: 'Córdoba' },
  { id: 'valledupar', nombre: 'Valledupar', departamento: 'Cesar' },
  { id: 'sincelejo', nombre: 'Sincelejo', departamento: 'Sucre' },
  { id: 'riohacha', nombre: 'Riohacha', departamento: 'La Guajira' },
  { id: 'florencia', nombre: 'Florencia', departamento: 'Caquetá' },
  { id: 'yopal', nombre: 'Yopal', departamento: 'Casanare' },
  { id: 'quibdo', nombre: 'Quibdó', departamento: 'Chocó' },
  { id: 'san-andres', nombre: 'San Andrés', departamento: 'San Andrés y Providencia' },
  { id: 'leticia', nombre: 'Leticia', departamento: 'Amazonas' },
  { id: 'mocoa', nombre: 'Mocoa', departamento: 'Putumayo' },
  { id: 'arauca', nombre: 'Arauca', departamento: 'Arauca' },
  { id: 'chia', nombre: 'Chía', departamento: 'Cundinamarca' },
  { id: 'zipaquira', nombre: 'Zipaquirá', departamento: 'Cundinamarca' },
  { id: 'soacha', nombre: 'Soacha', departamento: 'Cundinamarca' },
  { id: 'envigado', nombre: 'Envigado', departamento: 'Antioquia' },
  { id: 'rionegro', nombre: 'Rionegro', departamento: 'Antioquia' },
  { id: 'bello', nombre: 'Bello', departamento: 'Antioquia' },
  { id: 'palmira', nombre: 'Palmira', departamento: 'Valle del Cauca' },
  { id: 'san-gil', nombre: 'San Gil', departamento: 'Santander' },
] as const

export type CiudadId = (typeof CIUDADES)[number]['id']

/** Nombre para mostrar: el de la lista si es un id conocido, o el texto que escribió. */
export function nombreCiudad(id: string | undefined): string | undefined {
  if (!id) return undefined
  return CIUDADES.find((c) => c.id === id)?.nombre ?? id
}

/** Minúsculas y sin tildes, para comparar lo que se escribe con la lista. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

/** Hasta `max` ciudades que coinciden: primero las que empiezan por el texto. */
export function buscarCiudades(texto: string, max = 5) {
  const q = normalizar(texto)
  if (!q) return CIUDADES.slice(0, max)
  const empieza = CIUDADES.filter((c) => normalizar(c.nombre).startsWith(q))
  const contiene = CIUDADES.filter(
    (c) => !empieza.includes(c) && (normalizar(c.nombre).includes(q) || normalizar(c.departamento).includes(q)),
  )
  return [...empieza, ...contiene].slice(0, max)
}

/** Ciudad de la lista cuyo nombre coincide exactamente (sin tildes ni mayúsculas). */
export function ciudadExacta(texto: string) {
  const q = normalizar(texto)
  return CIUDADES.find((c) => normalizar(c.nombre) === q)
}
