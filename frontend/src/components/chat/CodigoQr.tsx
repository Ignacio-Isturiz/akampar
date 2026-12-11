import qrcode from 'qrcode-generator'

/** Un QR dibujado como SVG, nítido a cualquier tamaño. Lleva margen blanco para que la cámara lo lea. */
export function CodigoQr({ contenido, etiqueta }: Readonly<{ contenido: string; etiqueta: string }>) {
  const qr = qrcode(0, 'M')
  qr.addData(contenido)
  qr.make()
  const n = qr.getModuleCount()
  let trazo = ''
  for (let fila = 0; fila < n; fila++) {
    for (let columna = 0; columna < n; columna++) {
      if (qr.isDark(fila, columna)) trazo += `M${columna} ${fila}h1v1h-1z`
    }
  }
  return (
    <svg className="chat-qr" viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={etiqueta} shapeRendering="crispEdges">
      <rect x="-4" y="-4" width={n + 8} height={n + 8} fill="#fff" />
      <path d={trazo} fill="#000" />
    </svg>
  )
}
