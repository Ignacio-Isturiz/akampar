#!/usr/bin/env node
// Cruza los cambios actuales (frente a HEAD, incluidos archivos nuevos) con los
// disparadores de PUBLICACION.md y devuelve los requisitos que hay que revisar.
//
// Uso manual:  node .claude/hooks/checklist-publicacion.mjs
// Lo usa también el hook Stop (verificar-multiplataforma.mjs).

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const CHECKLIST = 'PUBLICACION.md'

// Archivos que no cuentan como "cambio de producto": documentación, config de Claude,
// lockfiles y artefactos generados.
const IGNORED = [
  /\.md$/i,
  /^\.claude\//,
  /(^|\/)package-lock\.json$/,
  /(^|\/)node_modules\//,
  /(^|\/)dist\//,
]
const isIgnored = (file) => IGNORED.some((re) => re.test(file))

const git = (args, cwd) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 100 * 1024 * 1024 })
  return r.status === 0 ? r.stdout : ''
}
const lines = (text) => text.split(/\r?\n/).filter(Boolean)

/** Archivos cambiados frente a HEAD (preparados o no) + archivos nuevos sin seguimiento. */
export function changedFiles(root) {
  const tracked = lines(git(['diff', 'HEAD', '--name-only'], root))
  const untracked = lines(git(['ls-files', '-o', '--exclude-standard'], root))
  return [...new Set([...tracked, ...untracked])].filter((f) => !isIgnored(f)).sort()
}

/**
 * Texto añadido por el cambio: líneas "+" del diff y contenido completo de archivos nuevos.
 * Con `only` se limita a esos archivos.
 */
export function addedText(root, only) {
  const include = (file) => !isIgnored(file) && (!only || only.has(file))
  const parts = []
  let skip = false
  for (const line of git(['diff', 'HEAD', '-U0', '--no-color'], root).split(/\r?\n/)) {
    const header = line.match(/^diff --git a\/.+ b\/(.+)$/)
    if (header) {
      skip = !include(header[1])
      continue
    }
    if (!skip && line.startsWith('+') && !line.startsWith('+++')) parts.push(line.slice(1))
  }
  for (const file of lines(git(['ls-files', '-o', '--exclude-standard'], root))) {
    if (!include(file)) continue
    try {
      const abs = join(root, file)
      if (statSync(abs).size > 300_000) continue
      const buf = readFileSync(abs)
      if (!buf.includes(0)) parts.push(buf.toString('utf8')) // omite binarios
    } catch {}
  }
  return parts.join('\n')
}

// Formato de cada requisito en PUBLICACION.md:
//   - ✅ **W-04** Texto del requisito — _nota opcional_
//     - Disparadores: `ruta:regex` `regex`
const ITEM = /^-\s+(✅|🟡|❌)\s+\*\*([A-Z]+-\d+)\*\*\s+(.+?)(?:\s+—\s+_(.*)_)?\s*$/u
const TRIGGERS = /^\s+-\s+Disparadores:\s*(.*)$/

/** Lee los requisitos de PUBLICACION.md: { id, seccion, requisito, estado, nota, patrones[] }. */
export function parseChecklist(root) {
  const path = join(root, CHECKLIST)
  if (!existsSync(path)) return []
  const items = []
  let seccion = ''
  let last = null
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const heading = line.match(/^##\s+(.+)/)
    if (heading) {
      seccion = heading[1].trim()
      last = null
      continue
    }
    const item = line.match(ITEM)
    if (item) {
      const [, estado, id, requisito, nota = ''] = item
      last = { id, seccion, requisito, estado, nota, patrones: [] }
      items.push(last)
      continue
    }
    const triggers = line.match(TRIGGERS)
    if (triggers && last) last.patrones = [...triggers[1].matchAll(/`([^`]+)`/g)].map((m) => m[1])
  }
  return items
}

const toRegex = (source) => {
  try {
    return new RegExp(source, 'i')
  } catch {
    return null
  }
}

/**
 * Requisitos cuyos disparadores coinciden con el cambio, con el motivo de cada uno.
 * `onlyFiles` (opcional) limita el análisis a esos archivos (p. ej. lo cambiado desde la
 * última verificación); sin él, se analiza todo lo cambiado frente a HEAD.
 */
export function affectedItems(root, onlyFiles) {
  const only = onlyFiles ? new Set(onlyFiles) : undefined
  const files = onlyFiles ? [...only] : changedFiles(root)
  if (files.length === 0) return []
  const text = addedText(root, only)
  const result = []
  for (const item of parseChecklist(root)) {
    const motivos = []
    for (const patron of item.patrones) {
      if (patron.startsWith('ruta:')) {
        const re = toRegex(patron.slice(5))
        const file = re && files.find((f) => re.test(f))
        if (file) motivos.push(`archivo ${file}`)
      } else {
        const re = toRegex(patron)
        const match = re && text.match(re)
        if (match) motivos.push(`texto «${match[0]}»`)
      }
      if (motivos.length >= 2) break
    }
    if (motivos.length) result.push({ ...item, motivos })
  }
  return result
}

/** Mensaje para Claude con los requisitos a revisar, agrupados por plataforma. */
export function formatAffected(items) {
  const bySection = new Map()
  for (const it of items) {
    if (!bySection.has(it.seccion)) bySection.set(it.seccion, [])
    bySection.get(it.seccion).push(`${it.estado} ${it.id} ${it.requisito} — por ${it.motivos.join(', ')}`)
  }
  return [...bySection].map(([s, rows]) => `${s}:\n${rows.join('\n')}`).join('\n\n')
}

// Ejecución directa: imprime los requisitos afectados por el cambio actual.
if (resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1] ?? '')) {
  const root = git(['rev-parse', '--show-toplevel'], process.cwd()).trim() || process.cwd()
  const items = affectedItems(root)
  console.log(items.length ? formatAffected(items) : 'Ningún requisito de PUBLICACION.md afectado por el cambio actual.')
}
