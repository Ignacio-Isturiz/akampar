// Prerender: convierte cada ruta de la landing en HTML estático (SEO y carga rápida).
// Se ejecuta tras `vite build` (cliente) y `vite build --ssr` (servidor). Ver `npm run build`.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const ssr = join(root, 'dist-ssr')

const template = await readFile(join(dist, 'index.html'), 'utf8')
const { render, rutas, SITE_URL } = await import(pathToFileURL(join(ssr, 'entry-server.js')).href)

const siteUrl = SITE_URL
const sitemap = []

for (const ruta of rutas) {
  const { html, head } = render(ruta)
  const page = template.replace('<!--app-head-->', head).replace('<!--app-html-->', html)
  const out = join(dist, ruta.file)
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, page)
  if (ruta.indexable) sitemap.push(`${siteUrl}${ruta.path === '/' ? '/' : ruta.path}`)
  console.log(`  prerender ${ruta.path} → dist/${ruta.file}`)
}

const hoy = new Date().toISOString().slice(0, 10)
await writeFile(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap
    .map((u) => `  <url><loc>${u}</loc><lastmod>${hoy}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`,
)
await writeFile(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`)
await rm(ssr, { recursive: true, force: true })
console.log('  sitemap.xml y robots.txt generados')
