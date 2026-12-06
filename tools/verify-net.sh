#!/bin/sh
# npm run verify:net: the tests against a real local Supabase (needs Docker). Starts the stack, resets the database,
# runs the RLS tests, builds the app with .env.e2e and runs Playwright's `net` project, then stops the stack.
# Any failing step fails the run. Edge-function tests (deno) come with Strava in M9.
set -eu
export SITE_URL="${SITE_URL:-http://localhost:8791}"
trap 'npx supabase stop >/dev/null 2>&1 || echo "supabase stop failed" >&2' EXIT
npx supabase start
npx supabase db reset
npx supabase test db
NET=1 npx playwright test --project=net
