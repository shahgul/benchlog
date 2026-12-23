# Benchlog server

Serves the built app and the sync API, with SQLite (`benchlog.db`) and attachment files (`blobs/`) in one data directory. The wire contract is [`app/src/sync/protocol.ts`](../app/src/sync/protocol.ts). Needs Node 24.

**Not deployed yet.**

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
| `BENCHLOG_PASSWORD_HASH` | yes | Owner password, scrypt. From `hash-secret.ts password`. |
| `BENCHLOG_SESSION_SECRET` | yes | At least 32 random characters. Printed with the password hash. |
| `BENCHLOG_AGENT_TOKEN_HASH` | no | SHA-256 of the agent token. Unset: the agent routes are off. |
| `BENCHLOG_STATIC` | no | Built app directory (`app/dist`). Unset: API only. |
| `BENCHLOG_ORIGIN` | in production | The public origin, such as `https://benchlog.shahgul.com`. Writes from other origins are refused. |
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

## Deploy outline

`shahgul-infrastructure` owns deployment (`C:\ai\shahgul-infrastructure`, `docs/30-ssh-deployment-automation.md`). Nothing there has been changed. It would need:

| Item | What |
| --- | --- |
| Host name | `benchlog.shahgul.com` (suggested), a proxied Cloudflare A record. |
| Checkout | `/opt/services/benchlog`, a clone of `shahgul/benchlog` owned by `deploy`, with its own read-only deploy key. |
| Compose entry | A production `server/compose.yaml` (from the example): service and `container_name` `benchlog`, `127.0.0.1:3022:8787` (3022 looked free in the Caddyfile; check the host), bind mounts `/opt/services/benchlog/server/data:/data` and `.../backups:/backups`, both owned by uid 1000. |
| Git ignore | `server/data/` and `server/backups/` must be ignored in this repository, or the dispatcher refuses the checkout as dirty. |
| Env file | `/opt/services/benchlog/server/.env.local`, readable by `deploy` only, never in git. |
| Dispatcher | A `benchlog` case in `scripts/deploy-service.sh` (`compose_file=server/compose.yaml`, health `http://127.0.0.1:3022/api/health`, public URL and expected status `200`), added to the first-deployment list, and the root-owned copy reinstalled. |
| Caddy site | `benchlog.shahgul.com { import common-security; reverse_proxy 127.0.0.1:3022 }`, plus the brand icons if wanted. Recommended: no Tinyauth, because Benchlog has its own login and agents call `/api/agent/*` with a token. If Tinyauth is wanted, `/api/agent/*` and `/api/health` must bypass it. That is the owner's decision. |
| Backup cron | Daily, for example 02:35 UTC: `docker exec benchlog node scripts/backup.ts /backups`, logged like the other jobs. Also add `benchlog` to `scripts/backup-extras.sh` (`backup_sqlite_tree`) for the encrypted off-host copy: snapshots in `/backups` are on the same disk. |
| Operate catalog | A row in `compose/dashboard/config/catalog.yaml` (`id: benchlog`, `name: Benchlog`, `group: apps`, `href`, `description`, `container: benchlog`, `deploymentService: benchlog`), synced to the host, then restart `dashboard`. |
| Docs | A runbook, the README service table and `docs/ARCHITECTURE.md`. |

Deploy and rollback then go through `deploy-service benchlog <40-char-sha>`.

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
