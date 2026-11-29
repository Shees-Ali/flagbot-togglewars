#!/usr/bin/env bash
# Starts the Teams test path on Linux and macOS: Flagsmith and the demo shop in Docker, Flagbot on this machine, then Agents Playground.
# Run from anywhere: ./scripts/start-local.sh
set -euo pipefail
cd "$(dirname "$0")/.."

fail() { echo "$1" >&2; exit 1; }

# Reads one non-secret setting from .env, so the URLs match the ports compose uses.
read_env_setting() {
  local value
  value=$(grep -E "^$1=" .env | tail -n 1 | cut -d= -f2- | tr -d '"' | tr -d '[:space:]' || true)
  echo "${value:-$2}"
}

wait_until() {
  local what=$1 seconds=$2
  shift 2
  for _ in $(seq "$seconds"); do
    if "$@" >/dev/null 2>&1; then return 0; fi
    sleep 1
  done
  fail "Timed out waiting for $what."
}

command -v docker >/dev/null || fail 'Docker is not installed or not on PATH.'
command -v node >/dev/null || fail 'Node.js 22.13 or newer is needed: https://nodejs.org'
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 13) ? 0 : 1)' ||
  fail "Node.js 22.13 or newer is needed (found $(node -v))."
[ -f .env ] || fail 'No .env yet. Run: cp .env.example .env, then follow the README Quick start.'

flagsmith_port=$(read_env_setting FLAGSMITH_PORT 8000)
teams_port=$(read_env_setting TEAMS_PORT 3978)
demo_port=$(read_env_setting DEMO_PORT 3000)
webhook_port=$(read_env_setting FLAGBOT_WEBHOOK_PORT 3979)

echo 'Starting Flagsmith and the demo shop in Docker...'
# The Docker bot would hold the Teams and webhook ports and share the Slack token, so it stays stopped.
docker compose stop flagbot
docker compose up -d flagsmith flagsmith-task-processor demo-app
wait_until "Flagsmith on port $flagsmith_port" 180 curl -fs "http://localhost:$flagsmith_port/health/liveness/"

if [ ! -d node_modules ]; then
  echo 'Installing dependencies...'
  npm install
fi

# Set for this run only, so .env keeps working for the Docker bot.
export FLAGSMITH_API_URL="http://localhost:$flagsmith_port/api/v1"
export TEAMS_LOCAL=true

echo 'Starting Flagbot...'
# Its own process group, so the whole npm and tsx tree stops together on exit.
set -m
npm run dev &
bot_pid=$!
set +m
trap 'kill -- -$bot_pid 2>/dev/null; echo "Flagbot stopped. Flagsmith and the demo shop keep running: docker compose stop to stop them."' EXIT
wait_until "Flagbot on port $teams_port (check the log above for a missing .env key)" 90 \
  bash -c "exec 3<>/dev/tcp/127.0.0.1/$teams_port"

echo
echo "Demo shop:  http://localhost:$demo_port"
echo "Flagsmith:  http://localhost:$flagsmith_port"
echo "Webhook URL for this setup: http://host.docker.internal:$webhook_port/webhooks/flagsmith"
echo 'Opening Agents Playground (first run downloads it). Press Ctrl+C to stop everything.'
echo
npx -y -p @microsoft/m365agentsplayground agentsplayground -e "http://localhost:$teams_port/api/messages" -c msteams
