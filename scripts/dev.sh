#!/usr/bin/env bash
# Postgres and Keycloak in containers, the api and the web app straight from source. Every change shows up by itself.
# Ctrl+C stops the last two.
set -euo pipefail
cd "$(dirname "$0")/.."
./scripts/init-env.sh
set -a
. ./.env
set +a
export KEYCLOAK_URL="http://localhost:$KEYCLOAK_PORT" VITE_KEYCLOAK_URL="$KEYCLOAK_PUBLIC_URL"
export DB_URL="jdbc:postgresql://localhost:$POSTGRES_PORT/gym"
java="$HOME/.sdkman/candidates/java/$(sed -n 's/^java=//p' .sdkmanrc)"
[[ -d "$java" ]] && export JAVA_HOME="$java"

# The containers of `make up` use the same ports
podman-compose stop api web > /dev/null 2>&1 || true
podman-compose up -d postgres keycloak
[[ -d web/node_modules ]] || npm --prefix web ci

mkdir -p logs
pids=()
trap 'kill "${pids[@]}" 2>/dev/null || true; wait' EXIT
touch logs/.compiled
# Maven deletes all classes before it compiles. Without this the api would restart right then, and once more after it
export SPRING_DEVTOOLS_RESTART_TRIGGERFILE=.compiled
mvn -q -f backend/pom.xml -Dmaven.test.skip spring-boot:run > logs/api.log 2>&1 &
pids+=($!)
(cd web && exec node node_modules/vite/bin/vite.js) > logs/web.log 2>&1 &
pids+=($!)

# Compiling is enough for the running api to restart with the change
recompile_on_change() {
  while sleep 1; do
    changed="$(find api backend/src/main -type f -newer logs/.compiled)"
    [[ -n "$changed" ]] || continue
    touch logs/.compiled
    [[ "$changed" != *openapi.yaml* ]] || npm --prefix web run --silent generate || true
    echo "$(date +%T) recompiling"
    # Maven is gone before thorough optimising by the JVM pays off, so without it this takes a third less time
    if MAVEN_OPTS="${MAVEN_OPTS:-} -XX:TieredStopAtLevel=1 -XX:+UseSerialGC" mvn -q -f backend/pom.xml compile; then
      touch backend/target/classes/.compiled
    else
      echo "That didn't compile. The api keeps running as it was."
    fi
  done
}
recompile_on_change > logs/reload.log 2>&1 &
pids+=($!)

waited=0
until curl -sf -o /dev/null "http://localhost:$API_PORT/actuator/health" \
  && curl -sf -o /dev/null "$KEYCLOAK_URL/realms/gym" && curl -sf -o /dev/null "http://127.0.0.1:$WEB_PORT/"; do
  for pid in "${pids[@]}"; do
    kill -0 "$pid" 2>/dev/null || { echo "Something did not start. See logs/api.log and logs/web.log" >&2; exit 1; }
  done
  (( ++waited < 180 )) || { echo "Still not up after three minutes. See logs/ and: podman-compose logs" >&2; exit 1; }
  sleep 1
done
echo "Running at $WEB_URL (logs in ./logs, Ctrl+C to stop)"
wait
