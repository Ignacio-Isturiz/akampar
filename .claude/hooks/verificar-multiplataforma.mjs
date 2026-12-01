#!/usr/bin/env node
// Hook "Stop" de Claude Code. Al terminar cada turno con cambios sin verificar:
//   1. Si cambió frontend/: lint + build móvil + cap sync (web, Android, iOS).
//      Si cambió landing/: lint + build + prerender.
//      Si falla, bloquea el cierre del turno para que Claude lo corrija.
//   2. Cruza el cambio con los disparadores de PUBLICACION.md y pide a Claude
//      revisar y actualizar los requisitos afectados (Web, Play Store, App Store).
//
// Para no repetir trabajo guarda una huella del cambio ya verificado en
// .claude/.cache/verificacion.json; si nada cambió desde entonces, no hace nada.
// Editar PUBLICACION.md u otros .md no cambia la huella.

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { affectedItems, changedFiles, formatAffected } from './checklist-publicacion.mjs'

const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
const frontendDir = join(projectDir, 'frontend')
const landingDir = join(projectDir, 'landing')
const cacheFile = join(projectDir, '.claude', '.cache', 'verificacion.json')

const readStdin = () => {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}')
  } catch {
    return {}
  }
}

const run = (cmd, cwd) => {
  const r = spawnSync(cmd, { cwd, shell: true, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 })
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}` }
}

const output = (obj) => {
  process.stdout.write(JSON.stringify(obj))
  process.exit(0)
}

/** Huella por archivo cambiado (frente a HEAD): { ruta: sha1 del contenido | "borrado" }. */
const fileHashes = (files) => {
  const hashes = {}
  for (const file of files) {
    const abs = join(projectDir, file)
    hashes[file] = existsSync(abs) ? createHash('sha1').update(readFileSync(abs)).digest('hex') : 'borrado'
  }
  return hashes
}

const input = readStdin()
const head = run('git rev-parse HEAD', projectDir).out.trim()
const files = changedFiles(projectDir)
const current = fileHashes(files)

let cache = {}
try {
  cache = JSON.parse(readFileSync(cacheFile, 'utf8'))
} catch {}
const previous = cache.head === head ? (cache.files ?? {}) : {} // tras un commit se compara de nuevo con HEAD

// Archivos que cambiaron desde la última verificación (incluye los que volvieron a su estado en HEAD)
const delta = [...new Set([...Object.keys(current), ...Object.keys(previous)])]
  .filter((f) => current[f] !== previous[f])
  .sort()
if (delta.length === 0) process.exit(0) // nada nuevo que verificar

// 1. Verificación técnica del frontend
const frontendChanged = delta.some((f) => f.startsWith('frontend/'))
if (frontendChanged) {
  const steps = [
    ['Lint', 'npm run lint'],
    ['Build móvil + cap sync (web, Android, iOS)', 'npm run cap:sync'],
  ]
  for (const [name, cmd] of steps) {
    const { ok, out } = run(cmd, frontendDir)
    if (ok) continue
    const tail = out.trim().split(/\r?\n/).slice(-40).join('\n')
    const reason =
      `Verificación multiplataforma falló en "${name}" (${cmd} en frontend/).\n` +
      `Corrige el error para que el cambio funcione en web y móvil:\n\n${tail}`
    // Si ya se bloqueó una vez en esta cadena, solo avisa al usuario (evita bucles).
    if (input.stop_hook_active) output({ systemMessage: `⚠️ ${reason.split('\n')[0]}` })
    output({ decision: 'block', reason })
  }
}

// 1b. Verificación de la landing (sitio de marca aparte: lint + build con prerender)
const landingChanged = delta.some((f) => f.startsWith('landing/'))
if (landingChanged) {
  const { ok, out } = run('npm run check', landingDir)
  if (!ok) {
    const tail = out.trim().split(/\r?\n/).slice(-40).join('\n')
    const reason = `Verificación de la landing falló (npm run check en landing/: lint + build + prerender):\n\n${tail}`
    if (input.stop_hook_active) output({ systemMessage: `⚠️ ${reason.split('\n')[0]}` })
    output({ decision: 'block', reason })
  }
}

// cap sync puede regenerar archivos nativos: la huella guardada es la posterior
const saveCache = () => {
  mkdirSync(dirname(cacheFile), { recursive: true })
  const after = fileHashes(changedFiles(projectDir))
  writeFileSync(cacheFile, JSON.stringify({ head, verifiedAt: new Date().toISOString(), files: after }, null, 2))
}

// 2. Checklist de publicación: solo con lo que cambió desde la última verificación
const affected = affectedItems(projectDir, delta)
saveCache()
const okMsg = [
  frontendChanged && '✅ Frontend verificado: lint, build y cap sync OK (web · Android · iOS)',
  landingChanged && '✅ Landing verificada: lint, build y prerender OK',
]
  .filter(Boolean)
  .join(' · ')

if (affected.length === 0 || input.stop_hook_active) {
  if (okMsg) output({ systemMessage: okMsg })
  process.exit(0)
}

output({
  decision: 'block',
  reason:
    `${okMsg ? `${okMsg}.\n\n` : ''}` +
    `Este cambio toca ${affected.length} requisito(s) del checklist de publicación (PUBLICACION.md):\n\n` +
    `${formatAffected(affected)}\n\n` +
    'Revisa cada uno contra el código ACTUAL (lee la skill publicacion-tiendas si necesitas el detalle) y ' +
    'actualiza PUBLICACION.md: ✅ si ya se cumple; 🟡/❌ si está a medias o el cambio lo rompió ' +
    '(sí, puede retroceder); si aún no aplica, ❌ con la nota «Aún no aplica». Ajusta la nota en pocas palabras y la fecha de ' +
    '"Última revisión". Si un requisito no cambia de estado, déjalo igual. Luego, en tu resumen al ' +
    'usuario, menciona qué requisitos cambiaron de estado y cuáles quedan bloqueando la publicación.',
})
