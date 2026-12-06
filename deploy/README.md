# Deploying to one Hetzner VPS

One server runs three things:

- **Caddy** (`docker-compose.yml`, `Caddyfile`): HTTPS for both domains, the static app from `www/build`, `/api/remote/*`
  to the relay, and `API_DOMAIN` to Supabase's Kong (WebSockets for Realtime pass through).
- **The relay** (`remote/server/index.ts` in `node:24-alpine`): the phone gear shifter. In memory, no data to back up.
- **Supabase**, from the official `supabase/docker` checkout, unchanged except its `.env`.

On the server everything lives in `/opt/golden-hour-ride` (`DEPLOY_DIR`), Supabase in `/opt/supabase`.

## 1. Create the VPS

Hetzner Cloud → new server: Ubuntu 24.04, CX32 or larger (Supabase wants about 4 GB RAM), your SSH key, IPv4 and IPv6.
Enable Hetzner's backups if you want whole-disk snapshots on top of step 8.

## 2. DNS

Two records to the server (A and AAAA): the app (`SITE_DOMAIN`, e.g. `ride.example.com`) and the API (`API_DOMAIN`,
e.g. `api.ride.example.com`). Caddy gets the certificates itself once they resolve.

## 3. Firewall

Hetzner Cloud Firewall (it sits outside the server, so Docker cannot punch holes in it): inbound TCP 22, 80, 443 and
UDP 443 only. Do not rely on `ufw` alone: ports published by Docker bypass it. Never open 5432, 8000 or Studio.

## 4. Install Docker

```sh
ssh root@<ip>
curl -fsSL https://get.docker.com | sh
apt-get install -y rsync
```

## 5. Supabase

```sh
git clone --depth 1 https://github.com/supabase/supabase /tmp/supabase
cp -r /tmp/supabase/docker /opt/supabase && cd /opt/supabase && cp .env.example .env
```

In `/opt/supabase/.env` (see also `supabase/README.md`, "Production checklist"):

- New secrets: `POSTGRES_PASSWORD`, `JWT_SECRET`, `ANON_KEY` and `SERVICE_ROLE_KEY` signed with that secret (the
  generator on supabase.com/docs/guides/self-hosting/docker), `DASHBOARD_USERNAME`/`DASHBOARD_PASSWORD`,
  `SECRET_KEY_BASE`, `VAULT_ENC_KEY`.
- `SITE_URL=https://<SITE_DOMAIN>`, `ADDITIONAL_REDIRECT_URLS=https://<SITE_DOMAIN>`,
  `API_EXTERNAL_URL=https://<API_DOMAIN>`, `SUPABASE_PUBLIC_URL=https://<API_DOMAIN>`, `DISABLE_SIGNUP=true`.
- Strava (M9): add `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`,
  `STRAVA_REDIRECT_URI=https://<SITE_DOMAIN>/?strava=callback`, and pass them to the `functions` service in
  `docker-compose.yml` (its `environment:` list).
- Keep Kong off the internet: in `docker-compose.yml` change Kong's ports to `127.0.0.1:${KONG_HTTP_PORT}:8000` and
  drop the 8443 one. Caddy reaches Kong over the Docker network `supabase_default` (the checkout's directory name +
  `_default`; set `SUPABASE_NETWORK` in `deploy/.env` if yours differs).

Start it: `cd /opt/supabase && docker compose up -d`.

In the current checkout Postgres itself publishes no port; the Supavisor pooler publishes `${POSTGRES_PORT}` (5432,
session mode) and logs in as `postgres.<POOLER_TENANT_ID>`. Bind it to `127.0.0.1:${POSTGRES_PORT}:5432` in its
`docker-compose.yml` as well. From this repo on your machine, through an SSH tunnel:

