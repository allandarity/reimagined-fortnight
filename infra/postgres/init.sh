#!/bin/sh
# One database and owner each for the service and Keycloak
set -eu
create() {
  psql -q -v ON_ERROR_STOP=1 -U "${POSTGRES_USER:-postgres}" -v name="$1" -v pw="$2" <<'SQL'
CREATE ROLE :"name" LOGIN PASSWORD :'pw';
CREATE DATABASE :"name" OWNER :"name";
REVOKE CONNECT ON DATABASE :"name" FROM PUBLIC;
SQL
}
create gym "$GYM_DB_PASSWORD"
create keycloak "$KEYCLOAK_DB_PASSWORD"
