# Supabase for Golden Hour Ride

The ride keeps rides, tracks and (from M8) live positions in a self-hosted Supabase. Without it the app still rides,
offline and without login.

## Local (development and `npm run verify:net`)

Needs Docker. The CLI is a pinned dev dependency (`npx supabase …`).

| Command | Does |
| --- | --- |
| `npm run db:start` | starts the local stack (API `http://127.0.0.1:55421`, Studio `http://127.0.0.1:55423`) |
| `npm run db:reset` | rebuilds the database from `migrations/` |
| `npm run db:test` | runs the pgTAP tests in `tests/` (RLS) |
| `npm run verify:net` | start, reset, test, build with `.env.e2e`, Playwright project `net`, stop |

The ports are 554xx, not the CLI's 543xx, so another project's local Supabase can run beside this one.
`SITE_URL` (used for `auth.site_url` and the redirect list in `config.jsonc`) defaults to `http://localhost:8791` in the
npm scripts; set it in the environment for anything else. `.env.e2e` holds the CLI's public demo anon key, which is not a secret.

## Production (one VPS, Docker Compose)

Use Supabase's self-hosting `docker/` setup. Containers: `db` (Postgres), `auth` (GoTrue), `rest` (PostgREST),
`realtime`, `storage` (+ `imgproxy`), `kong` (API gateway), `studio`, `meta`, and from M9 `functions` (edge runtime,
for Strava). Analytics and vector are not needed.

1. **Replace every secret before the first start on the internet:** `POSTGRES_PASSWORD`, `JWT_SECRET`, then
   `ANON_KEY` and `SERVICE_ROLE_KEY` signed with the new secret, `DASHBOARD_USERNAME` / `DASHBOARD_PASSWORD` (Studio),
   `SECRET_KEY_BASE`, `VAULT_ENC_KEY`. The service key goes only into the edge functions, never into the app.
2. **No sign-ups:** `GOTRUE_DISABLE_SIGNUP=true` (`DISABLE_SIGNUP=true` in the compose `.env`), e-mail and password
   only, no mail server. `SITE_URL` and `ADDITIONAL_REDIRECT_URLS` are the app's address (not decided yet; see
   `docs/OPEN_ISSUES.md`).
3. **Accounts:** create each rider in Studio → Authentication → Add user (auto-confirm). A forgotten password is reset
   there too. The profile (name from the e-mail, the lowest free jersey) is made by a trigger.
4. **HTTPS and WSS:** put a reverse proxy (Caddy or nginx with Let's Encrypt) in front of Kong on port 8000, passing
   WebSocket upgrades for `/realtime/v1/`. Expose only 443 (and 80 for the certificate); keep 5432 and Studio
   off the internet (SSH tunnel or proxy with its own login).
5. **Migrations:** `npx supabase db push --db-url "postgresql://postgres:<password>@<host>:5432/postgres"` from this
   repo, or run `migrations/*.sql` in order with `psql`. Migrations only add tables and columns, so an older app works
   against a newer database.
6. **App:** build with `VITE_SUPABASE_URL=https://<supabase domain>` and `VITE_SUPABASE_ANON_KEY=<anon key>` in
   `.env.local` (gitignored). The Supabase domain is open question 4.

## Backups and checks

- **Nightly:** `pg_dump -Fc` of the database and a copy of the storage volume (`volumes/storage`) to another place
  (another host or object storage), keeping at least 14 days.
- **Every quarter:** restore the latest dump and volume into a scratch stack, sign in, open a ride's track. Write the
  date down.
- **Uptime:** an external check on `https://<supabase domain>/auth/v1/health` (with the anon key as `apikey`) every
  5 minutes, alerting by mail.
- **If the server is compromised:** reset passwords in Studio, rotate `JWT_SECRET` and the keys, and revoke Strava
  access on strava.com.
