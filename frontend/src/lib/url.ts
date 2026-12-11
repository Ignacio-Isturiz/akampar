/** Quita las barras finales. Sin expresión regular: `/\/+$/` retrocede de forma cuadrática. */
export function sinBarraFinal(url: string): string {
  let fin = url.length
  while (url[fin - 1] === '/') fin -= 1
  return url.slice(0, fin)
}
