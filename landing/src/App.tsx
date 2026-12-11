import { resolverRuta } from './routes'

/** Cada página se prerenderiza a su propio HTML; en el cliente solo se hidrata la misma página. */
export function App({ path }: Readonly<{ path: string }>) {
  const { Page } = resolverRuta(path)
  return <Page />
}
