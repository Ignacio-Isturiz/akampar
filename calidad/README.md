# Calidad de AKAMPAR

Dos partes: `gate.mjs` (compila y prueba; corre en local y en GitHub) y SonarQube Cloud
(calidad, duplicación y seguridad del código; analiza cada PR a `master`).

```
node calidad/gate.mjs
```

| Área | Herramienta | Bloquea si |
| --- | --- | --- |
| Bugs y calidad | oxlint, ruff | hay errores (complejidad > 20 en TS, > 10 en Python) |
| Tipos y build | tsc, Vite | no compila |
| Pruebas | Vitest, pytest | fallan o la cobertura baja de 80 % |
| Dependencias | npm audit, pip-audit | vulnerabilidad en producción (npm: alta o crítica) |
| Secretos | gitleaks (Docker) | hay claves en el historial |

Las dependencias de desarrollo y la accesibilidad solo generan avisos.
La cobertura del frontend se mide en `src/lib` y `src/hooks` (`frontend/vitest.config.ts`);
las pantallas y componentes aún no tienen pruebas.

## Preparar el entorno (una vez)

```
cd frontend; npm ci
cd ../landing; npm ci
cd ../backend; python -m venv .venv; .venv/Scripts/pip install -r requirements-dev.txt
```

### Dependencias del backend

`requirements.txt` dice qué se necesita; `requirements.lock` y `requirements-dev.lock` fijan
versiones y hashes, y son lo que se instala en Docker y en GitHub. Al cambiar una dependencia,
regenéralos (con [uv](https://docs.astral.sh/uv/)) desde `backend/`:

```
uv pip compile --universal --python-version 3.14 --generate-hashes --no-header requirements.txt -o requirements.lock
uv pip compile --universal --python-version 3.14 --generate-hashes --no-header requirements-dev.txt -o requirements-dev.lock
```

Docker debe estar en marcha para gitleaks (en local se omiten; en GitHub son obligatorios).

## SonarQube Cloud

Configuración en `sonar-project.properties`. Usa el *quality gate* por defecto (en el plan
gratis no se cambia), que mide el código nuevo: cobertura ≥ 80 %, duplicación ≤ 3 %, sin
problemas nuevos sin resolver y *security hotspots* revisados.

- Necesita el secreto `SONAR_TOKEN` en GitHub y el *Automatic Analysis* apagado.
- Solo analiza en `Ignacio-Isturiz/akampar`, y solo los PR cuya rama está en ese repositorio.
- Plan gratis: hasta 50.000 líneas en proyectos privados.

## En GitHub

- `.github/workflows/calidad.yml`: corre el gate en cada PR a `master` y comenta el informe.
- `.github/workflows/checklist-merge.yml`: al mergear a `master`, comenta el checklist en el PR.

**Regla del equipo: no mergear un PR con el Quality Gate en rojo o sin terminar.**

### Reversión automática

Sin permisos de administrador no se puede deshabilitar el botón de merge. En su lugar, si un
push a `master` rompe lint, build o pruebas y el estado anterior estaba en verde,
el job «Revertir master» deshace el cambio con un commit nuevo y avisa en el PR.

- No revierte por vulnerabilidades de dependencias, gitleaks ni Sonar: el run queda en rojo
  y hay que atenderlo a mano (un secreto filtrado, además, hay que rotarlo).
- No revierte el primer merge que introduce estos flujos (no hay un estado verde anterior), ni
  si `master` avanzó mientras corría el gate, ni cambios en `.github/workflows/` (el token de
  Actions no puede escribirlos: el job falla y se revierte a mano).
- Para recuperar lo revertido: rama desde `master`, `git revert <commit de la reversión>`,
  corregir y abrir un PR nuevo.

Si algún día alguien con rol de administrador puede hacerlo (repositorio privado: plan Pro o
Team), `.github/ruleset-master.json` bloquea el merge de verdad. Al activarlo hay que quitar el
job de reversión, porque la regla también rechazaría su push.
