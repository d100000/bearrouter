#!/bin/bash
# Starts the demo site on http://localhost:3400 with its stand-in upstream.
# start.sh         start (builds and fills the database the first time)
# start.sh stop    stop both processes
# start.sh reset   stop, throw the demo database away and start again
set -euo pipefail
cd "$(dirname "$0")/../.."
export PATH="$HOME/sdk/go/bin:$HOME/.bun/bin:$PATH"
home="$PWD/data/demo"
port=3400
mock=127.0.0.1:3402
mkdir -p "$home"

stop() {
  for name in site upstream; do
    if [[ -f "$home/$name.pid" ]] && pid=$(cat "$home/$name.pid") && ps -p "$pid" -o command= | grep -q "/data/demo/"; then
      kill "$pid"
      while kill -0 "$pid" 2>/dev/null; do sleep 0.2; done
    fi
    rm -f "$home/$name.pid"
  done
}

stop
[[ "${1:-}" == stop ]] && exit 0
[[ "${1:-}" == reset ]] && rm -f "$home"/cubrouter.db*
[[ -f web/dist/index.html ]] || (cd web && bun install && bun run build)
[[ -x "$home/cubrouter" && "${1:-}" != rebuild ]] || go build -ldflags "-X 'github.com/QuantumNous/new-api/common.Version=demo'" -o "$home/cubrouter" .
go build -o "$home/demoseed" ./e2e/demoseed
unset SQL_DSN LOG_SQL_DSN REDIS_CONN_STRING
[[ -f "$home/cubrouter.db" ]] || "$home/demoseed" -db "$home/cubrouter.db" | tail -1
[[ -f "$home/session-secret" ]] || (umask 077 && openssl rand -hex 32 > "$home/session-secret")

nohup "$home/demoseed" -mock "$mock" > "$home/upstream.log" 2>&1 < /dev/null &
echo $! > "$home/upstream.pid"
# Reloading pages often must not sign the demo user out, so no rate limits.
ERROR_LOG_ENABLED=true CRITICAL_RATE_LIMIT_ENABLE=false GLOBAL_API_RATE_LIMIT_ENABLE=false GLOBAL_WEB_RATE_LIMIT_ENABLE=false \
  HOST=127.0.0.1 PORT=$port SQLITE_PATH="$home/cubrouter.db" SESSION_SECRET=$(cat "$home/session-secret") \
  nohup "$home/cubrouter" --log-dir "$home/logs" > "$home/site.log" 2>&1 < /dev/null &
echo $! > "$home/site.pid"

for _ in $(seq 60); do
  kill -0 "$(cat "$home/site.pid")" 2>/dev/null || break
  if curl -fs "http://localhost:$port/api/status" > /dev/null; then
    echo "http://localhost:$port  (accounts: e2e/demoseed/accounts.json)"
    exit 0
  fi
  sleep 0.5
done
echo "The site did not start; see $home/site.log" >&2
exit 1
