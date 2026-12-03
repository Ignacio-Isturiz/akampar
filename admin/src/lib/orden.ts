/** Cálculos para reordenar listas arrastrando. */

/** Copia de la lista con el elemento `id` colocado en `indice`. */
export function colocar<T extends { id: string }>(filas: T[], id: string, indice: number): T[] {
  const movida = filas.find((f) => f.id === id)
  if (!movida) return filas
  const resto = filas.filter((f) => f !== movida)
  resto.splice(Math.max(0, Math.min(indice, resto.length)), 0, movida)
  return resto
}

/** Índice de destino: cuántos de los demás elementos tienen su punto medio por encima del puntero. */
export const destino = (medios: number[], y: number) => medios.filter((medio) => medio < y).length
