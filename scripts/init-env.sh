#!/usr/bin/env bash
# Fills .env with the settings it does not have yet, using random passwords. Never changes a value that is there.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
touch .env
[[ -z "$(tail -c 1 .env)" ]] || echo >> .env
setting() { # name, value
  if grep -q "^$1=..*" .env; then return; fi
  sed -i "/^$1=$/d" .env
  echo "$1=$2" >> .env
  echo "Added $1 to .env"
}
secret() { openssl rand -hex 24; }
setting WEB_URL http://localhost:5173
setting KEYCLOAK_PUBLIC_URL http://localhost:8180
setting WEB_PORT 5173
setting API_PORT 8088
setting KEYCLOAK_PORT 8180
setting POSTGRES_PORT 5434
setting POSTGRES_PASSWORD "$(secret)"
setting GYM_DB_PASSWORD "$(secret)"
setting KEYCLOAK_DB_PASSWORD "$(secret)"
setting KEYCLOAK_ADMIN_PASSWORD "$(secret)"
