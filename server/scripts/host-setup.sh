#!/usr/bin/env bash
# Writes server/.env.local on the production host. The owner runs it in a terminal, so the
# password is typed there and nowhere else:
#   ssh -t shahgul-oci "sudo -u deploy -H bash /opt/services/benchlog/server/scripts/host-setup.sh"
# To change the password later, move .env.local aside, run it again and redeploy.
set -euo pipefail
umask 077
server="$(cd "$(dirname "$0")/.." && pwd)"
env_file="$server/.env.local"
[[ -t 0 ]] || { echo "ERROR: run this in a terminal (ssh -t)" >&2; exit 1; }
[[ ! -e "$env_file" ]] || { echo "ERROR: $env_file already exists; move it aside first" >&2; exit 1; }
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
echo "Choose the Benchlog password (at least 12 characters). Then an agent token is shown once."
docker run --rm -it --network none --user "$(id -u):$(id -g)" \
  -v "$server:/server:ro" -v "$out:/out" -w /server node:24-bookworm-slim sh -ec '
    node scripts/hash-secret.ts password > /out/env
    token="$(node scripts/hash-secret.ts token)"
    printf "\n%s\n" "$token" | grep -v "^BENCHLOG_"
    printf "%s\n" "$token" | grep "^BENCHLOG_" >> /out/env
  '
{
  cat "$out/env"
  echo "BENCHLOG_ORIGIN=https://benchlog.shahgul.com"
  echo "BENCHLOG_TRUST_PROXY=uniquelocal"
} | tr -d '\r' > "$env_file"
echo "Wrote $env_file"
