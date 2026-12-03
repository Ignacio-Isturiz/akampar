#!/usr/bin/env node
// Quality gate de AKAMPAR: la misma verificación en local y en GitHub Actions.
//
//   node calidad/gate.mjs
//
// Sale con código 1 si falla algún requisito obligatorio. Deja el informe en
// calidad/reporte.md (y en el resumen del job cuando corre en CI).

import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const enCI = Boolean(process.env.CI)

const JSCPD = 'jscpd@4'
const GITLEAKS = 'zricethezav/gitleaks:v8.28.0'
const SEMGREP = 'semgrep/semgrep:1.187.0'

const venv = join(raiz, 'backend', '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
const python = existsSync(venv) ? `"${venv}"` : 'python'

const ejecutar = (comando, carpeta = '.') => {
  const r = spawnSync(comando, {
    cwd: join(raiz, carpeta),
    shell: true,
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
  })
  return { ok: r.status === 0, salida: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
}

const hayDocker = ejecutar('docker info').ok
const montar = (rutas) => rutas.map((r) => `-v "${raiz}/${r}:/src/${r}:ro"`).join(' ')
const docker = (montajes, argumentos) => `docker run --rm ${montajes} -w /src ${argumentos}`

// Semgrep solo recibe lo que analiza: montar todo el repositorio (node_modules incluido) lo atasca.
const CODIGO = ['backend/app', 'frontend/src', 'landing/src', 'admin/src', '.github']
const CONFIG = ['backend/Dockerfile', 'frontend/Dockerfile', 'landing/Dockerfile', 'frontend/nginx.conf', 'landing/nginx.conf', 'admin/Dockerfile', 'admin/nginx.conf']

// `aviso: true` informa pero no bloquea. `docker: true` necesita Docker en marcha.
const PASOS = [
  { area: 'Calidad', nombre: 'Lint frontend (bugs, complejidad, reglas peligrosas)', carpeta: 'frontend', comando: 'npm run lint' },
  { area: 'Calidad', nombre: 'Lint landing', carpeta: 'landing', comando: 'npm run lint' },
  { area: 'Calidad', nombre: 'Lint panel de administración', carpeta: 'admin', comando: 'npm run lint' },
  { area: 'Calidad', nombre: 'Lint backend (ruff: bugs, bandit, complejidad)', carpeta: 'backend', comando: `${python} -m ruff check .` },
  { area: 'Compilación', nombre: 'Tipos y build frontend', carpeta: 'frontend', comando: 'npm run build' },
  { area: 'Compilación', nombre: 'Tipos y build landing', carpeta: 'landing', comando: 'npm run build' },
  { area: 'Compilación', nombre: 'Tipos y build panel', carpeta: 'admin', comando: 'npm run build' },
  { area: 'Pruebas', nombre: 'Pruebas unitarias panel (cobertura ≥ 80 %)', carpeta: 'admin', comando: 'npm run test:cov' },
  { area: 'Pruebas', nombre: 'Pruebas unitarias frontend (cobertura ≥ 80 %)', carpeta: 'frontend', comando: 'npm run test:cov' },
  { area: 'Pruebas', nombre: 'Pruebas unitarias backend (cobertura ≥ 80 %)', carpeta: 'backend', comando: `${python} -m pytest -q --cov` },
  { area: 'Duplicación', nombre: 'Código duplicado ≤ 3 %', comando: `npx --yes ${JSCPD} frontend/src landing/src admin/src backend/app` },
  { area: 'Vulnerabilidades', nombre: 'Dependencias de producción frontend (alta o crítica)', carpeta: 'frontend', comando: 'npm audit --omit=dev --audit-level=high' },
  { area: 'Vulnerabilidades', nombre: 'Dependencias de producción landing (alta o crítica)', carpeta: 'landing', comando: 'npm audit --omit=dev --audit-level=high' },
  { area: 'Vulnerabilidades', nombre: 'Dependencias de producción panel (alta o crítica)', carpeta: 'admin', comando: 'npm audit --omit=dev --audit-level=high' },
  { area: 'Vulnerabilidades', nombre: 'Dependencias backend (pip-audit)', carpeta: 'backend', comando: `${python} -m pip_audit -r requirements.txt` },
  {
    area: 'Seguridad',
    nombre: 'Secretos en el historial (gitleaks)',
    docker: true,
    comando: docker(`-v "${raiz}:/src:ro"`, `-e GIT_CONFIG_COUNT=1 -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0=/src ${GITLEAKS} git /src --redact --no-banner`),
  },
  {
    area: 'Seguridad',
    nombre: 'Análisis estático de seguridad (semgrep)',
    docker: true,
    comando: docker(montar([...CODIGO, ...CONFIG]), `${SEMGREP} semgrep scan --config p/default --error --metrics=off --disable-version-check`),
  },
  { area: 'Avisos', nombre: 'Dependencias de desarrollo frontend', carpeta: 'frontend', comando: 'npm audit --audit-level=high', aviso: true },
  { area: 'Avisos', nombre: 'Dependencias de desarrollo landing', carpeta: 'landing', comando: 'npm audit --audit-level=high', aviso: true },
  { area: 'Avisos', nombre: 'Accesibilidad frontend', carpeta: 'frontend', comando: 'npx oxlint --jsx-a11y-plugin --deny-warnings src', aviso: true },
  { area: 'Avisos', nombre: 'Accesibilidad landing', carpeta: 'landing', comando: 'npx oxlint --jsx-a11y-plugin --deny-warnings src', aviso: true },
]

function evaluar(paso) {
  if (paso.docker && !hayDocker) {
    // En CI no se admite saltarse un análisis de seguridad.
    return { ...paso, estado: enCI ? 'falla' : 'omitido', salida: 'Docker no está en marcha.' }
  }
  const { ok, salida } = ejecutar(paso.comando, paso.carpeta)
  const fallo = paso.aviso ? 'aviso' : 'falla'
  return { ...paso, estado: ok ? 'pasa' : fallo, salida }
}

const ICONOS = { pasa: '✅', falla: '❌', aviso: '⚠️', omitido: '⏭️' }

function informe(resultados) {
  const fallos = resultados.filter((r) => r.estado === 'falla').length
  const omitidos = resultados.filter((r) => r.estado === 'omitido').length
  const veredicto = fallos ? `❌ Quality Gate NO superado: ${fallos} requisito(s) fallan` : '✅ Quality Gate superado'
  const filas = resultados.map((r) => `| ${ICONOS[r.estado]} | ${r.area} | ${r.nombre} |`)
  const detalles = resultados
    .filter((r) => r.estado !== 'pasa')
    .map((r) => {
      const cola = r.salida.split(/\r?\n/).slice(-40).join('\n').slice(-4000)
      return `<details><summary>${ICONOS[r.estado]} ${r.nombre}</summary>\n\n~~~\n${cola}\n~~~\n\n</details>`
    })
  return [
    `## ${veredicto}`,
    omitidos ? `\n> ${omitidos} análisis omitido(s) en local; en GitHub son obligatorios.` : '',
    '\n| Estado | Área | Requisito |\n| --- | --- | --- |',
    ...filas,
    '',
    ...detalles,
  ].join('\n')
}

const resultados = PASOS.map((paso) => {
  process.stdout.write(`· ${paso.nombre}… `)
  const r = evaluar(paso)
  console.log(ICONOS[r.estado])
  return r
})

// Solo estas áreas dependen del propio cambio: una vulnerabilidad recién publicada o un fallo
// de red no deben deshacer el trabajo de nadie en master.
const REVIERTEN = ['Calidad', 'Compilación', 'Pruebas', 'Duplicación']
const revertir = resultados.some((r) => r.estado === 'falla' && REVIERTEN.includes(r.area))
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'revertir=' + revertir + String.fromCharCode(10))

const texto = informe(resultados)
writeFileSync(join(raiz, 'calidad', 'reporte.md'), `${texto}\n`)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${texto}\n`)
console.log(`\n${texto.split('\n')[0].replace('## ', '')}\nInforme: calidad/reporte.md`)
process.exit(resultados.some((r) => r.estado === 'falla') ? 1 : 0)
