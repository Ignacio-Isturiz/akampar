/** Esqueletos de carga: se muestran mientras llega el código o los datos de una pantalla. */

export function EsqueletoTarjetas({ cantidad = 4 }: { cantidad?: number }) {
  return (
    <div className="esq-rejilla" aria-hidden>
      {Array.from({ length: cantidad }, (_, i) => (
        <div key={i} className="esq-tarjeta">
          <div className="esq esq-tarjeta__foto" />
          <div className="esq esq-linea" />
          <div className="esq esq-linea esq-linea--corta" />
        </div>
      ))}
    </div>
  )
}

/** Fallback de ruta (Suspense): cabecera de página + tarjetas. */
export function EsqueletoPagina() {
  return (
    <div className="contenedor esq-pagina" role="status" aria-busy="true" aria-label="Cargando">
      <div className="esq esq-titulo" aria-hidden />
      <div className="esq esq-bloque" aria-hidden />
      <EsqueletoTarjetas />
      <span className="sr-only">Cargando…</span>
    </div>
  )
}

/** Fallback de las pantallas de cuenta: título y campos. */
export function EsqueletoFormulario() {
  return (
    <div className="esq-formulario" role="status" aria-busy="true" aria-label="Cargando">
      <div className="esq esq-titulo" aria-hidden />
      <div className="esq esq-campo" aria-hidden />
      <div className="esq esq-campo" aria-hidden />
      <div className="esq esq-campo" aria-hidden />
      <span className="sr-only">Cargando…</span>
    </div>
  )
}
