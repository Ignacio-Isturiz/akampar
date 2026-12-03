# Calidad de AKAMPAR

Un "SonarCloud" propio con herramientas libres. La misma verificación corre en local y en GitHub.

```
node calidad/gate.mjs
```

| Área | Herramienta | Bloquea si |
| --- | --- | --- |
| Bugs y calidad | oxlint, ruff | hay errores (complejidad > 20 en TS, > 10 en Python) |
| Tipos y build | tsc, Vite | no compila |
| Pruebas | Vitest, pytest | fallan o la cobertura baja de 80 % |
| Duplicación | jscpd (`.jscpd.json`) | supera el 3 % |
| Dependencias | npm audit, pip-audit | vulnerabilidad en producción (npm: alta o crítica) |
| Secretos | gitleaks (Docker) | hay claves en el historial |
| Seguridad estática | semgrep (Docker) | hay hallazgos |

Las dependencias de desarrollo y la accesibilidad solo generan avisos.
La cobertura del frontend se mide en `src/lib` y `src/hooks` (`frontend/vitest.config.ts`);
las pantallas y componentes aún no tienen pruebas.

## Preparar el entorno (una vez)

```
cd frontend; npm ci
cd ../landing; npm ci
cd ../backend; python -m venv .venv; .venv/Scripts/pip install -r requirements-dev.txt
```

Docker debe estar en marcha para gitleaks y semgrep (en local se omiten; en GitHub son obligatorios).

## En GitHub

- `.github/workflows/calidad.yml`: corre el gate en cada PR a `master` y comenta el informe.
- `.github/workflows/checklist-merge.yml`: al mergear a `master`, comenta el checklist en el PR.

**Regla del equipo: no mergear un PR con el Quality Gate en rojo o sin terminar.**

### Reversión automática

Sin permisos de administrador no se puede deshabilitar el botón de merge. En su lugar, si un
push a `master` rompe lint, build, pruebas o duplicación y el estado anterior estaba en verde,
el job «Revertir master» deshace el cambio con un commit nuevo y avisa en el PR.

- No revierte por vulnerabilidades de dependencias, gitleaks ni semgrep: el run queda en rojo
  y hay que atenderlo a mano (un secreto filtrado, además, hay que rotarlo).
- No revierte el primer merge que introduce estos flujos (no hay un estado verde anterior), ni
  si `master` avanzó mientras corría el gate, ni cambios en `.github/workflows/` (el token de
  Actions no puede escribirlos: el job falla y se revierte a mano).
- Para recuperar lo revertido: rama desde `master`, `git revert <commit de la reversión>`,
  corregir y abrir un PR nuevo.

Si algún día alguien con rol de administrador puede hacerlo (repositorio privado: plan Pro o
Team), `.github/ruleset-master.json` bloquea el merge de verdad. Al activarlo hay que quitar el
job de reversión, porque la regla también rechazaría su push.

## Agente

En Claude Code: «usa el agente revisor-calidad». Corre el gate y revisa el cambio.
