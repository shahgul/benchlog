#!/usr/bin/env bash
# Optional: turns on agent access on the production host. Makes a token, shows it once,
# and keeps only its hash in server/.env.local. The owner runs it in a terminal:
#   ssh -t shahgul-oci "sudo -u deploy -H bash /opt/services/benchlog/server/scripts/host-setup.sh"
# Then redeploy, or recreate the container. Running it again replaces the old token.
set -euo pipefail
umask 077
server="$(cd "$(dirname "$0")/.." && pwd)"
[[ -t 1 ]] || { echo "ERROR: run this in a terminal (ssh -t)" >&2; exit 1; }
out="$(docker run --rm --network none -v "$server:/server:ro" -w /server node:24-bookworm-slim node scripts/hash-secret.ts token)"
printf '%s\n' "$out" | grep -v '^BENCHLOG_'
printf '%s\n' "$out" | grep '^BENCHLOG_' > "$server/.env.local"
echo "Wrote $server/.env.local. Redeploy to apply."
