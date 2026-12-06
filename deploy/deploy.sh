#!/bin/sh
# Verify, build with the prod env (.env.local), copy to the server, start it, check the live site; roll back if it fails.
# Usage: DEPLOY_HOST=root@1.2.3.4 sh deploy/deploy.sh   (DEPLOY_DIR defaults to /opt/golden-hour-ride)
set -eu
: "${DEPLOY_HOST:?set DEPLOY_HOST (user@host); deploy.sh never guesses the server}"
DIR="${DEPLOY_DIR:-/opt/golden-hour-ride}"
cd "$(dirname "$0")/.."
[ -f .env.local ] || { echo "missing .env.local (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)"; exit 1; }
[ -f deploy/.env ] || { echo "missing deploy/.env (copy deploy/.env.example)"; exit 1; }
SITE_DOMAIN=$(sed -n 's/^SITE_DOMAIN=//p' deploy/.env)
API_DOMAIN=$(sed -n 's/^API_DOMAIN=//p' deploy/.env)
[ -n "$SITE_DOMAIN" ] && [ -n "$API_DOMAIN" ] || { echo "set SITE_DOMAIN and API_DOMAIN in deploy/.env"; exit 1; }
LIVE_URL="${LIVE_URL:-https://$SITE_DOMAIN}"
[ -z "$(git status --porcelain)" ] || { echo "uncommitted changes; commit first so the live site is a known commit"; exit 1; }

npm ci
npm run verify
npm run build                       # build/ comes only from here, with .env.local
git rev-parse --short HEAD > build/.commit

ssh "$DEPLOY_HOST" "mkdir -p '$DIR/www' '$DIR/relay'"
rsync -az --delete build/ "$DEPLOY_HOST:$DIR/www/build.new/"
rsync -az deploy/docker-compose.yml deploy/Caddyfile deploy/.env "$DEPLOY_HOST:$DIR/"
rsync -az remote/server/index.ts "$DEPLOY_HOST:$DIR/relay/index.ts"
# swap: the live build becomes build.prev (one step of rollback); restart re-reads the Caddyfile and the relay
PREV=$(ssh "$DEPLOY_HOST" "set -e; cd '$DIR/www'; rm -rf build.prev; if [ -d build ]; then mv build build.prev; cat build.prev/.commit 2>/dev/null || echo unknown; else echo none; fi; mv build.new build
  cd '$DIR' && docker compose up -d >&2 && docker compose restart caddy relay >&2")

# only swaps back while build.prev exists, so running it twice is harmless
ROLLBACK="cd '$DIR/www' && if [ -d build.prev ]; then rm -rf build.bad && mv build build.bad && mv build.prev build && echo rolled back; else echo nothing to roll back; fi"
echo "live: $(cat build/.commit) at $LIVE_URL, previous: $PREV"
echo "rollback: ssh $DEPLOY_HOST \"$ROLLBACK\""

check() {
  sleep 3
  [ "$(curl -s -o /dev/null -w '%{http_code}' "$LIVE_URL/remote")" = 200 ] || { echo "/remote is not 200"; return 1; }
  curl -s -X POST -H 'content-type: application/json' -d '{"code":"deploycheck","action":"hello"}' "$LIVE_URL/api/remote/tap" | grep -q '"ok":true' || { echo "relay tap failed"; return 1; }
  TARGET=live LIVE_URL="$LIVE_URL" npx playwright test --project=gate e2e/smoke.spec.ts
}
if ! check; then
  echo "live check failed, rolling back to $PREV"
  ssh "$DEPLOY_HOST" "$ROLLBACK"
  exit 1
fi
