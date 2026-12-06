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

From this repo on your machine, through an SSH tunnel (5432 stays closed):

```sh
ssh -N -L 5433:localhost:5432 root@<ip> &   # needs the db port published on 127.0.0.1 only, or use `docker compose exec db psql`
npx supabase db push --db-url "postgresql://postgres:<POSTGRES_PASSWORD>@localhost:5433/postgres"
rsync -a supabase/functions/ root@<ip>:/opt/supabase/volumes/functions/
ssh root@<ip> 'cd /opt/supabase && docker compose restart functions'
```

Create riders in Studio (`ssh -L 3000:localhost:3000`, or Kong's `/` with the dashboard login): Authentication → Add user.

## 6. First deploy

On your machine, in this repo:

1. `.env.local`: `VITE_SUPABASE_URL=https://<API_DOMAIN>` and `VITE_SUPABASE_ANON_KEY=<ANON_KEY>`.
2. `cp deploy/.env.example deploy/.env` and set `SITE_DOMAIN` and `API_DOMAIN`.
3. `DEPLOY_HOST=root@<ip> sh deploy/deploy.sh`

The script refuses to run without `DEPLOY_HOST` or with uncommitted changes. It runs `npm ci`, `npm run verify`,
`npm run build`, copies `build/` to `www/build.new` and the compose files and relay next to it, swaps `build` →
`build.prev` and `build.new` → `build`, runs `docker compose up -d` and restarts Caddy and the relay, prints the
rollback command, then runs `e2e/smoke.spec.ts` against `https://<SITE_DOMAIN>` (`LIVE_URL` overrides it).

## 7. Updates

- **App:** commit, then run `deploy.sh` again.
- **Database:** `npx supabase db push` as in step 5 (migrations only add, so the old app keeps working meanwhile), then deploy.
- **Functions:** the `rsync` and restart from step 5.
- **Supabase / Caddy / Node images:** `docker compose pull && docker compose up -d` in `/opt/supabase` or
  `/opt/golden-hour-ride`. Read Supabase's changelog first; take a backup.
- **Ubuntu:** `apt-get install unattended-upgrades` once.

## 8. Backups

Nightly cron on the server (`crontab -e`), copied off the server (e.g. a Hetzner Storage Box via `rsync`/`borg`),
kept 14 days:

```sh
0 3 * * * cd /opt/supabase && docker compose exec -T db pg_dump -U postgres -Fc postgres > /root/backup/db-$(date +\%F).dump && tar czf /root/backup/storage-$(date +\%F).tgz volumes/storage && find /root/backup -mtime +14 -delete
```

Restore: `pg_restore -U postgres -d postgres --clean` into the `db` container, and unpack `volumes/storage`. Test a
restore every quarter (`supabase/README.md`). The relay and Caddy hold nothing worth keeping (certificates are
re-issued).

## 9. Rollback

`deploy.sh` prints it; the server keeps one previous build:

```sh
ssh root@<ip> 'cd /opt/golden-hour-ride/www && mv build build.bad && mv build.prev build && rm -rf build.bad'
```

Caddy serves the swapped folder at once; no restart. For the relay or compose files, check out the previous commit
and run `deploy.sh`. A database migration is not rolled back; migrations only add, so the older app still works.
