#!/usr/bin/env bash
# Devuelve master al contenido que tenía en el commit $1 con un commit nuevo (sin reescribir
# historia). Sirve igual para merge, squash, rebase o push directo.
set -euo pipefail

antes="$1"
git fetch --quiet origin master
actual="$(git rev-parse HEAD)"
if [[ "$(git rev-parse origin/master)" != "$actual" ]]; then
  echo "::error::master avanzó mientras corría el gate: revisa y revierte a mano."
  exit 1
fi

git read-tree -u --reset "$antes"
git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  commit --quiet -m "Revertir ${actual:0:7}: no pasa el Quality Gate"
git push --quiet origin HEAD:master
echo "commit=$(git rev-parse HEAD)" >> "${GITHUB_OUTPUT:-/dev/stdout}"
