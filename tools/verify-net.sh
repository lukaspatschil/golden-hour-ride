#!/bin/sh
# npm run verify:net: the tests against a real local Supabase (needs Docker). Starts the stack, resets the database,
# runs the RLS tests, the Strava edge-function tests (deno, against this database and a fake Strava), builds the app
# with .env.e2e and runs Playwright's `net` project, then stops the stack. Any failing step fails the run.
# Deno: on PATH, or ~/.deno/bin/deno (curl -fsSL https://deno.land/install.sh | sh), or set DENO.
set -eu
export SITE_URL="${SITE_URL:-http://localhost:8791}"
trap 'npx supabase stop >/dev/null 2>&1 || echo "supabase stop failed" >&2' EXIT
npx supabase start
npx supabase db reset
npx supabase test db
NET=1 npx playwright test --project=net
# after Playwright: its accounts are made first, so they get free jerseys
DENO="${DENO:-$(command -v deno || echo "$HOME/.deno/bin/deno")}"
eval "$(npx supabase status -o env | grep -E '^(API_URL|SERVICE_ROLE_KEY|ANON_KEY)=')"
SUPABASE_URL="$API_URL" SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" SUPABASE_ANON_KEY="$ANON_KEY" \
  "$DENO" test --allow-net=127.0.0.1 --allow-env supabase/functions
