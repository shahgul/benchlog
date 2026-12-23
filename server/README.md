# Benchlog server

Serves the built app and the sync API, with SQLite (`benchlog.db`) and attachment files (`blobs/`) in one data directory. The wire contract is [`app/src/sync/protocol.ts`](../app/src/sync/protocol.ts). Needs Node 24.

Production is `https://bencho.shahgul.com`, on `prod-server-01`. See [Production](#production).

## Run locally

PowerShell, from the repository root:

```powershell
cd app; npm install; npm run build
cd ..\server; npm install
node scripts/hash-secret.ts password   # prints BENCHLOG_PASSWORD_HASH and BENCHLOG_SESSION_SECRET
$env:BENCHLOG_PASSWORD_HASH = '<printed value>'
$env:BENCHLOG_SESSION_SECRET = '<printed value>'
$env:BENCHLOG_DATA = "$HOME\benchlog-data"   # outside the repository
$env:BENCHLOG_STATIC = '..\app\dist'
$env:BENCHLOG_INSECURE_COOKIE = '1'          # plain http only
npm start                                    # http://127.0.0.1:8787
```

With the Vite dev server (`npm run dev` in `app/`, which proxies `/api` to port 8787), also set `$env:BENCHLOG_ORIGIN = 'http://localhost:5173'`, or every write is refused with "Wrong origin". Then open the app as `http://localhost:5173`.

Tests: `npm test`, `npm run typecheck`, and `node --test "scripts/**/*.test.{ts,mjs}"`.

## Environment

An empty variable counts as unset.

| Variable | Needed | Meaning |
| --- | --- | --- |
| `BENCHLOG_DATA` | yes | Directory for `benchlog.db` and `blobs/`. |
| `BENCHLOG_OWNER` | no | User name from a login proxy. Set: no password or session secret is used. |
| `BENCHLOG_PASSWORD_HASH` | without owner | Owner password, scrypt. From `hash-secret.ts password`. |
| `BENCHLOG_SESSION_SECRET` | without owner | At least 32 random characters. Printed with the password hash. |
| `BENCHLOG_AGENT_TOKEN_HASH` | no | SHA-256 of the agent token. Unset: the agent routes are off. |
| `BENCHLOG_STATIC` | no | Built app directory (`app/dist`). Unset: API only. |
| `BENCHLOG_ORIGIN` | in production | The public origin, such as `https://bencho.shahgul.com`. Writes from other origins are refused. |
| `BENCHLOG_TRUST_PROXY` | behind a proxy | Proxy addresses whose `X-Forwarded-For` is believed (`uniquelocal` for Docker behind Caddy). Unset behind a proxy, all visitors share one login limit, so a stranger can lock you out. |
| `BENCHLOG_INSECURE_COOKIE` | no | `1` drops `Secure` from the session cookie. Local http only. |
| `PORT`, `HOST` | no | Default `8787`, `127.0.0.1` (the image uses `0.0.0.0`). |

The agent CLI reads `BENCHLOG_URL` and `BENCHLOG_AGENT_TOKEN`: `node scripts/add-item.mjs search <text>` or `add <file.json | ->`.

## First setup with Docker

From `server/`:

1. `Copy-Item .env.example .env.local` (gitignored by `*.local`).
2. `node scripts/hash-secret.ts password` and `node scripts/hash-secret.ts token` (needs `npm install` first). Put the three `BENCHLOG_..._HASH` / `SECRET` lines in `.env.local`. Keep the agent token itself only where the agent reads it.
3. Set `BENCHLOG_ORIGIN` and, behind a proxy, `BENCHLOG_TRUST_PROXY`.
4. `docker compose -f compose.example.yaml up -d --build`
5. `curl http://127.0.0.1:8787/api/health` should answer `{"ok":true}`.
6. In the app, sign in. It downloads a JSON backup before the first upload; keep it private.

The image builds from the repository root, because the server imports `app/src/sync/protocol.ts`. It runs as user `node` (uid 1000) with a read-only root filesystem; only `/data` and `/backups` are writable.

## Production

`shahgul-infrastructure` owns deployment; the runbook is `docs/52-benchlog.md` there. This repository holds [`compose.yaml`](compose.yaml): `127.0.0.1:3022`, data in `server/data/` and `server/backups/` on the host (both gitignored, owned by uid 1000), secrets in `server/.env.local`.

Deploy and roll back with `deploy-service benchlog <40-char-sha>`. On the host the backup and restore commands below use `compose.yaml`, not the example.

Sign-in is Tinyauth, at Caddy. `BENCHLOG_OWNER` makes the server trust the `Remote-User` header and ask for no password, so set it only where nothing but the proxy can reach the port and the proxy removes that header from visitors. `/api/agent/*` skips Tinyauth and needs the agent token.

Agent access is off until the owner runs [`scripts/host-setup.sh`](scripts/host-setup.sh) in a terminal and redeploys:

```powershell
ssh -t shahgul-oci "sudo -u deploy -H bash /opt/services/benchlog/server/scripts/host-setup.sh"
```

## Backup and restore

`node scripts/backup.ts <target>` (with `BENCHLOG_DATA` set) writes `<target>/benchlog-<UTC time>/`, keeps the newest 14 and exits non-zero on failure. It is safe while the server runs. Each snapshot holds a full copy of the blobs. Snapshots contain serials and invoices.

With the example compose: `docker exec benchlog node scripts/backup.ts /backups`.

To restore, from `server/` (try it once before you need it):

1. `docker compose -f compose.example.yaml stop`
2. Restore one snapshot. The old data is moved aside inside the volume, not deleted:

   ```bash
   docker compose -f compose.example.yaml run --rm --no-deps benchlog sh -c '
     set -e
     S=/backups/benchlog-<time>
     test -f $S/benchlog.db
     old=/data/before-restore-$(date +%s); mkdir $old
     for f in /data/benchlog.db* /data/blobs; do [ ! -e "$f" ] || mv "$f" $old/; done
     cp -r $S/benchlog.db $S/blobs /data/
     node -e "new (require(\"node:sqlite\").DatabaseSync)(\"/data/benchlog.db\").exec(\"DELETE FROM meta WHERE key = \x27serverId\x27\")"
   '
   ```

   The last line gives the database a new `serverId` on the next start, so every device reads it again from the beginning. Without it, devices that had synced past the snapshot miss later changes.
3. `docker compose -f compose.example.yaml up -d`, check health, then open the app and check the items.

Without Docker, do the same with the server stopped: replace `benchlog.db` and `blobs/`, remove `benchlog.db-wal` and `-shm`, and delete the `serverId` row.

## Rotate secrets

After editing `.env.local`, recreate the container: `docker compose -f compose.example.yaml up -d --force-recreate`. A plain restart keeps the old values.

- **Agent token:** `node scripts/hash-secret.ts token`, replace `BENCHLOG_AGENT_TOKEN_HASH`, recreate, then give the agent the new token. The old one stops at once. To revoke agent access, empty the value and recreate.
- **Password:** `node scripts/hash-secret.ts password`, replace both printed lines. All sessions end.
- **Session secret only:** replace it with at least 32 new random characters. All sessions end.