```sh
ssh -N -L 5433:localhost:5432 root@<ip> &
npx supabase db push --db-url "postgresql://postgres.<POOLER_TENANT_ID>:<POSTGRES_PASSWORD>@localhost:5433/postgres"
rsync -a supabase/functions/ root@<ip>:/opt/supabase/volumes/functions/
ssh root@<ip> 'cd /opt/supabase && docker compose restart functions'
```

`db push` records what it applied, so it only runs new migrations next time.

**Studio** is not on the internet: Caddy passes only `/auth/`, `/rest/`, `/realtime/`, `/storage/` and `/functions/` to
Kong. Open it through a tunnel to Kong and sign in with `DASHBOARD_USERNAME`/`DASHBOARD_PASSWORD`:

```sh
ssh -N -L 8000:localhost:8000 root@<ip>   # then http://localhost:8000
```

Create riders there: Authentication → Add user.

## 6. First deploy

On your machine, in this repo:

1. `.env.local`: `VITE_SUPABASE_URL=https://<API_DOMAIN>` and `VITE_SUPABASE_ANON_KEY=<ANON_KEY>`.
2. `cp deploy/.env.example deploy/.env` and set `SITE_DOMAIN` and `API_DOMAIN`.
3. `DEPLOY_HOST=root@<ip> sh deploy/deploy.sh`

The script refuses to run without `DEPLOY_HOST` or with uncommitted changes. It runs `npm ci`, `npm run verify`,
`npm run build`, copies `build/` to `www/build.new` and the compose files and relay next to it, swaps `build` →
`build.prev` and `build.new` → `build`, runs `docker compose up -d` and restarts Caddy and the relay, prints the
rollback command, then checks `https://<SITE_DOMAIN>` (`LIVE_URL` overrides it): `/remote` answers 200, a tap reaches
the relay, and `e2e/smoke.spec.ts` passes. If any check fails it swaps `build.prev` back and exits 1.

## 7. Updates

- **App:** commit, then run `deploy.sh` again.
- **Database:** `npx supabase db push` as in step 5 (migrations only add, so the old app keeps working meanwhile), then deploy.
- **Functions:** the `rsync` and restart from step 5.
- **Supabase / Caddy / Node images:** `docker compose pull && docker compose up -d` in `/opt/supabase` or
  `/opt/golden-hour-ride`. Read Supabase's changelog first; take a backup.
- **Ubuntu:** `apt-get install unattended-upgrades` once.

## 8. Backups

Nightly on the server, copied off it to a Hetzner Storage Box (or any SSH host), 14 days kept on both sides.
Create `/root/backup.sh` and make it executable (`chmod 700`):

```sh
#!/bin/sh
set -eu
B=/root/backup; D=$(date +%F); mkdir -p "$B"
cd /opt/supabase
docker compose exec -T db pg_dump -U postgres -Fc postgres > "$B/db-$D.dump"
tar czf "$B/storage-$D.tgz" volumes/storage
find "$B" -type f -mtime +14 -delete
rsync -a --delete -e 'ssh -p 23' "$B/" u123456@u123456.your-storagebox.de:golden-hour-ride/
```

Give root's SSH key to the Storage Box once (`ssh-copy-id -p 23 -s u123456@u123456.your-storagebox.de`), then
`crontab -e`: `0 3 * * * /root/backup.sh >> /var/log/backup.log 2>&1`.

Restore: `pg_restore -U postgres -d postgres --clean` into the `db` container, and unpack `volumes/storage`. Test a
restore every quarter (`supabase/README.md`). The relay and Caddy hold nothing worth keeping (certificates are
re-issued).

## 9. Rollback

`deploy.sh` prints it; the server keeps one previous build:

```sh
ssh root@<ip> "cd /opt/golden-hour-ride/www && if [ -d build.prev ]; then rm -rf build.bad && mv build build.bad && mv build.prev build; fi"
```

Caddy serves the swapped folder at once; no restart. For the relay or compose files, check out the previous commit
and run `deploy.sh`. A database migration is not rolled back; migrations only add, so the older app still works.
